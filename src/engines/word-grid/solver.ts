import { ITALIAN_DICTIONARY } from "./dictionary.ts";

export const WORD_GRID_SIZE = 4;
export const MIN_WORD_LENGTH = 3;

export type GridCoord = {
  row: number;
  column: number;
};

export function normalizeGridWord(raw: string): string {
  return raw
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
}

export function parseWordGrid(value: unknown): string[][] | null {
  if (!Array.isArray(value) || value.length !== WORD_GRID_SIZE) return null;

  const grid: string[][] = [];
  for (const row of value) {
    if (!Array.isArray(row) || row.length !== WORD_GRID_SIZE) return null;
    const parsedRow: string[] = [];
    for (const cell of row) {
      if (typeof cell !== "string" || !/^[A-Z]$/.test(cell)) return null;
      parsedRow.push(cell);
    }
    grid.push(parsedRow);
  }
  return grid;
}

export function areAdjacent(first: GridCoord, second: GridCoord): boolean {
  const rowDiff = Math.abs(first.row - second.row);
  const colDiff = Math.abs(first.column - second.column);
  return (rowDiff !== 0 || colDiff !== 0) && rowDiff <= 1 && colDiff <= 1;
}

/**
 * Validates an explicit player tile path (8-directional adjacency, no cell
 * visited more than once) and returns the formed word or null.
 */
export function wordFromPath(
  grid: readonly (readonly string[])[],
  path: readonly GridCoord[],
): string | null {
  if (grid.length !== WORD_GRID_SIZE) return null;
  if (path.length < MIN_WORD_LENGTH) return null;

  const visited = new Set<string>();
  let word = "";

  for (let index = 0; index < path.length; index += 1) {
    const step = path[index];
    if (
      !Number.isInteger(step.row) ||
      !Number.isInteger(step.column) ||
      step.row < 0 ||
      step.column < 0 ||
      step.row >= WORD_GRID_SIZE ||
      step.column >= WORD_GRID_SIZE
    ) {
      return null;
    }

    const key = `${step.row},${step.column}`;
    if (visited.has(key)) return null;
    if (index > 0 && !areAdjacent(path[index - 1], step)) return null;

    const letter = grid[step.row]?.[step.column];
    if (!letter || !/^[A-Z]$/.test(letter)) return null;

    visited.add(key);
    word += letter;
  }

  return word;
}

/**
 * Deterministic 8-directional DFS path finder. Returns a valid path for `word`
 * on `grid` without cell reuse, or `null` if the word cannot be traced.
 */
export function findWordPath(
  grid: readonly (readonly string[])[],
  rawWord: string,
): GridCoord[] | null {
  const word = normalizeGridWord(rawWord);
  if (word.length < MIN_WORD_LENGTH || !/^[A-Z]+$/.test(word)) return null;
  if (grid.length !== WORD_GRID_SIZE) return null;

  const visited = Array.from({ length: WORD_GRID_SIZE }, () =>
    Array.from({ length: WORD_GRID_SIZE }, () => false),
  );
  const path: GridCoord[] = [];

  function dfs(row: number, column: number, index: number): boolean {
    if (grid[row]?.[column] !== word[index]) return false;
    visited[row][column] = true;
    path.push({ row, column });

    if (index === word.length - 1) return true;

    for (let dRow = -1; dRow <= 1; dRow += 1) {
      for (let dCol = -1; dCol <= 1; dCol += 1) {
        if (dRow === 0 && dCol === 0) continue;
        const nextRow = row + dRow;
        const nextCol = column + dCol;
        if (
          nextRow >= 0 &&
          nextCol >= 0 &&
          nextRow < WORD_GRID_SIZE &&
          nextCol < WORD_GRID_SIZE &&
          !visited[nextRow][nextCol]
        ) {
          if (dfs(nextRow, nextCol, index + 1)) return true;
        }
      }
    }

    path.pop();
    visited[row][column] = false;
    return false;
  }

  for (let row = 0; row < WORD_GRID_SIZE; row += 1) {
    for (let column = 0; column < WORD_GRID_SIZE; column += 1) {
      if (dfs(row, column, 0)) return path;
    }
  }

  return null;
}

/**
 * Deterministically solves a 4x4 grid against the given lexicon, returning all
 * traceable words in alphabetical order.
 */
export function solveWordGrid(
  grid: readonly (readonly string[])[],
  dictionary: ReadonlySet<string> = ITALIAN_DICTIONARY,
): string[] {
  const parsed = parseWordGrid(grid);
  if (!parsed) return [];

  const found: string[] = [];
  for (const candidate of dictionary) {
    if (candidate.length < MIN_WORD_LENGTH) continue;
    if (findWordPath(parsed, candidate) !== null) {
      found.push(candidate);
    }
  }

  return found.sort((a, b) => a.localeCompare(b, "it-IT"));
}

/**
 * Every dictionary word of at least `minLength` letters that can be traced on
 * the grid (adjacent cells, no cell reuse), alphabetically ordered. Used to
 * verify a grid really contains enough words for its difficulty tier.
 */
export function findAllGridWords(
  grid: readonly (readonly string[])[],
  minLength: number = MIN_WORD_LENGTH,
  dictionary: ReadonlySet<string> = ITALIAN_DICTIONARY,
): string[] {
  return solveWordGrid(grid, dictionary).filter(
    (word) => word.length >= minLength,
  );
}
