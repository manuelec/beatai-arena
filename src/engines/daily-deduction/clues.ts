import type { ClueSpec, DailyMode, NodeIdentity } from "./types.ts";

const COL_LETTERS = ["A", "B", "C", "D"] as const;

/** Precomputed 16-bit population count lookup table (0..65535). */
export const POPCOUNT_16 = (() => {
  const table = new Uint8Array(65536);
  for (let i = 1; i < 65536; i += 1) {
    table[i] = table[i >> 1] + (i & 1);
  }
  return table;
})();

export function cellCol(index: number, cols: number): number {
  return index % cols;
}

export function cellRow(index: number, cols: number): number {
  return Math.floor(index / cols);
}

export function colLabel(col: number): string {
  return COL_LETTERS[col] ?? String(col + 1);
}

export function rowLabel(row: number): string {
  return String(row + 1);
}

export function cellCoord(index: number, cols: number): string {
  return `${colLabel(cellCol(index, cols))}${rowLabel(cellRow(index, cols))}`;
}

export function neighbors8(
  index: number,
  cols: number,
  rows: number,
): number[] {
  const c = cellCol(index, cols);
  const r = cellRow(index, cols);
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        out.push(nr * cols + nc);
      }
    }
  }
  return out;
}

export function neighbors4(
  index: number,
  cols: number,
  rows: number,
): number[] {
  const c = cellCol(index, cols);
  const r = cellRow(index, cols);
  const out: number[] = [];
  if (r > 0) out.push((r - 1) * cols + c);
  if (r + 1 < rows) out.push((r + 1) * cols + c);
  if (c > 0) out.push(r * cols + (c - 1));
  if (c + 1 < cols) out.push(r * cols + (c + 1));
  return out;
}

export function rowCells(row: number, cols: number): number[] {
  const out: number[] = [];
  for (let c = 0; c < cols; c += 1) {
    out.push(row * cols + c);
  }
  return out;
}

export function colCells(col: number, cols: number, rows: number): number[] {
  const out: number[] = [];
  for (let r = 0; r < rows; r += 1) {
    out.push(r * cols + col);
  }
  return out;
}

export function cornerCells(cols: number, rows: number): number[] {
  return [0, cols - 1, (rows - 1) * cols, rows * cols - 1];
}

export function betweenCells(
  cellA: number,
  cellB: number,
  cols: number,
): number[] {
  const cA = cellCol(cellA, cols);
  const rA = cellRow(cellA, cols);
  const cB = cellCol(cellB, cols);
  const rB = cellRow(cellB, cols);
  const out: number[] = [];
  if (rA === rB) {
    const minC = Math.min(cA, cB);
    const maxC = Math.max(cA, cB);
    for (let c = minC + 1; c < maxC; c += 1) {
      out.push(rA * cols + c);
    }
  } else if (cA === cB) {
    const minR = Math.min(rA, rB);
    const maxR = Math.max(rA, rB);
    for (let r = minR + 1; r < maxR; r += 1) {
      out.push(r * cols + cA);
    }
  }
  return out;
}

export function cellsToBitmask(cells: readonly number[]): number {
  let mask = 0;
  for (const idx of cells) {
    mask |= 1 << idx;
  }
  return mask;
}

export function identitiesToMoleMask(
  identities: readonly NodeIdentity[],
): number {
  let mask = 0;
  for (let i = 0; i < identities.length; i += 1) {
    if (identities[i] === "mole") {
      mask |= 1 << i;
    }
  }
  return mask;
}

function countIdentityInMask(
  moleMask: number,
  scopeMask: number,
  scopeSize: number,
  identity: NodeIdentity,
): number {
  const moleCount = POPCOUNT_16[moleMask & scopeMask];
  return identity === "mole" ? moleCount : scopeSize - moleCount;
}

