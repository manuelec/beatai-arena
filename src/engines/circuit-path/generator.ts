import {
  ORTHO_DIRS,
  areOrthogonallyAdjacent,
  countHamiltonianPaths,
  findHamiltonianPaths,
  searchHamiltonianPaths,
  validateCircuitDefinition,
} from "./solver.ts";
import type {
  CircuitCheckpoint,
  CircuitCoord,
  CircuitLevel,
  CircuitPuzzleSpec,
  GeneratedCircuitLevel,
} from "./types.ts";

// ---------------------------------------------------------------------------
// Deterministic Generator (`generateCircuitLevel`)
// ---------------------------------------------------------------------------

function createPrng(seed: number): () => number {
  let state = (Math.imul(seed | 0, 0x9e3779b1) ^ 0x85ebca6b) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInt(
  rng: () => number,
  min: number,
  maxInclusive: number,
): number {
  return min + Math.floor(rng() * (maxInclusive - min + 1));
}

function shuffleInPlace<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

function isAsymmetricWalls(
  width: number,
  height: number,
  walls: readonly CircuitCoord[],
): boolean {
  if (walls.length < 3) return true;
  const wallSet = new Set(walls.map((w) => `${w.row},${w.col}`));
  const rows = new Set(walls.map((w) => w.row));
  const cols = new Set(walls.map((w) => w.col));
  if (rows.size < 2 || cols.size < 2) return false;

  const hSym = walls.every((w) => wallSet.has(`${w.row},${width - 1 - w.col}`));
  const vSym = walls.every((w) =>
    wallSet.has(`${height - 1 - w.row},${w.col}`),
  );
  const rSym = walls.every((w) =>
    wallSet.has(`${height - 1 - w.row},${width - 1 - w.col}`),
  );
  return !hSym && !vSym && !rSym;
}

function pickWallLayout(
  width: number,
  height: number,
  wallCount: number,
  requireAsymmetric: boolean,
  rng: () => number,
): CircuitCoord[] | null {
  const totalCells = width * height;
  const freeCells = totalCells - wallCount;

  const candidates: CircuitCoord[] = [];
  for (let r = 0; r < height; r += 1) {
    for (let c = 0; c < width; c += 1) {
      candidates.push({ row: r, col: c });
    }
  }

  for (let attempt = 0; attempt < 60; attempt += 1) {
    shuffleInPlace(candidates, rng);
    const walls = candidates
      .slice(0, wallCount)
      .sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col));

    if (requireAsymmetric && !isAsymmetricWalls(width, height, walls)) {
      continue;
    }

    const wallMask = new Uint8Array(totalCells);
    for (const w of walls) wallMask[w.row * width + w.col] = 1;

    // Quick parity feasibility: |color0 - color1| must be <= 1 for any Hamiltonian path to exist
    let color0 = 0;
    let color1 = 0;
    let firstFree = -1;
    let isolatedDegree0 = false;
    let degree1Count = 0;

    for (let r = 0; r < height; r += 1) {
      for (let c = 0; c < width; c += 1) {
        const idx = r * width + c;
        if (wallMask[idx] === 1) continue;
        if (firstFree === -1) firstFree = idx;
        if (((r + c) & 1) === 0) color0 += 1;
        else color1 += 1;

        let d = 0;
        for (const [dr, dc] of ORTHO_DIRS) {
          const nr = r + dr;
          const nc = c + dc;
          if (
            nr >= 0 &&
            nr < height &&
            nc >= 0 &&
            nc < width &&
            wallMask[nr * width + nc] === 0
          ) {
            d += 1;
          }
        }
        if (d === 0) isolatedDegree0 = true;
        if (d === 1) degree1Count += 1;
      }
    }

    // At most 2 degree-1 cells can exist in a graph with a Hamiltonian path (start & end)
    if (isolatedDegree0 || degree1Count > 2) continue;
    if (Math.abs(color0 - color1) > 1) continue;

    // Check connectivity via BFS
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

    if (tail === freeCells) return walls;
  }

  return null;
}

