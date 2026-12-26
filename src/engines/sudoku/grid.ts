const SIZE = 9;

export function parseSudokuGrid(value: unknown): number[][] | null {
  if (!Array.isArray(value) || value.length !== SIZE) return null;

  const grid: number[][] = [];

  for (const row of value) {
    if (!Array.isArray(row) || row.length !== SIZE) return null;

    const next: number[] = [];
    for (const cell of row) {
      if (
        typeof cell !== "number" ||
        !Number.isInteger(cell) ||
        cell < 0 ||
        cell > SIZE
      ) {
        return null;
      }
      next.push(cell);
    }
    grid.push(next);
  }

  return grid;
}

export function boxIndex(row: number, column: number): number {
  return Math.floor(row / 3) * 3 + Math.floor(column / 3);
}