function isLineConnected(
  moleMask: number,
  lineIndices: readonly number[],
  identity: NodeIdentity,
): boolean {
  let first = -1;
  let last = -1;
  let count = 0;
  for (let i = 0; i < lineIndices.length; i += 1) {
    const cell = lineIndices[i];
    const isMole = ((moleMask >> cell) & 1) === 1;
    const matches = identity === "mole" ? isMole : !isMole;
    if (matches) {
      if (first === -1) first = i;
      last = i;
      count += 1;
    }
  }
  return count >= 2 && last - first + 1 === count;
}

export type CompiledClue = {
  readonly spec: ClueSpec;
  readonly scopeCells: readonly number[];
  readonly evaluate: (moleMask: number) => boolean;
};

/**
 * Compiles any `ClueSpec` into a fast integer-bitmask predicate and exact scope array.
 * Convention: bit `i === 1` in `moleMask` means cell `i` is `"mole"`; `0` means `"agent"`.
 */
export function compileClue(
  spec: ClueSpec,
  cols: number,
  rows: number,
): CompiledClue {
  switch (spec.kind) {
    case "neighbors_exact": {
      const cells = neighbors8(spec.speaker, cols, rows);
      const mask = cellsToBitmask(cells);
      const len = cells.length;
      const target = spec.count;
      const id = spec.identity;
      return {
        spec,
        scopeCells: cells,
        evaluate: (moleMask) =>
          countIdentityInMask(moleMask, mask, len, id) === target,
      };
    }

    case "orthogonal_exact": {
      const cells = neighbors4(spec.speaker, cols, rows);
      const mask = cellsToBitmask(cells);
      const len = cells.length;
      const target = spec.count;
      const id = spec.identity;
      return {
        spec,
        scopeCells: cells,
        evaluate: (moleMask) =>
          countIdentityInMask(moleMask, mask, len, id) === target,
      };
    }

    case "row_exact": {
      const cells = rowCells(spec.row, cols);
      const mask = cellsToBitmask(cells);
      const len = cells.length;
      const target = spec.count;
      const id = spec.identity;
      return {
        spec,
        scopeCells: cells,
        evaluate: (moleMask) =>
          countIdentityInMask(moleMask, mask, len, id) === target,
      };
    }

    case "col_exact": {
      const cells = colCells(spec.col, cols, rows);
      const mask = cellsToBitmask(cells);
      const len = cells.length;
      const target = spec.count;
      const id = spec.identity;
      return {
        spec,
        scopeCells: cells,
        evaluate: (moleMask) =>
          countIdentityInMask(moleMask, mask, len, id) === target,
      };
    }

    case "row_majority": {
      const cells = rowCells(spec.row, cols);
      const mask = cellsToBitmask(cells);
      const len = cells.length;
      const id = spec.identity;
      return {
        spec,
        scopeCells: cells,
        evaluate: (moleMask) => {
          const c = countIdentityInMask(moleMask, mask, len, id);
          return c > len - c;
        },
      };
    }

    case "col_majority": {
      const cells = colCells(spec.col, cols, rows);
      const mask = cellsToBitmask(cells);
      const len = cells.length;
      const id = spec.identity;
      return {
        spec,
        scopeCells: cells,
        evaluate: (moleMask) => {
          const c = countIdentityInMask(moleMask, mask, len, id);
          return c > len - c;
        },
      };
    }

    case "row_connected": {
      const cells = rowCells(spec.row, cols);
      const id = spec.identity;
      return {
        spec,
        scopeCells: cells,
        evaluate: (moleMask) => isLineConnected(moleMask, cells, id),
      };
    }

    case "col_connected": {
      const cells = colCells(spec.col, cols, rows);
      const id = spec.identity;
      return {
        spec,
        scopeCells: cells,
        evaluate: (moleMask) => isLineConnected(moleMask, cells, id),
      };
    }

    case "corners_exact": {
      const cells = cornerCells(cols, rows);
      const mask = cellsToBitmask(cells);
      const len = cells.length;
      const target = spec.count;
      const id = spec.identity;
      return {
        spec,
        scopeCells: cells,
        evaluate: (moleMask) =>
          countIdentityInMask(moleMask, mask, len, id) === target,
      };
    }

    case "between_exact": {
      const cells = betweenCells(spec.cellA, spec.cellB, cols);
      const mask = cellsToBitmask(cells);
      const len = cells.length;
      const target = spec.count;
      const id = spec.identity;
      return {
        spec,
        scopeCells: cells,
        evaluate: (moleMask) =>
          countIdentityInMask(moleMask, mask, len, id) === target,
      };
    }

    case "shared_neighbors_exact": {
      const nA = new Set(neighbors8(spec.speaker, cols, rows));
      const cells = neighbors8(spec.otherCell, cols, rows).filter((x) =>
        nA.has(x),
      );
      const mask = cellsToBitmask(cells);
      const len = cells.length;
      const target = spec.count;
      const id = spec.identity;
      return {
        spec,
        scopeCells: cells,
        evaluate: (moleMask) =>
          countIdentityInMask(moleMask, mask, len, id) === target,
      };
    }

    case "pair_relation": {
      const { cellA, cellB, relation } = spec;
      const cells = [cellA, cellB];
      return {
        spec,
        scopeCells: cells,
        evaluate: (moleMask) => {
          const bitA = (moleMask >> cellA) & 1;
          const bitB = (moleMask >> cellB) & 1;
          return relation === "same" ? bitA === bitB : bitA !== bitB;
        },
      };
    }

    case "rows_compare": {
      const cellsA = rowCells(spec.rowA, cols);
      const cellsB = rowCells(spec.rowB, cols);
      const maskA = cellsToBitmask(cellsA);
      const maskB = cellsToBitmask(cellsB);
      const len = cols;
      const id = spec.identity;
      const rel = spec.relation;
      return {
        spec,
        scopeCells: [...cellsA, ...cellsB],
        evaluate: (moleMask) => {
          const cA = countIdentityInMask(moleMask, maskA, len, id);
          const cB = countIdentityInMask(moleMask, maskB, len, id);
          return rel === "more" ? cA > cB : cA === cB;
        },
      };
    }

    case "cols_compare": {
      const cellsA = colCells(spec.colA, cols, rows);
      const cellsB = colCells(spec.colB, cols, rows);
      const maskA = cellsToBitmask(cellsA);
      const maskB = cellsToBitmask(cellsB);
      const len = rows;
      const id = spec.identity;
      const rel = spec.relation;
      return {
        spec,
        scopeCells: [...cellsA, ...cellsB],
        evaluate: (moleMask) => {
          const cA = countIdentityInMask(moleMask, maskA, len, id);
          const cB = countIdentityInMask(moleMask, maskB, len, id);
          return rel === "more" ? cA > cB : cA === cB;
        },
      };
    }

    case "global_exact": {
      const total = cols * rows;
      const cells = Array.from({ length: total }, (_, i) => i);
      const mask = (1 << total) - 1;
      const target = spec.count;
      const id = spec.identity;
      return {
        spec,
        scopeCells: cells,
        evaluate: (moleMask) =>
          countIdentityInMask(moleMask, mask, total, id) === target,
      };
    }

    case "direct_identity": {
      const t = spec.targetCell;
      const wantMole = spec.identity === "mole" ? 1 : 0;
      return {
        spec,
        scopeCells: [t],
        evaluate: (moleMask) => ((moleMask >> t) & 1) === wantMole,
      };
    }
  }
}