/**
 * Generates a random winding Hamiltonian path over all non-wall cells using
 * Warnsdorff-guided randomized DFS with turn preference.
 */
function buildRandomHamiltonianPath(
  width: number,
  height: number,
  walls: readonly CircuitCoord[],
  rng: () => number,
): CircuitCoord[] | null {
  const totalCells = width * height;
  const freeCells = totalCells - walls.length;
  const wallMask = new Uint8Array(totalCells);
  for (const w of walls) wallMask[w.row * width + w.col] = 1;

  const neighbors: number[][] = Array.from({ length: totalCells }, () => []);
  const deg = new Int32Array(totalCells);
  let color0 = 0;
  let color1 = 0;
  const degree1Cells: number[] = [];

  for (let r = 0; r < height; r += 1) {
    for (let c = 0; c < width; c += 1) {
      const idx = r * width + c;
      if (wallMask[idx] === 1) continue;
      if (((r + c) & 1) === 0) color0 += 1;
      else color1 += 1;
      for (const [dr, dc] of ORTHO_DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= height || nc < 0 || nc >= width) continue;
        const nIdx = nr * width + nc;
        if (wallMask[nIdx] === 0) {
          neighbors[idx].push(nIdx);
        }
      }
      deg[idx] = neighbors[idx].length;
      if (deg[idx] === 1) degree1Cells.push(idx);
    }
  }

  // Build eligible (start, end) endpoint pairs respecting bipartite parity & degree-1 pockets
  const endpointPairs: [number, number][] = [];
  const isOddBoard = (freeCells & 1) === 1;
  const majColor = color0 > color1 ? 0 : 1;

  if (isOddBoard && Math.abs(color0 - color1) !== 1) {
    return null;
  }
  if (!isOddBoard && color0 !== color1) {
    return null;
  }
  if (degree1Cells.length > 2) {
    return null;
  }

  const cellColor = (idx: number): number =>
    (Math.floor(idx / width) + (idx % width)) & 1;

  const validPairColors = (s: number, e: number): boolean => {
    if (s === e) return false;
    const sc = cellColor(s);
    const ec = cellColor(e);
    if (isOddBoard) {
      return sc === majColor && ec === majColor;
    }
    return sc !== ec;
  };

  const allFreeCells: number[] = [];
  for (let idx = 0; idx < totalCells; idx += 1) {
    if (wallMask[idx] === 0) allFreeCells.push(idx);
  }

  if (degree1Cells.length === 2) {
    const [a, b] = degree1Cells;
    if (validPairColors(a, b)) {
      endpointPairs.push([a, b], [b, a]);
    }
  } else if (degree1Cells.length === 1) {
    const forcedStart = degree1Cells[0];
    for (const other of allFreeCells) {
      if (validPairColors(forcedStart, other)) {
        endpointPairs.push([forcedStart, other]);
      }
    }
  } else {
    const shuffledStarts = shuffleInPlace(allFreeCells.slice(), rng);
    const shuffledEnds = shuffleInPlace(allFreeCells.slice(), rng);
    for (const s of shuffledStarts) {
      if (isOddBoard && cellColor(s) !== majColor) continue;
      let addedForStart = 0;
      for (const e of shuffledEnds) {
        if (!validPairColors(s, e)) continue;
        endpointPairs.push([s, e]);
        addedForStart += 1;
        if (addedForStart >= 3) break;
      }
      if (endpointPairs.length >= 18) break;
    }
  }

  if (endpointPairs.length === 0) return null;
  shuffleInPlace(endpointPairs, rng);

  const visited = new Uint8Array(totalCells);
  const pathIndices = new Int32Array(freeCells);

  for (let pTry = 0; pTry < Math.min(endpointPairs.length, 8); pTry += 1) {
    const [start, end] = endpointPairs[pTry];
    const endR = Math.floor(end / width);
    const endC = end % width;

    visited.fill(0);
    for (let i = 0; i < totalCells; i += 1) deg[i] = neighbors[i].length;

    visited[start] = 1;
    pathIndices[0] = start;
    for (const u of neighbors[start]) deg[u] -= 1;

    if (freeCells > 2 && deg[end] < 1) continue;

    let nodes = 0;
    const nodeLimit = 900;
    let found = false;

    const dfs = (curr: number, depth: number, prevDir: number): void => {
      if (found) return;
      nodes += 1;
      if (nodes > nodeLimit) return;

      const remaining = freeCells - depth;
      if (remaining === 1) {
        for (const u of neighbors[curr]) {
          if (u === end && visited[end] === 0) {
            pathIndices[depth] = end;
            found = true;
            return;
          }
        }
        return;
      }

      const currR = Math.floor(curr / width);
      const currC = curr % width;
      if (Math.abs(currR - endR) + Math.abs(currC - endC) > remaining) {
        return;
      }

      const options: { next: number; score: number; dir: number }[] = [];
      let forced = -1;
      let deadEnd = false;

      for (const u of neighbors[curr]) {
        if (visited[u] === 1) continue;
        if (u === end) {
          // Cannot step into `end` until the final cell; it must retain >= 1 unvisited neighbor
          if (deg[end] === 0) {
            deadEnd = true;
            break;
          }
          continue;
        }
        const d = deg[u];
        if (d === 0) {
          deadEnd = true;
          break;
        }
        if (d === 1) {
          if (forced === -1) forced = u;
          else {
            deadEnd = true;
            break;
          }
        }
        const uR = Math.floor(u / width);
        const uC = u % width;
        const dir = uR < currR ? 0 : uR > currR ? 1 : uC < currC ? 2 : 3;
        // Warnsdorff primary score + gentle turn bonus + deterministic noise
        const turnBonus = prevDir !== -1 && dir !== prevDir ? -0.45 : 0;
        const score = d + turnBonus + rng() * 0.65;
        options.push({ next: u, score, dir });
      }

      if (deadEnd || options.length === 0) return;

      if (forced !== -1) {
        const chosen = options.find((o) => o.next === forced);
        if (!chosen) return;
        visited[chosen.next] = 1;
        pathIndices[depth] = chosen.next;
        for (const w of neighbors[chosen.next]) {
          if (visited[w] === 0) deg[w] -= 1;
        }
        dfs(chosen.next, depth + 1, chosen.dir);
        for (const w of neighbors[chosen.next]) {
          if (visited[w] === 0) deg[w] += 1;
        }
        visited[chosen.next] = 0;
        return;
      }

      options.sort((a, b) => a.score - b.score);

      for (const opt of options) {
        visited[opt.next] = 1;
        pathIndices[depth] = opt.next;
        for (const w of neighbors[opt.next]) {
          if (visited[w] === 0) deg[w] -= 1;
        }
        dfs(opt.next, depth + 1, opt.dir);
        for (const w of neighbors[opt.next]) {
          if (visited[w] === 0) deg[w] += 1;
        }
        visited[opt.next] = 0;
        if (found || nodes > nodeLimit) return;
      }
    };

    dfs(start, 1, -1);

    if (found) {
      const coords: CircuitCoord[] = new Array(freeCells);
      for (let i = 0; i < freeCells; i += 1) {
        const idx = pathIndices[i];
        coords[i] = { row: Math.floor(idx / width), col: idx % width };
      }
      return coords;
    }
  }

  return null;
}

