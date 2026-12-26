import type {
  CircuitCheckpoint,
  CircuitCoord,
  CircuitDefinition,
  CircuitPuzzleSpec,
  CircuitValidationResult,
} from "./types.ts";

export const MIN_CIRCUIT_DIM = 3;
export const MAX_CIRCUIT_DIM = 9;

export const ORTHO_DIRS: readonly (readonly [number, number])[] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidCoord(
  value: unknown,
  width: number,
  height: number,
): value is CircuitCoord {
  if (!isPlainRecord(value)) return false;
  const { row, col } = value;
  return (
    typeof row === "number" &&
    typeof col === "number" &&
    Number.isInteger(row) &&
    Number.isInteger(col) &&
    row >= 0 &&
    row < height &&
    col >= 0 &&
    col < width
  );
}

export function areOrthogonallyAdjacent(
  a: CircuitCoord,
  b: CircuitCoord,
): boolean {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

/**
 * Validates the public board structure (`width`, `height`, `walls`, `checkpoints`)
 * including connectivity of all non-wall cells.
 */
export function validateCircuitSpec(spec: unknown): CircuitValidationResult {
  if (!isPlainRecord(spec)) {
    return {
      ok: false,
      code: "malformed-spec",
      reason: "Circuit specification must be an object",
    };
  }

  const { width, height, walls, checkpoints } = spec;
  if (
    typeof width !== "number" ||
    typeof height !== "number" ||
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < MIN_CIRCUIT_DIM ||
    width > MAX_CIRCUIT_DIM ||
    height < MIN_CIRCUIT_DIM ||
    height > MAX_CIRCUIT_DIM
  ) {
    return {
      ok: false,
      code: "invalid-dimensions",
      reason: `Grid dimensions must be integers between ${MIN_CIRCUIT_DIM} and ${MAX_CIRCUIT_DIM}`,
    };
  }

  if (!Array.isArray(walls)) {
    return {
      ok: false,
      code: "invalid-walls",
      reason: "walls must be an array of { row, col } coordinates",
    };
  }

  const totalCells = width * height;
  const wallMask = new Uint8Array(totalCells);
  for (const wall of walls) {
    if (!isValidCoord(wall, width, height)) {
      return {
        ok: false,
        code: "wall-out-of-bounds",
        reason: "Every wall coordinate must be an integer within grid bounds",
      };
    }
    const idx = wall.row * width + wall.col;
    if (wallMask[idx] === 1) {
      return {
        ok: false,
        code: "duplicate-wall",
        reason: `Duplicate wall at (${wall.row}, ${wall.col})`,
      };
    }
    wallMask[idx] = 1;
  }

  const freeCells = totalCells - walls.length;
  if (freeCells < 2) {
    return {
      ok: false,
      code: "insufficient-free-cells",
      reason: "Grid must have at least 2 non-wall cells",
    };
  }

  // BFS connectivity check on all free cells
  let firstFree = -1;
  for (let i = 0; i < totalCells; i += 1) {
    if (wallMask[i] === 0) {
      firstFree = i;
      break;
    }
  }
  const seen = new Uint8Array(totalCells);
  const queue = new Int32Array(totalCells);
  let head = 0;
  let tail = 0;
  seen[firstFree] = 1;
  queue[tail++] = firstFree;
  while (head < tail) {
    const curr = queue[head++];
    const r = Math.floor(curr / width);
    const c = curr % width;
    for (const [dr, dc] of ORTHO_DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= height || nc < 0 || nc >= width) continue;
      const next = nr * width + nc;
      if (wallMask[next] === 0 && seen[next] === 0) {
        seen[next] = 1;
        queue[tail++] = next;
      }
    }
  }
  if (tail !== freeCells) {
    return {
      ok: false,
      code: "disconnected-grid",
      reason: `Walls split the grid into disconnected regions (reachable ${tail}/${freeCells})`,
    };
  }

  if (!Array.isArray(checkpoints) || checkpoints.length < 2) {
    return {
      ok: false,
      code: "invalid-checkpoints",
      reason: "At least 2 checkpoints (1..K) are required",
    };
  }

  const seenOrders = new Set<number>();
  const seenCpCells = new Set<number>();
  for (const cp of checkpoints) {
    if (!isPlainRecord(cp) || !isValidCoord(cp, width, height)) {
      return {
        ok: false,
        code: "checkpoint-out-of-bounds",
        reason: "Every checkpoint must have integer row/col within grid bounds",
      };
    }
    const order = (cp as Record<string, unknown>).order;
    if (
      typeof order !== "number" ||
      !Number.isInteger(order) ||
      order < 1 ||
      order > checkpoints.length
    ) {
      return {
        ok: false,
        code: "invalid-checkpoint-order",
        reason: `Checkpoint orders must be strictly sequential 1..${checkpoints.length}`,
      };
    }
    if (seenOrders.has(order)) {
      return {
        ok: false,
        code: "duplicate-checkpoint-order",
        reason: `Duplicate checkpoint order ${order}`,
      };
    }
    seenOrders.add(order);

    const idx = cp.row * width + cp.col;
    if (wallMask[idx] === 1) {
      return {
        ok: false,
        code: "checkpoint-on-wall",
        reason: `Checkpoint ${order} is placed on a wall at (${cp.row}, ${cp.col})`,
      };
    }
    if (seenCpCells.has(idx)) {
      return {
        ok: false,
        code: "duplicate-checkpoint-cell",
        reason: `Multiple checkpoints share cell (${cp.row}, ${cp.col})`,
      };
    }
    seenCpCells.add(idx);
  }

  for (let order = 1; order <= checkpoints.length; order += 1) {
    if (!seenOrders.has(order)) {
      return {
        ok: false,
        code: "missing-checkpoint-order",
        reason: `Missing checkpoint order ${order} in 1..${checkpoints.length}`,
      };
    }
  }

  return {
    ok: true,
    freeCells,
    checkpointCount: checkpoints.length,
  };
}