export function getClueScopeCells(
  spec: ClueSpec,
  cols: number,
  rows: number,
): readonly number[] {
  return compileClue(spec, cols, rows).scopeCells;
}

/**
 * Enumerates candidate clues for `speaker` consistent with `truthMask` and `shouldBeTrue`.
 * - In `"always-true"` mode, `shouldBeTrue` is always `true`.
 * - In `"mole-lies"` mode, `shouldBeTrue` is `true` for Agent speakers and `false` for Mole speakers.
 * - On `mode === "standard"` (`3×4` daily dossier), excludes `row_connected`, `col_connected`,
 *   `shared_neighbors_exact`, `rows_compare`, `cols_compare`, and `direct_identity` so every
 *   clue is intuitive, constructive, and joyful to read.
 */
export function buildCandidateCluesForSpeaker(
  speaker: number,
  truthMask: number,
  cols: number,
  rows: number,
  shouldBeTrue: boolean,
  mode: DailyMode = "weekend-4x4",
): CompiledClue[] {
  const total = cols * rows;
  const rawSpecs: ClueSpec[] = [];
  const isStandard = mode === "standard";
  const allowConnected = !isStandard && shouldBeTrue;
  const allowTier3Comparisons = mode === "weekend-4x4";

  // 1. 8-neighbor exact counts
  const n8 = neighbors8(speaker, cols, rows);
  for (const identity of ["mole", "agent"] as const) {
    for (let count = 0; count <= n8.length; count += 1) {
      const isExtreme = count === 0 || count === n8.length;
      rawSpecs.push({
        kind: "neighbors_exact",
        speaker,
        identity,
        count,
        tier: isExtreme ? 1 : 2,
      });
    }
  }

  // 2. Orthogonal 4-neighbor counts
  const n4 = neighbors4(speaker, cols, rows);
  for (const identity of ["mole", "agent"] as const) {
    for (let count = 0; count <= n4.length; count += 1) {
      rawSpecs.push({
        kind: "orthogonal_exact",
        speaker,
        identity,
        count,
        tier: count === 0 || count === n4.length ? 1 : 2,
      });
    }
  }

  // 3. Row exact & majority (& connected on non-standard modes)
  for (let r = 0; r < rows; r += 1) {
    for (const identity of ["mole", "agent"] as const) {
      for (let count = 0; count <= cols; count += 1) {
        rawSpecs.push({
          kind: "row_exact",
          row: r,
          identity,
          count,
          tier: count === 0 || count === cols ? 1 : 2,
        });
      }
      rawSpecs.push({
        kind: "row_majority",
        row: r,
        identity,
        tier: 2,
      });
      if (allowConnected) {
        rawSpecs.push({
          kind: "row_connected",
          row: r,
          identity,
          tier: 2,
        });
      }
    }
  }

  // 4. Column exact & majority (& connected on non-standard modes)
  for (let c = 0; c < cols; c += 1) {
    for (const identity of ["mole", "agent"] as const) {
      for (let count = 0; count <= rows; count += 1) {
        rawSpecs.push({
          kind: "col_exact",
          col: c,
          identity,
          count,
          tier: count === 0 || count === rows ? 1 : 2,
        });
      }
      rawSpecs.push({
        kind: "col_majority",
        col: c,
        identity,
        tier: 2,
      });
      if (allowConnected) {
        rawSpecs.push({
          kind: "col_connected",
          col: c,
          identity,
          tier: 2,
        });
      }
    }
  }

  // 5. Corners exact
  for (let count = 0; count <= 4; count += 1) {
    rawSpecs.push({
      kind: "corners_exact",
      identity: "mole",
      count,
      tier: 2,
    });
  }

  // 6. Between-pair exact (same row or same col with 1..2 interior cells)
  const spR = cellRow(speaker, cols);
  const spC = cellCol(speaker, cols);
  for (let other = 0; other < total; other += 1) {
    if (other === speaker) continue;
    const otR = cellRow(other, cols);
    const otC = cellCol(other, cols);
    if (spR === otR && Math.abs(spC - otC) >= 2) {
      const len = Math.abs(spC - otC) - 1;
      for (let count = 0; count <= len; count += 1) {
        rawSpecs.push({
          kind: "between_exact",
          cellA: Math.min(speaker, other),
          cellB: Math.max(speaker, other),
          identity: "mole",
          count,
          tier: len === 1 ? 1 : 2,
        });
      }
    } else if (spC === otC && Math.abs(spR - otR) >= 2) {
      const len = Math.abs(spR - otR) - 1;
      for (let count = 0; count <= len; count += 1) {
        rawSpecs.push({
          kind: "between_exact",
          cellA: Math.min(speaker, other),
          cellB: Math.max(speaker, other),
          identity: "mole",
          count,
          tier: len === 1 ? 1 : 2,
        });
      }
    }
  }

  // 7. Shared neighbors between speaker and nearby cell (weekend-4x4 only)
  if (allowTier3Comparisons && shouldBeTrue) {
    for (const other of n8) {
      const shared = neighbors8(other, cols, rows).filter((x) =>
        n8.includes(x),
      );
      if (shared.length >= 2) {
        for (let count = 0; count <= shared.length; count += 1) {
          rawSpecs.push({
            kind: "shared_neighbors_exact",
            speaker,
            otherCell: other,
            identity: "mole",
            count,
            tier: 3,
          });
        }
      }
    }
  }

  // 8. Pair relation (two neighbors of speaker)
  for (let i = 0; i < n4.length; i += 1) {
    for (let j = i + 1; j < n4.length; j += 1) {
      const a = Math.min(n4[i], n4[j]);
      const b = Math.max(n4[i], n4[j]);
      rawSpecs.push({
        kind: "pair_relation",
        cellA: a,
        cellB: b,
        relation: "same",
        tier: 1,
      });
      rawSpecs.push({
        kind: "pair_relation",
        cellA: a,
        cellB: b,
        relation: "different",
        tier: 1,
      });
    }
  }

  // 9. Rows compare & Cols compare (weekend-4x4 only)
  if (allowTier3Comparisons) {
    for (let rA = 0; rA < rows; rA += 1) {
      for (let rB = rA + 1; rB < rows; rB += 1) {
        rawSpecs.push({
          kind: "rows_compare",
          rowA: rA,
          rowB: rB,
          relation: "equal",
          identity: "mole",
          tier: 3,
        });
        rawSpecs.push({
          kind: "rows_compare",
          rowA: rA,
          rowB: rB,
          relation: "more",
          identity: "mole",
          tier: 3,
        });
        rawSpecs.push({
          kind: "rows_compare",
          rowA: rB,
          rowB: rA,
          relation: "more",
          identity: "mole",
          tier: 3,
        });
      }
    }

    for (let cA = 0; cA < cols; cA += 1) {
      for (let cB = cA + 1; cB < cols; cB += 1) {
        rawSpecs.push({
          kind: "cols_compare",
          colA: cA,
          colB: cB,
          relation: "equal",
          identity: "mole",
          tier: 3,
        });
        rawSpecs.push({
          kind: "cols_compare",
          colA: cA,
          colB: cB,
          relation: "more",
          identity: "mole",
          tier: 3,
        });
        rawSpecs.push({
          kind: "cols_compare",
          colA: cB,
          colB: cA,
          relation: "more",
          identity: "mole",
          tier: 3,
        });
      }
    }
  }

  // 10. Global exact Mole count
  for (let count = 3; count <= total - 3; count += 1) {
    rawSpecs.push({
      kind: "global_exact",
      identity: "mole",
      count,
      tier: 3,
    });
  }

  // 11. Direct neighbor pointer (non-standard modes fallback)
  if (!isStandard) {
    for (const targetCell of n4) {
      rawSpecs.push({
        kind: "direct_identity",
        targetCell,
        identity: "mole",
        tier: 1,
      });
      rawSpecs.push({
        kind: "direct_identity",
        targetCell,
        identity: "agent",
        tier: 1,
      });
    }
  }

  const valid: CompiledClue[] = [];
  for (const spec of rawSpecs) {
    const compiled = compileClue(spec, cols, rows);
    if (compiled.evaluate(truthMask) === shouldBeTrue) {
      valid.push(compiled);
    }
  }
  return valid;
}
