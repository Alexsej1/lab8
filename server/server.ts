import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@apollo/server/express4";
import { ApolloServerPluginDrainHttpServer } from "@apollo/server/plugin/drainHttpServer";
import { makeExecutableSchema } from "@graphql-tools/schema";
import { PubSub } from "graphql-subscriptions";
import { createServer } from "http";
import express from "express";
import { SubscriptionServer } from "subscriptions-transport-ws";
import { execute, subscribe } from "graphql";
import { WebSocketServer } from "ws";
import bodyParser from "body-parser";
import cors from "cors";
import {
  generateSudokuBoard,
  isValidGameMove,
  isBoardSolved,
} from "./sudokuUtils";
import {
  verifyToken,
  initializeTestUsers,
  registerUser,
  loginUser,
  getUserById,
  generateToken,
  users as authUsers,
} from "./authUtils";

// Extend Express Request type to include user property
declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        username: string;
      };
    }
  }
}

const typeDefs = `
  type Message {
    id: ID!
    content: String!
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  type User {
    id: ID!
    username: String!
  }

  type Cell {
    row: Int!
    col: Int!
    value: Int
    isFixed: Boolean!
    playerId: String
  }

  type Player {
    id: ID!
    name: String!
    isHost: Boolean!
    userId: String
  }

  type Game {
    id: ID!
    board: [Cell!]!
    players: [Player!]!
    status: String!
    currentPlayerId: String
    createdAt: String!
    updatedAt: String!
  }

  type GameMove {
    gameId: ID!
    playerId: ID!
    playerName: String!
    row: Int!
    col: Int!
    value: Int!
    timestamp: String!
  }

  type Query {
    messages: [Message!]
    message(id: ID!): Message
    games: [Game!]
    game(id: ID!): Game
    gameMoves(gameId: ID!): [GameMove!]
    checkGameUpdates(gameId: ID!, lastUpdate: String!): Game
    me: User
    users: [User!]
  }

  type Mutation {
    addMessage(content: String!): Message
    createGame: Game
    joinGame(gameId: ID!): Game
    makeMove(gameId: ID!, playerId: ID!, row: Int!, col: Int!, value: Int!): Game
    leaveGame(gameId: ID!, playerId: ID!): Game
    register(username: String!, password: String!): AuthPayload
    login(username: String!, password: String!): AuthPayload
  }

  type Subscription {
    messageAdded: Message
    gameUpdated(gameId: ID!): Game
  }
`;

const messages: Array<{ id: string; content: string }> = [];
const games: Array<{
  id: string;
  board: Array<{
    row: number;
    col: number;
    value: number | null;
    isFixed: boolean;
    playerId?: string;
  }>;
  players: Array<{
    id: string;
    name: string;
    isHost: boolean;
    userId?: string;
  }>;
  status: "waiting" | "in_progress" | "completed";
  currentPlayerId?: string;
  createdAt: string;
  updatedAt: string;
  moves: Array<{
    gameId: string;
    playerId: string;
    playerName: string;
    row: number;
    col: number;
    value: number;
    timestamp: string;
  }>;
}> = [];

const pubsub = new PubSub();

