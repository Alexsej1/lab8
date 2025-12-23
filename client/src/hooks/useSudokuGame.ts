import { useState, useEffect } from "react";
import { useQuery, useMutation, useSubscription } from "@apollo/client/react";
import {
  GET_GAME,
  CREATE_GAME,
  JOIN_GAME,
  MAKE_MOVE,
  LEAVE_GAME,
  CHECK_GAME_UPDATES,
  GAME_UPDATED,
} from "../graphql/operations";

export const useSudokuGame = () => {
  const [gameState, setGameState] = useState<any>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [playerName, setPlayerName] = useState<string>("");
  const [gameId, setGameId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<string>("");
  const [isPolling, setIsPolling] = useState<boolean>(false);

  // Запрос для получения текущей игры
  const {
    data: gameData,
    loading: gameLoading,
    error: gameError,
    refetch: refetchGame,
  } = useQuery(GET_GAME, {
    variables: { id: gameId },
    skip: !gameId,
    fetchPolicy: "network-only",
    onCompleted: (data) => {
      if (data.game) {
        setGameState(data.game);
        setLastUpdate(data.game.updatedAt);
      }
    },
  });

  // Мутация для создания игры
  const [createGame] = useMutation(CREATE_GAME, {
    onCompleted: (data) => {
      setGameState(data.createGame);
      setGameId(data.createGame.id);
      setPlayerId(data.createGame.players[0].id);
      setPlayerName(data.createGame.players[0].name);
      setLastUpdate(data.createGame.updatedAt);
      setError(null);
    },
    onError: (err) => {
      setError(err.message);
    },
  });

  // Мутация для присоединения к игре
  const [joinGame] = useMutation(JOIN_GAME, {
    onCompleted: (data) => {
      setGameState(data.joinGame);
      setGameId(data.joinGame.id);
      setPlayerId(
        data.joinGame.players.find((p: any) => p.name === playerName)?.id ||
          null,
      );
      setLastUpdate(data.joinGame.updatedAt);
      setError(null);
    },
    onError: (err) => {
      setError(err.message);
    },
  });

  // Мутация для совершения хода
  const [makeMove] = useMutation(MAKE_MOVE, {
    onCompleted: (data) => {
      setGameState(data.makeMove);
      setLastUpdate(data.makeMove.updatedAt);
      setError(null);
    },
    onError: (err) => {
      setError(err.message);
    },
  });

  // Мутация для выхода из игры
  const [leaveGame] = useMutation(LEAVE_GAME, {
    onCompleted: (data) => {
      // Mutation completed successfully, but we already reset state in handleLeaveGame
      // No additional action needed here
    },
    onError: (err) => {
      // If there's an error, we might want to restore the game state
      // For now, just show the error
      setError(err.message);
    },
  });

  // Подписка на обновления игры (через WebSocket, но мы будем использовать polling как альтернативу)
  const { data: subscriptionData } = useSubscription(GAME_UPDATED, {
    variables: { gameId },
    skip: !gameId,
    onData: ({ client, data }) => {
      if (data.data?.gameUpdated) {
        setGameState(data.data.gameUpdated);
        setLastUpdate(data.data.gameUpdated.updatedAt);
      }
    },
  });

  // Polling механизм для обновления состояния игры
  useEffect(() => {
    let pollingInterval: NodeJS.Timeout;

    if (gameId && isPolling) {
      const checkUpdates = async () => {
        try {
          const result = await refetchGame();
          if (result.data?.game && result.data.game.updatedAt > lastUpdate) {
            setGameState(result.data.game);
            setLastUpdate(result.data.game.updatedAt);
          }
        } catch (err) {
          console.error("Polling error:", err);
        }
      };

      // Первая проверка сразу
      checkUpdates();

      // Затем каждые 2 секунды
      pollingInterval = setInterval(checkUpdates, 2000);
    }

    return () => {
      if (pollingInterval) {
        clearInterval(pollingInterval);
      }
    };
  }, [gameId, isPolling, lastUpdate, refetchGame]);

  // Функция для создания новой игры
  const handleCreateGame = (name: string) => {
    if (!name.trim()) {
      setError("Please enter your name");
      return;
    }
    setPlayerName(name);
    createGame();
  };

  // Функция для присоединения к существующей игре
  const handleJoinGame = (gameId: string, name: string) => {
    if (!name.trim()) {
      setError("Please enter your name");
      return;
    }
    setPlayerName(name);
    setGameId(gameId);
    joinGame({ variables: { gameId } });
  };

  // Функция для совершения хода
  const handleMakeMove = (row: number, col: number, value: number) => {
    if (!gameId || !playerId) {
      setError("Not in a game");
      return;
    }

    if (gameState.status !== "in_progress") {
      setError("Game is not in progress");
      return;
    }

    makeMove({ variables: { gameId, playerId, row, col, value } });
  };

  // Функция для выхода из игры
  const handleLeaveGame = () => {
    if (!gameId || !playerId) {
      setError("Not in a game");
      return;
    }

    // Reset state immediately to show setup screen, then call the mutation
    // This provides better UX by immediately showing the setup screen
    const originalGameState = gameState;
    const originalGameId = gameId;
    const originalPlayerId = playerId;
    
    // Reset state to show setup screen immediately
    setGameState(null);
    setGameId(null);
    setPlayerId(null);
    setPlayerName('');
    setError(null);
    stopPolling();

    // Call the mutation to clean up on the server
    leaveGame({ variables: { gameId: originalGameId, playerId: originalPlayerId } });
  };

  // Функция для начала polling
  const startPolling = () => {
    setIsPolling(true);
  };

  // Функция для остановки polling
  const stopPolling = () => {
    setIsPolling(false);
  };

  return {
    gameState,
    playerId,
    playerName,
    gameId,
    error,
    gameLoading,
    isPolling,
    handleCreateGame,
    handleJoinGame,
    handleMakeMove,
    handleLeaveGame,
    startPolling,
    stopPolling,
    setPlayerName,
    setGameId,
  };
};
