import { boxIndex, parseSudokuGrid } from "./grid.ts";

const SIZE = 9;
const DIGIT_MASK = 0x3fe;

const MALFORMED = "Sudoku grid must be a 9 by 9 array of digits from 0 to 9.";

type SearchResult = {
  count: number;
  solution: number[][] | null;
};

function popCount(mask: number): number {
  let count = 0;
  let bits = mask;
  while (bits !== 0) {
    bits &= bits - 1;
    count += 1;
  }
  return count;
}

function search(value: unknown, limit: number): SearchResult {
  const cells = parseSudokuGrid(value);
  if (!cells) throw new Error(MALFORMED);

  const rows = Array<number>(SIZE).fill(0);
  const columns = Array<number>(SIZE).fill(0);
  const boxes = Array<number>(SIZE).fill(0);

  for (let row = 0; row < SIZE; row += 1) {
    for (let column = 0; column < SIZE; column += 1) {
      const digit = cells[row][column];
      if (digit === 0) continue;

      const bit = 1 << digit;
      const box = boxIndex(row, column);
      if (
        (rows[row] & bit) !== 0 ||
        (columns[column] & bit) !== 0 ||
        (boxes[box] & bit) !== 0
      ) {
        return { count: 0, solution: null };
      }

      rows[row] |= bit;
      columns[column] |= bit;
      boxes[box] |= bit;
    }
  }

  let count = 0;
  let solution: number[][] | null = null;

  const place = (): boolean => {
    if (count >= limit) return true;

    let bestRow = -1;
    let bestColumn = -1;
    let bestMask = 0;
    let bestOptions = 10;

    for (let row = 0; row < SIZE; row += 1) {
      for (let column = 0; column < SIZE; column += 1) {
        if (cells[row][column] !== 0) continue;

        const mask =
          DIGIT_MASK &
          ~(rows[row] | columns[column] | boxes[boxIndex(row, column)]);
        const options = popCount(mask);
        if (options === 0) return false;
        if (options < bestOptions) {
          bestRow = row;
          bestColumn = column;
          bestMask = mask;
          bestOptions = options;
          if (options === 1) break;
        }
      }
      if (bestOptions === 1) break;
    }

    if (bestRow === -1) {
      count += 1;
      if (solution === null) {
        solution = cells.map((row) => row.slice());
      }
      return count >= limit;
    }

    const box = boxIndex(bestRow, bestColumn);
    let bits = bestMask;
    while (bits !== 0) {
      const bit = bits & -bits;
      bits ^= bit;
      cells[bestRow][bestColumn] = 31 - Math.clz32(bit);
      rows[bestRow] |= bit;
      columns[bestColumn] |= bit;
      boxes[box] |= bit;

      const stop = place();

      rows[bestRow] ^= bit;
      columns[bestColumn] ^= bit;
      boxes[box] ^= bit;
      cells[bestRow][bestColumn] = 0;
      if (stop) return true;
    }

    return false;
  };

  place();
  return { count, solution };
}

export function countSudokuSolutions(value: unknown, limit = 2): number {
  return search(value, limit).count;
}

export function solveSudoku(value: unknown): number[][] | null {
  return search(value, 1).solution;
}