const resolvers = {
  Query: {
    messages: (parent: any, args: any, context: any, info: any) => messages,
    message: (parent: any, { id }: { id: string }, context: any, info: any) =>
      messages.find((message) => message.id === id),
    games: (parent: any, args: any, context: any, info: any) => games,
    game: (parent: any, { id }: { id: string }, context: any, info: any) =>
      games.find((game) => game.id === id),
    gameMoves: (
      parent: any,
      { gameId }: { gameId: string },
      context: any,
      info: any,
    ) => {
      const game = games.find((g) => g.id === gameId);
      return game ? game.moves : [];
    },
    checkGameUpdates: (
      parent: any,
      { gameId, lastUpdate }: { gameId: string; lastUpdate: string },
      context: any,
      info: any,
    ) => {
      const game = games.find((g) => g.id === gameId);
      if (!game) return null;

      // Если игра была обновлена после последней проверки клиента, возвращаем текущее состояние
      if (game.updatedAt > lastUpdate) {
        return game;
      }

      return null;
    },
    me: (parent: any, args: any, context: any, info: any) => {
      if (!context.user) {
        return null;
      }
      return { id: context.user.userId, username: context.user.username };
    },
    users: (parent: any, args: any, context: any, info: any) => {
      // In a real app, you might want to limit this or require admin privileges
      return authUsers.map((user) => ({
        id: user.id,
        username: user.username,
      }));
    },
  },
  Mutation: {
    addMessage: (
      parent: any,
      { content }: { content: string },
      context: any,
      info: any,
    ) => {
      const message = { id: `${messages.length + 1}`, content };
      messages.push(message);
      pubsub.publish("MESSAGE_ADDED", { messageAdded: message });
      return message;
    },
    register: async (
      parent: any,
      { username, password }: { username: string; password: string },
      context: any,
      info: any,
    ) => {
      const user = await registerUser(username, password);
      const token = generateToken(user.id, user.username);
      return { token, user: { id: user.id, username: user.username } };
    },
    login: async (
      parent: any,
      { username, password }: { username: string; password: string },
      context: any,
      info: any,
    ) => {
      const { user, token } = await loginUser(username, password);
      return { token, user: { id: user.id, username: user.username } };
    },
    createGame: (parent: any, args: any, context: any, info: any) => {
      if (!context.user) {
        throw new Error("Authentication required");
      }

      const gameId = `game-${Date.now()}`;
      const playerId = `player-${Date.now()}`;

      const board = generateSudokuBoard("medium");

      const newGame = {
        id: gameId,
        board: board.map((cell) => ({ ...cell, playerId: undefined })),
        players: [
          {
            id: playerId,
            name: context.user.username, // Use authenticated user's username
            isHost: true,
            userId: context.user.userId,
          },
        ],
        status: "waiting" as const,
        currentPlayerId: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        moves: [],
      };

      games.push(newGame);
      pubsub.publish(`GAME_UPDATED_${gameId}`, { gameUpdated: newGame });

      return newGame;
    },
    joinGame: (
      parent: any,
      { gameId }: { gameId: string },
      context: any,
      info: any,
    ) => {
      if (!context.user) {
        throw new Error("Authentication required");
      }

      const gameIndex = games.findIndex((g) => g.id === gameId);

      if (gameIndex === -1) {
        throw new Error("Game not found");
      }

      const game = games[gameIndex];

      // Проверяем, что в игре меньше 2 игроков
      if (game.players.length >= 2) {
        throw new Error("Game is full");
      }

      // Проверяем, что игрок с таким именем еще не в игре
      if (game.players.some((p) => p.name === context.user.username)) {
        throw new Error("Player name already taken");
      }

      const playerId = `player-${Date.now()}`;

      game.players.push({
        id: playerId,
        name: context.user.username, // Use authenticated user's username
        isHost: false,
        userId: context.user.userId,
      });

      // Если теперь 2 игрока, начинаем игру
      if (game.players.length === 2) {
        game.status = "in_progress";
      }

      game.updatedAt = new Date().toISOString();

      games[gameIndex] = game;
      pubsub.publish(`GAME_UPDATED_${gameId}`, { gameUpdated: game });

      return game;
    },
    makeMove: (
      parent: any,
      {
        gameId,
        playerId,
        row,
        col,
        value,
      }: {
        gameId: string;
        playerId: string;
        row: number;
        col: number;
        value: number;
      },
      context: any,
      info: any,
    ) => {
      if (!context.user) {
        throw new Error("Authentication required");
      }

      const gameIndex = games.findIndex((g) => g.id === gameId);

      if (gameIndex === -1) {
        throw new Error("Game not found");
      }

      const game = games[gameIndex];

      // Проверяем, что игра в процессе
      if (game.status !== "in_progress") {
        throw new Error("Game is not in progress");
      }

      // Проверяем, что игрок является участником игры
      const player = game.players.find((p) => p.id === playerId);
      if (!player) {
        throw new Error("Player not in game");
      }

      // Remove turn-based check - enable simultaneous editing
      // if (game.currentPlayerId !== playerId) {
      //   throw new Error('Not your turn');
      // }

      // Проверяем, что ход допустим
      const cellIndex = row * 9 + col;
      if (!isValidGameMove(game.board, row, col, value)) {
        throw new Error("Invalid move");
      }

      // Обновляем доску
      game.board[cellIndex].value = value;
      game.board[cellIndex].playerId = playerId;

      // Добавляем ход в историю
      game.moves.push({
        gameId,
        playerId,
        playerName: player.name,
        row,
        col,
        value,
        timestamp: new Date().toISOString(),
      });

      // Проверяем, решена ли доска
      if (isBoardSolved(game.board)) {
        game.status = "completed";
      }

      // Remove turn switching logic for simultaneous editing
      // else {
      //   const currentPlayerIndex = game.players.findIndex(p => p.id === playerId);
      //   const nextPlayerIndex = (currentPlayerIndex + 1) % game.players.length;
      //   game.currentPlayerId = game.players[nextPlayerIndex].id;
      // }

      game.updatedAt = new Date().toISOString();

      games[gameIndex] = game;
      pubsub.publish(`GAME_UPDATED_${gameId}`, { gameUpdated: game });

      return game;
    },
    leaveGame: (
      parent: any,
      { gameId, playerId }: { gameId: string; playerId: string },
      context: any,
      info: any,
    ) => {
      if (!context.user) {
        throw new Error("Authentication required");
      }

      const gameIndex = games.findIndex((g) => g.id === gameId);

      if (gameIndex === -1) {
        throw new Error("Game not found");
      }

      const game = games[gameIndex];

      // Проверяем, что игрок является участником игры
      const playerIndex = game.players.findIndex((p) => p.id === playerId);
      if (playerIndex === -1) {
        throw new Error("Player not in game");
      }

      // Удаляем игрока из игры
      game.players.splice(playerIndex, 1);

      // Если игрок был хозяином и остался только один игрок, делаем его хозяином
      const wasHost = game.players[playerIndex]?.isHost;
      if (wasHost && game.players.length === 1) {
        game.players[0].isHost = true;
      }

      // Если игра была в процессе и остался только один игрок, завершаем игру
      if (game.status === "in_progress" && game.players.length === 1) {
        game.status = "completed";
      }

      // Если игра была в ожидании и остался только один игрок, сбрасываем статус
      if (game.status === "waiting" && game.players.length === 1) {
        game.status = "waiting";
      }

      // Если не осталось игроков, удаляем игру
      if (game.players.length === 0) {
        games.splice(gameIndex, 1);
        return null;
      }

      game.updatedAt = new Date().toISOString();

      games[gameIndex] = game;
      pubsub.publish(`GAME_UPDATED_${gameId}`, { gameUpdated: game });

      return game;
    },
  },
  Subscription: {
    messageAdded: {
      subscribe: () => pubsub.asyncIterator(["MESSAGE_ADDED"]),
    },
    gameUpdated: {
      subscribe: (
        parent: any,
        { gameId }: { gameId: string },
        context: any,
        info: any,
      ) => {
        return pubsub.asyncIterator(`GAME_UPDATED_${gameId}`);
      },
    },
  },
};