function checkpointsFromIndices(
  path: readonly CircuitCoord[],
  indices: readonly number[],
): CircuitCheckpoint[] {
  const sorted = [...indices].sort((a, b) => a - b);
  return sorted.map((pathIndex, idx) => ({
    order: idx + 1,
    row: path[pathIndex].row,
    col: path[pathIndex].col,
  }));
}

function isTurnIndex(path: readonly CircuitCoord[], idx: number): boolean {
  if (idx <= 0 || idx >= path.length - 1) return false;
  const dr1 = path[idx].row - path[idx - 1].row;
  const dc1 = path[idx].col - path[idx - 1].col;
  const dr2 = path[idx + 1].row - path[idx].row;
  const dc2 = path[idx + 1].col - path[idx].col;
  return dr1 !== dr2 || dc1 !== dc2;
}

/**
 * Picks a new path index from `path` to add as a checkpoint that maximally breaks
 * an alternative valid solution `altPath`.
 */
function pickDivergenceCheckpointIndex(
  path: readonly CircuitCoord[],
  altPath: readonly CircuitCoord[],
  existingIndices: readonly number[],
  width: number,
): number | null {
  const existingSet = new Set(existingIndices);
  const sortedCp = [...existingIndices].sort((a, b) => a - b);

  // Map flat cell -> index in altPath
  const posInAlt = new Map<number, number>();
  for (let i = 0; i < altPath.length; i += 1) {
    posInAlt.set(altPath[i].row * width + altPath[i].col, i);
  }

  let bestIdx = -1;
  let bestScore = -1;

  for (let seg = 0; seg < sortedCp.length - 1; seg += 1) {
    const lo = sortedCp[seg];
    const hi = sortedCp[seg + 1];
    const loCell = path[lo].row * width + path[lo].col;
    const hiCell = path[hi].row * width + path[hi].col;
    const altLo = posInAlt.get(loCell) ?? -1;
    const altHi = posInAlt.get(hiCell) ?? -1;

    for (let i = lo + 1; i < hi; i += 1) {
      if (existingSet.has(i)) continue;
      const cell = path[i].row * width + path[i].col;
      const altPos = posInAlt.get(cell) ?? -1;
      const outsideInterval = altPos < altLo || altPos > altHi;
      if (!outsideInterval && altPos === i) continue;

      const minGap = Math.min(i - lo, hi - i);
      const turn = isTurnIndex(path, i) ? 1 : 0;

      // Count how many cells in this segment swap order with `i` in `altPath`
      let inversions = 0;
      if (!outsideInterval) {
        for (let j = lo + 1; j < hi; j += 1) {
          if (j === i) continue;
          const otherPos =
            posInAlt.get(path[j].row * width + path[j].col) ?? -1;
          if ((j < i && otherPos > altPos) || (j > i && otherPos < altPos)) {
            inversions += 1;
          }
        }
      }

      // Strongly prioritize cells visited outside (altLo, altHi): kills altPath in 1 move!
      // Otherwise pick the cell with highest inversion count so the next split kills it immediately.
      const score =
        (outsideInterval ? 10_000 : 0) +
        inversions * 50 +
        Math.abs(altPos - i) * 10 +
        minGap * 3 +
        turn * 4;

      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
  }

  return bestIdx === -1 ? null : bestIdx;
}

/**
 * Tops up checkpoint indices cleanly to reach `minCheckpoints` when uniqueness
 * was achieved with fewer checkpoints, placing extra nodes on non-adjacent turns.
 */
function topUpCheckpointIndices(
  path: readonly CircuitCoord[],
  indices: number[],
  minCheckpoints: number,
): boolean {
  const used = new Set(indices);
  while (indices.length < minCheckpoints) {
    const sorted = [...indices].sort((a, b) => a - b);
    let bestCandidate = -1;
    let bestScore = -1;

    for (let seg = 0; seg < sorted.length - 1; seg += 1) {
      const lo = sorted[seg];
      const hi = sorted[seg + 1];
      if (hi - lo <= 2) continue;

      const mid = (lo + hi) / 2;
      for (let i = lo + 2; i <= hi - 2; i += 1) {
        if (used.has(i)) continue;
        const turnBonus = isTurnIndex(path, i) ? 12 : 0;
        const spanScore = (hi - lo) * 3 - Math.abs(i - mid);
        const score = spanScore + turnBonus;
        if (score > bestScore) {
          bestScore = score;
          bestCandidate = i;
        }
      }
    }

    if (bestCandidate === -1) {
      // Fallback: allow gap of 1 if needed
      for (let i = 1; i < path.length - 1; i += 1) {
        if (!used.has(i)) {
          bestCandidate = i;
          break;
        }
      }
    }

    if (bestCandidate === -1) return false;
    indices.push(bestCandidate);
    used.add(bestCandidate);
  }
  return true;
}

const LEVEL_CONFIG: Record<
  CircuitLevel,
  {
    width: number;
    height: number;
    minWalls: number;
    maxWalls: number;
    minCheckpoints: number;
    maxCheckpoints: number;
    requireAsymmetricWalls: boolean;
    initialCpCount: number;
    refineCap: number;
  }
> = {
  base: {
    width: 5,
    height: 5,
    minWalls: 1,
    maxWalls: 2,
    minCheckpoints: 5,
    maxCheckpoints: 6,
    requireAsymmetricWalls: false,
    initialCpCount: 4,
    refineCap: 9,
  },
  intermediate: {
    width: 6,
    height: 6,
    minWalls: 3,
    maxWalls: 4,
    minCheckpoints: 7,
    maxCheckpoints: 8,
    requireAsymmetricWalls: true,
    initialCpCount: 5,
    refineCap: 12,
  },
  advanced: {
    width: 7,
    height: 7,
    minWalls: 4,
    maxWalls: 6,
    minCheckpoints: 8,
    maxCheckpoints: 10,
    requireAsymmetricWalls: true,
    initialCpCount: 6,
    refineCap: 14,
  },
};

/**
 * Deterministically generates a uniquely-solvable Circuito Continuo puzzle for `(seed, level)`:
 * - `base`: 5x5 grid, 1–2 walls, 5–6 checkpoints (`1..K`)
 * - `intermediate`: 6x6 grid, 3–4 asymmetric walls, 7–8 checkpoints (`1..K`)
 * - `advanced`: 7x7 grid, 4–6 asymmetric walls, 8–10 checkpoints (`1..K`)
 *
 * Every returned puzzle is verified by `validateCircuitDefinition` and exact
 * `countHamiltonianPaths(..., 2) === 1`.
 */
export function generateCircuitLevel(
  seed: number,
  level: CircuitLevel,
): GeneratedCircuitLevel {
  if (!Number.isInteger(seed)) {
    throw new Error("Circuit seed must be an integer.");
  }

  const cfg = LEVEL_CONFIG[level];
  const levelSalt =
    level === "base"
      ? 0x13579bdf
      : level === "intermediate"
        ? 0x2468ace1
        : 0x5bd1e995;
  const rng = createPrng((seed ^ levelSalt) | 0);

  for (let outerAttempt = 0; outerAttempt < 2500; outerAttempt += 1) {
    const wallCount =
      level === "base"
        ? rng() < 0.72
          ? cfg.maxWalls
          : cfg.minWalls
        : randomInt(rng, cfg.minWalls, cfg.maxWalls);
    const walls = pickWallLayout(
      cfg.width,
      cfg.height,
      wallCount,
      cfg.requireAsymmetricWalls,
      rng,
    );
    if (!walls) continue;

    const path = buildRandomHamiltonianPath(cfg.width, cfg.height, walls, rng);
    if (!path) continue;

    // Seed initial checkpoints: start, end, plus evenly-spaced strategic turn points
    const cpIndices: number[] = [0, path.length - 1];
    const interiorTargets = cfg.initialCpCount - 2;
    for (let k = 1; k <= interiorTargets; k += 1) {
      const ideal = Math.round((k * (path.length - 1)) / (interiorTargets + 1));
      let chosen = ideal;
      // Nudge by +-1 toward a turn cell for higher information density
      for (const offset of [0, -1, 1]) {
        const probe = ideal + offset;
        if (
          probe > 1 &&
          probe < path.length - 2 &&
          !cpIndices.includes(probe) &&
          isTurnIndex(path, probe)
        ) {
          chosen = probe;
          break;
        }
      }
      if (
        !cpIndices.includes(chosen) &&
        chosen > 0 &&
        chosen < path.length - 1
      ) {
        cpIndices.push(chosen);
      }
    }

    // Phase 1: Counterexample-guided checkpoint refinement up to `refineCap`
    let uniqueFound = false;
    while (cpIndices.length <= cfg.refineCap) {
      const checkpoints = checkpointsFromIndices(path, cpIndices);
      const spec: CircuitPuzzleSpec = {
        width: cfg.width,
        height: cfg.height,
        walls,
        checkpoints,
      };

      const search = searchHamiltonianPaths(spec, 2, true, 30_000);
      if (!search.exhausted) {
        if (cpIndices.length >= cfg.refineCap) break;
        const added = topUpCheckpointIndices(
          path,
          cpIndices,
          cpIndices.length + 1,
        );
        if (!added) break;
        continue;
      }

      if (search.count === 1) {
        uniqueFound = true;
        break;
      }

      if (search.count === 0 || cpIndices.length >= cfg.refineCap) break;

      // Pick the alternative solution that differs from `path`
      const alt =
        search.paths.find((candidate) =>
          candidate.some(
            (cell, i) => cell.row !== path[i].row || cell.col !== path[i].col,
          ),
        ) ?? search.paths[0];

      const nextIdx = pickDivergenceCheckpointIndex(
        path,
        alt,
        cpIndices,
        cfg.width,
      );
      if (nextIdx === null) break;
      cpIndices.push(nextIdx);
    }

    if (!uniqueFound) continue;

    // Phase 2: Prune redundant interior checkpoints down into [minCheckpoints, maxCheckpoints]
    if (cpIndices.length > cfg.minCheckpoints) {
      const interiorOrder = shuffleInPlace(
        cpIndices.filter((idx) => idx !== 0 && idx !== path.length - 1),
        rng,
      );
      for (const candidateRemove of interiorOrder) {
        if (cpIndices.length <= cfg.minCheckpoints) break;
        const reduced = cpIndices.filter((idx) => idx !== candidateRemove);
        const testSpec: CircuitPuzzleSpec = {
          width: cfg.width,
          height: cfg.height,
          walls,
          checkpoints: checkpointsFromIndices(path, reduced),
        };
        const check = searchHamiltonianPaths(testSpec, 2, false, 20_000);
        if (check.exhausted && check.count === 1) {
          cpIndices.splice(cpIndices.indexOf(candidateRemove), 1);
        }
      }
    }

    if (cpIndices.length < cfg.minCheckpoints) {
      if (!topUpCheckpointIndices(path, cpIndices, cfg.minCheckpoints)) {
        continue;
      }
    }

    if (
      cpIndices.length < cfg.minCheckpoints ||
      cpIndices.length > cfg.maxCheckpoints
    ) {
      continue;
    }

    const checkpoints = checkpointsFromIndices(path, cpIndices);
    const candidate: GeneratedCircuitLevel = {
      seed,
      level,
      width: cfg.width,
      height: cfg.height,
      walls,
      checkpoints,
      path,
      freeCells: path.length,
    };

    // Final unbounded exact verification (zero approximation)
    const validity = validateCircuitDefinition(candidate);
    if (!validity.ok) continue;
    if (countHamiltonianPaths(candidate, 2) !== 1) continue;

    return candidate;
  }

  throw new Error(
    `Failed to generate a unique circuit level for seed=${seed}, level=${level}`,
  );
}