/**
 * Validates a complete circuit definition (board structure + claimed Hamiltonian `path`).
 * Rejects out-of-bounds cells, disconnected walls, wall collisions, non-sequential checkpoints,
 * non-adjacent jumps, duplicate cells, wrong start/end, or out-of-order checkpoint traversal.
 */
export function validateCircuitDefinition(
  def: unknown,
): CircuitValidationResult {
  const boardCheck = validateCircuitSpec(def);
  if (!boardCheck.ok) return boardCheck;

  const typed = def as CircuitDefinition;
  const { width, height, walls, checkpoints, path } = typed;

  if (!Array.isArray(path)) {
    return {
      ok: false,
      code: "missing-path",
      reason: "Circuit definition must include a solution path array",
    };
  }

  if (path.length !== boardCheck.freeCells) {
    return {
      ok: false,
      code: "path-length-mismatch",
      reason: `Solution path length (${path.length}) must equal non-wall cell count (${boardCheck.freeCells})`,
    };
  }

  const totalCells = width * height;
  const wallMask = new Uint8Array(totalCells);
  for (const w of walls) {
    wallMask[w.row * width + w.col] = 1;
  }

  const checkpointAt = new Int32Array(totalCells);
  for (const cp of checkpoints) {
    checkpointAt[cp.row * width + cp.col] = cp.order;
  }

  const visited = new Uint8Array(totalCells);
  let expectedCheckpoint = 1;

  for (let i = 0; i < path.length; i += 1) {
    const cell = path[i];
    if (!isValidCoord(cell, width, height)) {
      return {
        ok: false,
        code: "path-out-of-bounds",
        reason: `Path step ${i} is out of grid bounds`,
      };
    }

    const idx = cell.row * width + cell.col;
    if (wallMask[idx] === 1) {
      return {
        ok: false,
        code: "path-hits-wall",
        reason: `Path step ${i} lands on a wall at (${cell.row}, ${cell.col})`,
      };
    }

    if (visited[idx] === 1) {
      return {
        ok: false,
        code: "path-duplicate-cell",
        reason: `Path visits cell (${cell.row}, ${cell.col}) more than once`,
      };
    }
    visited[idx] = 1;

    if (i > 0 && !areOrthogonallyAdjacent(path[i - 1], cell)) {
      return {
        ok: false,
        code: "path-non-adjacent",
        reason: `Path jumps non-adjacently from (${path[i - 1].row},${path[i - 1].col}) to (${cell.row},${cell.col})`,
      };
    }

    const cpOrder = checkpointAt[idx];
    if (i === 0 && cpOrder !== 1) {
      return {
        ok: false,
        code: "path-start-mismatch",
        reason: "Path must start on checkpoint 1",
      };
    }
    if (i === path.length - 1 && cpOrder !== boardCheck.checkpointCount) {
      return {
        ok: false,
        code: "path-end-mismatch",
        reason: `Path must end on final checkpoint ${boardCheck.checkpointCount}`,
      };
    }
    if (cpOrder > 0) {
      if (cpOrder !== expectedCheckpoint) {
        return {
          ok: false,
          code: "path-checkpoint-order",
          reason: `Path reached checkpoint ${cpOrder} when checkpoint ${expectedCheckpoint} was expected`,
        };
      }
      expectedCheckpoint += 1;
    }
  }

  if (expectedCheckpoint !== boardCheck.checkpointCount + 1) {
    return {
      ok: false,
      code: "path-missing-checkpoints",
      reason: "Path did not visit every checkpoint in order",
    };
  }

  return boardCheck;
}