const schema = makeExecutableSchema({ typeDefs, resolvers });

const app = express();
const httpServer = createServer(app);

// Authentication middleware
const authMiddleware = (
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) => {
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.split(" ")[1];
    const user = verifyToken(token);

    if (user) {
      req.user = user;
    }
  }

  next();
};

const wsServer = new WebSocketServer({
  server: httpServer,
  path: "/graphql",
});

const subscriptionServer = SubscriptionServer.create(
  {
    schema,
    execute,
    subscribe,
    onConnect: (connectionParams: any) => {
      console.log("Connected to websocket");

      // Handle WebSocket authentication
      if (connectionParams.authToken) {
        const user = verifyToken(connectionParams.authToken);
        if (user) {
          return { user };
        }
      }

      return {};
    },
  },
  wsServer,
);

const server = new ApolloServer({
  schema,
  plugins: [
    ApolloServerPluginDrainHttpServer({ httpServer }),
    {
      async serverWillStart() {
        return {
          async drainServer() {
            subscriptionServer.close();
          },
        };
      },
    },
  ],
});

server.start().then(() => {
  app.use(cors());
  app.use(bodyParser.json());
  app.use(authMiddleware);

  // Initialize test users for development
  initializeTestUsers();

  app.use(
    "/graphql",
    expressMiddleware(server, {
      context: async ({ req }) => {
        // Pass the user from the middleware to the context
        return { user: req.user };
      },
    }),
  );

  httpServer.listen(4000, () => {
    console.log("Server is running on http://localhost:4000/graphql");
  });
});
