import { gql } from '@apollo/client';

export const GET_MESSAGES = gql`
  query GetMessages {
    messages {
      id
      content
    }
  }
`;

export const ADD_MESSAGE = gql`
  mutation AddMessage($content: String!) {
    addMessage(content: $content) {
      id
      content
    }
  }
`;

export const MESSAGE_ADDED = gql`
  subscription OnMessageAdded {
    messageAdded {
      id
      content
    }
  }
`;

export const GET_GAMES = gql`
  query GetGames {
    games {
      id
      status
      players {
        id
        name
        isHost
      }
      createdAt
    }
  }
`;

export const GET_GAME = gql`
  query GetGame($id: ID!) {
    game(id: $id) {
      id
      board {
        row
        col
        value
        isFixed
        playerId
      }
      players {
        id
        name
        isHost
      }
      status
      currentPlayerId
      createdAt
      updatedAt
    }
  }
`;

export const CREATE_GAME = gql`
  mutation CreateGame {
    createGame {
      id
      board {
        row
        col
        value
        isFixed
        playerId
      }
      players {
        id
        name
        isHost
      }
      status
      currentPlayerId
    }
  }
`;

export const JOIN_GAME = gql`
  mutation JoinGame($gameId: ID!) {
    joinGame(gameId: $gameId) {
      id
      board {
        row
        col
        value
        isFixed
        playerId
      }
      players {
        id
        name
        isHost
      }
      status
      currentPlayerId
    }
  }
`;

export const MAKE_MOVE = gql`
  mutation MakeMove($gameId: ID!, $playerId: ID!, $row: Int!, $col: Int!, $value: Int!) {
    makeMove(gameId: $gameId, playerId: $playerId, row: $row, col: $col, value: $value) {
      id
      board {
        row
        col
        value
        isFixed
        playerId
      }
      players {
        id
        name
        isHost
      }
      status
      currentPlayerId
      updatedAt
    }
  }
`;

export const LEAVE_GAME = gql`
  mutation LeaveGame($gameId: ID!, $playerId: ID!) {
    leaveGame(gameId: $gameId, playerId: $playerId) {
      id
      board {
        row
        col
        value
        isFixed
        playerId
      }
      players {
        id
        name
        isHost
      }
      status
      currentPlayerId
      updatedAt
    }
  }
`;

export const CHECK_GAME_UPDATES = gql`
  query CheckGameUpdates($gameId: ID!, $lastUpdate: String!) {
    checkGameUpdates(gameId: $gameId, lastUpdate: $lastUpdate) {
      id
      board {
        row
        col
        value
        isFixed
        playerId
      }
      players {
        id
        name
        isHost
      }
      status
      currentPlayerId
      updatedAt
    }
  }
`;

export const GAME_UPDATED = gql`
  subscription OnGameUpdated($gameId: ID!) {
    gameUpdated(gameId: $gameId) {
      id
      board {
        row
        col
        value
        isFixed
        playerId
      }
      players {
        id
        name
        isHost
      }
      status
      currentPlayerId
      updatedAt
    }
  }
`;
