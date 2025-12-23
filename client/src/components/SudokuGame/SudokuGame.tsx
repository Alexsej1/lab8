import React, { useState, useEffect } from 'react';
import { useSudokuGame } from '../../hooks/useSudokuGame';
import { useAuth } from '../../auth/authContext';
import './SudokuGame.scss';

export const SudokuGame: React.FC = () => {
  const {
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
    setGameId
  } = useSudokuGame();

  const { user } = useAuth();
  const [gameIdInput, setGameIdInput] = useState('');
  const [selectedCell, setSelectedCell] = useState<{row: number, col: number} | null>(null);
  const [selectedValue, setSelectedValue] = useState<number | null>(null);

  useEffect(() => {
    if (gameState && gameState.status === 'in_progress' && !isPolling) {
      startPolling();
    }
    
    return () => {
      if (isPolling) {
        stopPolling();
      }
    };
  }, [gameState, isPolling, startPolling, stopPolling]);

  const renderBoard = () => {
    if (!gameState || !gameState.board) return null;

    const board = Array(9).fill(null).map(() => Array(9).fill(null));
    
    // Заполняем доску
    gameState.board.forEach((cell: any) => {
      board[cell.row][cell.col] = cell;
    });

    return (
      <div className="sudoku-board">
        {board.map((row, rowIndex) => (
          <div key={rowIndex} className="sudoku-row">
            {row.map((cell, colIndex) => {
              if (!cell) return null;
              
              const isSelected = selectedCell && selectedCell.row === rowIndex && selectedCell.col === colIndex;
              const isFixed = cell.isFixed;
              const isCurrentPlayerCell = cell.playerId === playerId;
              const isOtherPlayerCell = cell.playerId && cell.playerId !== playerId;

              return (
                <div
                  key={colIndex}
                  className={`sudoku-cell 
                    ${isFixed ? 'fixed' : ''}
                    ${isSelected ? 'selected' : ''}
                    ${isCurrentPlayerCell ? 'current-player' : ''}
                    ${isOtherPlayerCell ? 'other-player' : ''}
                    ${rowIndex % 3 === 2 ? 'bottom-border' : ''}
                    ${colIndex % 3 === 2 ? 'right-border' : ''}`}
                  onClick={() => !isFixed && handleCellClick(rowIndex, colIndex)}
                >
                  {cell.value || ''}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    );
  };

  const handleCellClick = (row: number, col: number) => {
    setSelectedCell({ row, col });
    const cell = gameState.board.find((c: any) => c.row === row && c.col === col);
    setSelectedValue(cell?.value || null);
  };

  const handleNumberClick = (value: number) => {
    if (selectedCell && gameState) {
      handleMakeMove(selectedCell.row, selectedCell.col, value);
      setSelectedValue(value);
    }
  };

  const handleCreateGameClick = () => {
    if (user?.username) {
      handleCreateGame(user.username);
    }
  };

  const handleJoinGameClick = () => {
    if (user?.username && gameIdInput.trim()) {
      handleJoinGame(gameIdInput, user.username);
    }
  };

  const renderGameInfo = () => {
    if (!gameState) return null;

    return (
      <div className="game-info">
        <h3>Game ID: {gameState.id}</h3>
        <p>Status: {gameState.status}</p>
        <p>Players:</p>
        <ul>
          {gameState.players.map((player: any) => (
            <li key={player.id}>
              {player.name} {player.isHost ? '(Host)' : ''}
              {player.id === gameState.currentPlayerId && gameState.status === 'in_progress' ? ' (Current)' : ''}
              {player.id === playerId ? ' (You)' : ''}
            </li>
          ))}
        </ul>
        {gameState.status === 'completed' && <p className="game-completed">Game Completed!</p>}
      </div>
    );
  };

  const renderNumberPad = () => {
    if (!gameState || gameState.status !== 'in_progress') {
      return null;
    }

    return (
      <div className="number-pad">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
          <button
            key={num}
            className="number-button"
            onClick={() => handleNumberClick(num)}
            disabled={!selectedCell}
          >
            {num}
          </button>
        ))}
      </div>
    );
  };

  if (gameLoading) {
    return <div className="sudoku-game">Loading game...</div>;
  }

  if (!gameState) {
    return (
      <div className="sudoku-game setup-screen">
        <h2>Sudoku Online Game</h2>
        
        <div className="setup-form">
          <div className="setup-actions">
            <button onClick={handleCreateGameClick}>Create New Game</button>
            
            <div className="join-game">
              <input
                type="text"
                placeholder="Game ID"
                value={gameIdInput}
                onChange={(e) => setGameIdInput(e.target.value)}
              />
              <button onClick={handleJoinGameClick}>Join Game</button>
            </div>
          </div>
        </div>
        
        {error && <p className="error">{error}</p>}
      </div>
    );
  }

  return (
    <div className="sudoku-game">
      <h2>Sudoku Online Game</h2>
      
      {renderGameInfo()}
      
      {error && <p className="error">{error}</p>}
      
      <div className="game-container">
        {renderBoard()}
        {renderNumberPad()}
      </div>
      
      <div className="game-controls">
        {gameState.status === 'waiting' && gameState.players.length === 1 && (
          <p>Waiting for another player to join... Game ID: {gameState.id}</p>
        )}
        {gameState && (
          <button onClick={handleLeaveGame} className="exit-button">
            Exit Game
          </button>
        )}
      </div>
    </div>
  );
};