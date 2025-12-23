// Утилиты для работы с Судоку

// Генерация пустой доски Судоку
export function generateEmptyBoard(): Array<{row: number, col: number, value: number | null, isFixed: boolean}> {
  const board: Array<{row: number, col: number, value: number | null, isFixed: boolean}> = [];
  
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      board.push({
        row,
        col,
        value: null,
        isFixed: false
      });
    }
  }
  
  return board;
}

// Генерация начальной доски Судоку с заданным количеством заполненных ячеек
export function generateSudokuBoard(difficulty: 'easy' | 'medium' | 'hard' = 'medium'): Array<{row: number, col: number, value: number | null, isFixed: boolean}> {
  const board: Array<{row: number, col: number, value: number | null, isFixed: boolean}> = [];
  
  // Создаем решённую доску
  const solvedBoard = generateSolvedBoard();
  
  // Определяем количество ячеек для удаления в зависимости от сложности
  let cellsToRemove: number;
  switch (difficulty) {
    case 'easy':
      cellsToRemove = 30; // Удаляем 30 ячеек, оставляем 51
      break;
    case 'medium':
      cellsToRemove = 45; // Удаляем 45 ячеек, оставляем 36
      break;
    case 'hard':
      cellsToRemove = 55; // Удаляем 55 ячеек, оставляем 26
      break;
    default:
      cellsToRemove = 45;
  }
  
  // Создаем копию решённой доски и удаляем случайные ячейки
  const boardCopy = JSON.parse(JSON.stringify(solvedBoard)) as Array<{row: number, col: number, value: number | null, isFixed: boolean}>;
  
  // Удаляем случайные ячейки
  for (let i = 0; i < cellsToRemove; i++) {
    let randomIndex: number;
    do {
      randomIndex = Math.floor(Math.random() * 81);
    } while (boardCopy[randomIndex].value === null); // Находим заполненную ячейку
    
    boardCopy[randomIndex].value = null;
    boardCopy[randomIndex].isFixed = false;
  }
  
  return boardCopy;
}

// Генерация решённой доски Судоку
function generateSolvedBoard(): Array<{row: number, col: number, value: number | null, isFixed: boolean}> {
  const board: Array<{row: number, col: number, value: number | null, isFixed: boolean}> = [];
  
  // Начинаем с пустой доски
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      board.push({
        row,
        col,
        value: null,
        isFixed: true
      });
    }
  }
  
  // Решаем доску (простой алгоритм заполнения)
  solveBoard(board);
  
  return board;
}

// Простой решатель Судоку (бэктрекинг)
function solveBoard(board: Array<{row: number, col: number, value: number | null, isFixed: boolean}>): boolean {
  for (let i = 0; i < 81; i++) {
    const row = Math.floor(i / 9);
    const col = i % 9;
    
    if (board[i].value === null) {
      for (let num = 1; num <= 9; num++) {
        if (isValidMove(board, row, col, num)) {
          board[i].value = num;
          
          if (solveBoard(board)) {
            return true;
          }
          
          board[i].value = null; // Откат
        }
      }
      return false; // Триггер бэктрекинга
    }
  }
  return true; // Доска решена
}

// Проверка, является ли ход допустимым
function isValidMove(board: Array<{row: number, col: number, value: number | null, isFixed: boolean}>, row: number, col: number, num: number): boolean {
  // Проверяем строку
  for (let c = 0; c < 9; c++) {
    const index = row * 9 + c;
    if (c !== col && board[index].value === num) {
      return false;
    }
  }
  
  // Проверяем столбец
  for (let r = 0; r < 9; r++) {
    const index = r * 9 + col;
    if (r !== row && board[index].value === num) {
      return false;
    }
  }
  
  // Проверяем 3x3 подсетку
  const startRow = Math.floor(row / 3) * 3;
  const startCol = Math.floor(col / 3) * 3;
  
  for (let r = startRow; r < startRow + 3; r++) {
    for (let c = startCol; c < startCol + 3; c++) {
      const index = r * 9 + c;
      if (r !== row && c !== col && board[index].value === num) {
        return false;
      }
    }
  }
  
  return true;
}

// Проверка, является ли доска решённой
export function isBoardSolved(board: Array<{row: number, col: number, value: number | null, isFixed: boolean}>): boolean {
  for (const cell of board) {
    if (cell.value === null) {
      return false;
    }
  }
  
  // Проверяем все строки, столбцы и подсетки
  for (let i = 0; i < 9; i++) {
    if (!isSetComplete(getRow(board, i)) || !isSetComplete(getColumn(board, i)) || !isSetComplete(getSubgrid(board, i))) {
      return false;
    }
  }
  
  return true;
}

// Проверка, является ли ход допустимым для игры
export function isValidGameMove(board: Array<{row: number, col: number, value: number | null, isFixed: boolean}>, row: number, col: number, value: number): boolean {
  // Проверяем, что ячейка не является фиксированной
  const cellIndex = row * 9 + col;
  if (board[cellIndex].isFixed) {
    return false;
  }
  
  // Проверяем, что значение находится в диапазоне 1-9
  if (value < 1 || value > 9) {
    return false;
  }
  
  // Проверяем, является ли ход допустимым с точки зрения правил Судоку
  return isValidMove(board, row, col, value);
}

// Вспомогательные функции
function getRow(board: Array<{row: number, col: number, value: number | null, isFixed: boolean}>, row: number): number[] {
  const result: number[] = [];
  for (let col = 0; col < 9; col++) {
    const cell = board[row * 9 + col];
    if (cell.value !== null) {
      result.push(cell.value);
    }
  }
  return result;
}

function getColumn(board: Array<{row: number, col: number, value: number | null, isFixed: boolean}>, col: number): number[] {
  const result: number[] = [];
  for (let row = 0; row < 9; row++) {
    const cell = board[row * 9 + col];
    if (cell.value !== null) {
      result.push(cell.value);
    }
  }
  return result;
}

function getSubgrid(board: Array<{row: number, col: number, value: number | null, isFixed: boolean}>, subgridIndex: number): number[] {
  const result: number[] = [];
  const startRow = Math.floor(subgridIndex / 3) * 3;
  const startCol = (subgridIndex % 3) * 3;
  
  for (let row = startRow; row < startRow + 3; row++) {
    for (let col = startCol; col < startCol + 3; col++) {
      const cell = board[row * 9 + col];
      if (cell.value !== null) {
        result.push(cell.value);
      }
    }
  }
  
  return result;
}

function isSetComplete(numbers: number[]): boolean {
  if (numbers.length !== 9) return false;
  
  const uniqueNumbers = new Set(numbers);
  return uniqueNumbers.size === 9;
}