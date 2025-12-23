"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const server_1 = require("@apollo/server");
const express4_1 = require("@apollo/server/express4");
const drainHttpServer_1 = require("@apollo/server/plugin/drainHttpServer");
const schema_1 = require("@graphql-tools/schema");
const graphql_subscriptions_1 = require("graphql-subscriptions");
const http_1 = require("http");
const express_1 = __importDefault(require("express"));
const subscriptions_transport_ws_1 = require("subscriptions-transport-ws");
const graphql_1 = require("graphql");
const ws_1 = require("ws");
const body_parser_1 = __importDefault(require("body-parser"));
const cors_1 = __importDefault(require("cors"));
const sudokuUtils_1 = require("./sudokuUtils");
const authUtils_1 = require("./authUtils");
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
const messages = [];
const games = [];
const pubsub = new graphql_subscriptions_1.PubSub();
const resolvers = {
    Query: {
        messages: (parent, args, context, info) => messages,
        message: (parent, { id }, context, info) => messages.find((message) => message.id === id),
        games: (parent, args, context, info) => games,
        game: (parent, { id }, context, info) => games.find((game) => game.id === id),
        gameMoves: (parent, { gameId }, context, info) => {
            const game = games.find((g) => g.id === gameId);
            return game ? game.moves : [];
        },
        checkGameUpdates: (parent, { gameId, lastUpdate }, context, info) => {
            const game = games.find((g) => g.id === gameId);
            if (!game)
                return null;
            // Если игра была обновлена после последней проверки клиента, возвращаем текущее состояние
            if (game.updatedAt > lastUpdate) {
                return game;
            }
            return null;
        },
        me: (parent, args, context, info) => {
            if (!context.user) {
                return null;
            }
            return { id: context.user.userId, username: context.user.username };
        },
        users: (parent, args, context, info) => {
            // In a real app, you might want to limit this or require admin privileges
            return authUtils_1.users.map((user) => ({
                id: user.id,
                username: user.username,
            }));
        },
    },
    Mutation: {
        addMessage: (parent, { content }, context, info) => {
            const message = { id: `${messages.length + 1}`, content };
            messages.push(message);
            pubsub.publish("MESSAGE_ADDED", { messageAdded: message });
            return message;
        },
        register: async (parent, { username, password }, context, info) => {
            const user = await (0, authUtils_1.registerUser)(username, password);
            const token = (0, authUtils_1.generateToken)(user.id, user.username);
            return { token, user: { id: user.id, username: user.username } };
        },
        login: async (parent, { username, password }, context, info) => {
            const { user, token } = await (0, authUtils_1.loginUser)(username, password);
            return { token, user: { id: user.id, username: user.username } };
        },
        createGame: (parent, args, context, info) => {
            if (!context.user) {
                throw new Error("Authentication required");
            }
            const gameId = `game-${Date.now()}`;
            const playerId = `player-${Date.now()}`;
            const board = (0, sudokuUtils_1.generateSudokuBoard)("medium");
            const newGame = {
                id: gameId,
                board: board.map((cell) => ({ ...cell, playerId: undefined })),
                players: [
                    {
                        id: playerId,
                        name: context.user.username,
                        isHost: true,
                        userId: context.user.userId,
                    },
                ],
                status: "waiting",
                currentPlayerId: null,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                moves: [],
            };
            games.push(newGame);
            pubsub.publish(`GAME_UPDATED_${gameId}`, { gameUpdated: newGame });
            return newGame;
        },
        joinGame: (parent, { gameId }, context, info) => {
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
                name: context.user.username,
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
        makeMove: (parent, { gameId, playerId, row, col, value, }, context, info) => {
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
            if (!(0, sudokuUtils_1.isValidGameMove)(game.board, row, col, value)) {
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
            if ((0, sudokuUtils_1.isBoardSolved)(game.board)) {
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
        leaveGame: (parent, { gameId, playerId }, context, info) => {
            var _a;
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
            const wasHost = (_a = game.players[playerIndex]) === null || _a === void 0 ? void 0 : _a.isHost;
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
            subscribe: (parent, { gameId }, context, info) => {
                return pubsub.asyncIterator(`GAME_UPDATED_${gameId}`);
            },
        },
    },
};
const schema = (0, schema_1.makeExecutableSchema)({ typeDefs, resolvers });
const app = (0, express_1.default)();
const httpServer = (0, http_1.createServer)(app);
// Authentication middleware
const authMiddleware = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
        const token = authHeader.split(" ")[1];
        const user = (0, authUtils_1.verifyToken)(token);
        if (user) {
            req.user = user;
        }
    }
    next();
};
const wsServer = new ws_1.WebSocketServer({
    server: httpServer,
    path: "/graphql",
});
const subscriptionServer = subscriptions_transport_ws_1.SubscriptionServer.create({
    schema,
    execute: graphql_1.execute,
    subscribe: graphql_1.subscribe,
    onConnect: (connectionParams) => {
        console.log("Connected to websocket");
        // Handle WebSocket authentication
        if (connectionParams.authToken) {
            const user = (0, authUtils_1.verifyToken)(connectionParams.authToken);
            if (user) {
                return { user };
            }
        }
        return {};
    },
}, wsServer);
const server = new server_1.ApolloServer({
    schema,
    plugins: [
        (0, drainHttpServer_1.ApolloServerPluginDrainHttpServer)({ httpServer }),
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
    app.use((0, cors_1.default)());
    app.use(body_parser_1.default.json());
    app.use(authMiddleware);
    // Initialize test users for development
    (0, authUtils_1.initializeTestUsers)();
    app.use("/graphql", (0, express4_1.expressMiddleware)(server, {
        context: async ({ req }) => {
            // Pass the user from the middleware to the context
            return { user: req.user };
        },
    }));
    httpServer.listen(4000, () => {
        console.log("Server is running on http://localhost:4000/graphql");
    });
});