type SolverSearchResult = {
  readonly count: number;
  readonly paths: CircuitCoord[][];
  readonly exhausted: boolean;
};

/**
 * Exact Hamiltonian path solver with:
 * - Bipartite parity early-exit
 * - Exact degree-1 forced-move & degree-0 dead-end pruning
 * - Manhattan step lower-bound pruning to next checkpoint & end
 * - Zero-allocation flat-array BFS connectivity check for remaining unvisited cells
 */
export function searchHamiltonianPaths(
  spec: CircuitPuzzleSpec,
  maxCount: number,
  collectPaths: boolean,
  maxNodes = Number.POSITIVE_INFINITY,
): SolverSearchResult {
  if (maxCount <= 0) {
    return { count: 0, paths: [], exhausted: true };
  }

  const check = validateCircuitSpec(spec);
  if (!check.ok) {
    return { count: 0, paths: [], exhausted: true };
  }

  const { width, height, walls, checkpoints } = spec;
  const totalCells = width * height;
  const freeCells = check.freeCells;
  const K = checkpoints.length;

  const isWall = new Uint8Array(totalCells);
  for (const w of walls) {
    isWall[w.row * width + w.col] = 1;
  }

  const cpAt = new Int32Array(totalCells);
  const cpIdx = new Int32Array(K + 1);
  for (const cp of checkpoints) {
    const idx = cp.row * width + cp.col;
    cpAt[idx] = cp.order;
    cpIdx[cp.order] = idx;
  }

  const startIdx = cpIdx[1];
  const endIdx = cpIdx[K];

  // Bipartite checkerboard parity check (exact necessary condition on grid graphs)
  let color0 = 0;
  let color1 = 0;
  for (let r = 0; r < height; r += 1) {
    for (let c = 0; c < width; c += 1) {
      const idx = r * width + c;
      if (isWall[idx] === 1) continue;
      if (((r + c) & 1) === 0) color0 += 1;
      else color1 += 1;
    }
  }
  const startRow = Math.floor(startIdx / width);
  const startCol = startIdx % width;
  const endRow = Math.floor(endIdx / width);
  const endCol = endIdx % width;
  const startColor = (startRow + startCol) & 1;
  const endColor = (endRow + endCol) & 1;

  if ((freeCells & 1) === 0) {
    if (color0 !== color1 || startColor === endColor) {
      return { count: 0, paths: [], exhausted: true };
    }
  } else {
    const majority = startColor === 0 ? color0 : color1;
    if (startColor !== endColor || majority !== (freeCells + 1) / 2) {
      return { count: 0, paths: [], exhausted: true };
    }
  }

  // Precompute flat neighbor lists and initial unvisited degrees
  const neighborOffset = new Int32Array(totalCells + 1);
  const neighborList = new Int32Array(totalCells * 4);
  const deg = new Int32Array(totalCells);
  const cellRow = new Int32Array(totalCells);
  const cellCol = new Int32Array(totalCells);

  let writePos = 0;
  for (let r = 0; r < height; r += 1) {
    for (let c = 0; c < width; c += 1) {
      const idx = r * width + c;
      cellRow[idx] = r;
      cellCol[idx] = c;
      neighborOffset[idx] = writePos;
      if (isWall[idx] === 1) continue;
      for (const [dr, dc] of ORTHO_DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= height || nc < 0 || nc >= width) continue;
        const nIdx = nr * width + nc;
        if (isWall[nIdx] === 0) {
          neighborList[writePos++] = nIdx;
          deg[idx] += 1;
        }
      }
    }
  }
  neighborOffset[totalCells] = writePos;

  const visited = new Uint8Array(totalCells);
  visited[startIdx] = 1;
  const startBegin = neighborOffset[startIdx];
  const startEnd = neighborOffset[startIdx + 1];
  const isNeighborOfStart = new Uint8Array(totalCells);
  for (let p = startBegin; p < startEnd; p += 1) {
    const u = neighborList[p];
    deg[u] -= 1;
    isNeighborOfStart[u] = 1;
  }

  // Initial degree check on all unvisited cells
  for (let idx = 0; idx < totalCells; idx += 1) {
    if (isWall[idx] === 1 || visited[idx] === 1) continue;
    if (idx === endIdx) {
      if (freeCells > 2 && deg[endIdx] < 1) {
        return { count: 0, paths: [], exhausted: true };
      }
    } else if (isNeighborOfStart[idx] === 1) {
      if (deg[idx] === 0) {
        return { count: 0, paths: [], exhausted: true };
      }
    } else if (deg[idx] < 2) {
      return { count: 0, paths: [], exhausted: true };
    }
  }

  const stackPath = new Int32Array(freeCells);
  stackPath[0] = startIdx;

  // Flat-array BFS scratch buffers (zero allocations during search)
  const bfsQueue = new Int32Array(totalCells);
  const bfsStamp = new Int32Array(totalCells);
  let currentStamp = 0;

  function isUnvisitedConnected(expectedCount: number): boolean {
    if (expectedCount <= 1) return true;
    currentStamp += 1;
    const stamp = currentStamp;
    let qHead = 0;
    let qTail = 0;
    bfsStamp[endIdx] = stamp;
    bfsQueue[qTail++] = endIdx;

    while (qHead < qTail) {
      const v = bfsQueue[qHead++];
      const begin = neighborOffset[v];
      const end = neighborOffset[v + 1];
      for (let p = begin; p < end; p += 1) {
        const w = neighborList[p];
        if (visited[w] === 0 && bfsStamp[w] !== stamp) {
          bfsStamp[w] = stamp;
          bfsQueue[qTail++] = w;
        }
      }
    }
    return qTail === expectedCount;
  }

  let solutions = 0;
  let nodes = 0;
  let exhausted = true;
  const collected: CircuitCoord[][] = [];

  function dfs(curr: number, visitedCount: number, nextCp: number): void {
    if (solutions >= maxCount) return;
    nodes += 1;
    if (nodes > maxNodes) {
      exhausted = false;
      return;
    }

    const remaining = freeCells - visitedCount;

    // Last step must land directly on endIdx (checkpoint K)
    if (remaining === 1) {
      if (nextCp !== K) return;
      const begin = neighborOffset[curr];
      const end = neighborOffset[curr + 1];
      for (let p = begin; p < end; p += 1) {
        if (neighborList[p] === endIdx) {
          stackPath[visitedCount] = endIdx;
          solutions += 1;
          if (collectPaths) {
            const coords: CircuitCoord[] = new Array(freeCells);
            for (let i = 0; i < freeCells; i += 1) {
              const cell = stackPath[i];
              coords[i] = { row: cellRow[cell], col: cellCol[cell] };
            }
            collected.push(coords);
          }
          return;
        }
      }
      return;
    }

    // Exact Manhattan lower bounds to next checkpoint and final checkpoint
    const currR = cellRow[curr];
    const currC = cellCol[curr];
    const targetCpIdx = cpIdx[nextCp];
    const distToNext =
      Math.abs(currR - cellRow[targetCpIdx]) +
      Math.abs(currC - cellCol[targetCpIdx]);
    if (distToNext > remaining - (K - nextCp)) return;

    const distToEnd = Math.abs(currR - endRow) + Math.abs(currC - endCol);
    if (distToEnd > remaining) return;

    // Inspect unvisited neighbors for degree-0 dead-ends and degree-1 forced moves
    const begin = neighborOffset[curr];
    const end = neighborOffset[curr + 1];
    let forced = -1;
    let unvisitedNeighbors = 0;

    for (let p = begin; p < end; p += 1) {
      const u = neighborList[p];
      if (visited[u] === 1) continue;
      unvisitedNeighbors += 1;
      if (u === endIdx) {
        // Cannot enter endIdx before the final step; it must still have >= 1 unvisited neighbor
        if (deg[endIdx] === 0) return;
        continue;
      }
      const d = deg[u];
      if (d === 0) return;
      if (d === 1) {
        if (forced !== -1) return; // Two forced dead-ends simultaneously
        forced = u;
      }
    }

    if (unvisitedNeighbors === 0) return;

    // Connectivity check whenever curr has >= 2 unvisited neighbors (possible corridor split)
    if (unvisitedNeighbors >= 2 && remaining >= 4) {
      if (!isUnvisitedConnected(remaining)) return;
    }

    if (forced !== -1) {
      const cp = cpAt[forced];
      if (cp !== 0 && cp !== nextCp) return;

      visited[forced] = 1;
      stackPath[visitedCount] = forced;
      const fBegin = neighborOffset[forced];
      const fEnd = neighborOffset[forced + 1];
      for (let p = fBegin; p < fEnd; p += 1) {
        const w = neighborList[p];
        if (visited[w] === 0) deg[w] -= 1;
      }

      dfs(forced, visitedCount + 1, cp === nextCp ? nextCp + 1 : nextCp);

      for (let p = fBegin; p < fEnd; p += 1) {
        const w = neighborList[p];
        if (visited[w] === 0) deg[w] += 1;
      }
      visited[forced] = 0;
      return;
    }

    // Collect up to 4 valid candidates and order by Warnsdorff + next-checkpoint priority
    const candidates: number[] = [];
    for (let p = begin; p < end; p += 1) {
      const u = neighborList[p];
      if (visited[u] === 1 || u === endIdx) continue;
      const cp = cpAt[u];
      if (cp !== 0 && cp !== nextCp) continue;
      candidates.push(u);
    }

    if (candidates.length === 0) return;

    if (candidates.length > 1) {
      const tR = cellRow[targetCpIdx];
      const tC = cellCol[targetCpIdx];
      candidates.sort((a, b) => {
        const aHit = cpAt[a] === nextCp ? 0 : 1;
        const bHit = cpAt[b] === nextCp ? 0 : 1;
        if (aHit !== bHit) return aHit - bHit;
        if (deg[a] !== deg[b]) return deg[a] - deg[b];
        const da = Math.abs(cellRow[a] - tR) + Math.abs(cellCol[a] - tC);
        const db = Math.abs(cellRow[b] - tR) + Math.abs(cellCol[b] - tC);
        return da - db;
      });
    }

    for (let i = 0; i < candidates.length; i += 1) {
      const u = candidates[i];
      visited[u] = 1;
      stackPath[visitedCount] = u;
      const uBegin = neighborOffset[u];
      const uEnd = neighborOffset[u + 1];
      for (let p = uBegin; p < uEnd; p += 1) {
        const w = neighborList[p];
        if (visited[w] === 0) deg[w] -= 1;
      }

      dfs(u, visitedCount + 1, cpAt[u] === nextCp ? nextCp + 1 : nextCp);

      for (let p = uBegin; p < uEnd; p += 1) {
        const w = neighborList[p];
        if (visited[w] === 0) deg[w] += 1;
      }
      visited[u] = 0;
      if (solutions >= maxCount || !exhausted) return;
    }
  }

  dfs(startIdx, 1, 2);

  return { count: solutions, paths: collected, exhausted };
}

/**
 * Counts valid orthogonal Hamiltonian paths through `1..K` up to `maxCount`.
 * Returns `1` if and only if the circuit puzzle has a unique solution.
 */
export function countHamiltonianPaths(
  spec: CircuitPuzzleSpec,
  maxCount = 2,
): number {
  return searchHamiltonianPaths(spec, maxCount, false).count;
}

/**
 * Finds up to `maxCount` valid Hamiltonian paths for a circuit specification.
 */
export function findHamiltonianPaths(
  spec: CircuitPuzzleSpec,
  maxCount = 2,
): CircuitCoord[][] {
  return searchHamiltonianPaths(spec, maxCount, true).paths;
}
