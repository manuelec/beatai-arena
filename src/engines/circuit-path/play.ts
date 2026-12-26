import { DEMO_LIMIT_MS } from "../types.ts";
import { areOrthogonallyAdjacent, validateCircuitSpec } from "./solver.ts";
import type {
  CircuitAttempt,
  CircuitCheckpoint,
  CircuitCoord,
  CircuitDirection,
  CircuitPlayState,
  CircuitPuzzleSpec,
} from "./types.ts";

const DIRECTION_DELTA: Record<CircuitDirection, readonly [number, number]> = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
};

function findCheckpointAt(
  checkpoints: readonly CircuitCheckpoint[],
  row: number,
  col: number,
): CircuitCheckpoint | undefined {
  return checkpoints.find((cp) => cp.row === row && cp.col === col);
}

function isWallAt(
  walls: readonly CircuitCoord[],
  row: number,
  col: number,
): boolean {
  return walls.some((w) => w.row === row && w.col === col);
}

function computeNextCheckpointOrder(
  checkpoints: readonly CircuitCheckpoint[],
  path: readonly CircuitCoord[],
): number {
  let highestReached = 1;
  for (const step of path) {
    const cp = findCheckpointAt(checkpoints, step.row, step.col);
    if (cp && cp.order === highestReached) {
      highestReached += 1;
    }
  }
  return highestReached;
}

/**
 * Initializes an immutable Circuito Continuo play session anchored at checkpoint 1.
 * The countdown stays paused until `startClock` or the player's first move.
 */
export function createCircuitPlay(
  spec: CircuitPuzzleSpec,
  limitMs = DEMO_LIMIT_MS,
): CircuitPlayState {
  const check = validateCircuitSpec(spec);
  if (!check.ok) {
    throw new Error(`Invalid circuit board: ${check.reason}`);
  }
  if (!Number.isFinite(limitMs) || limitMs <= 0) {
    throw new Error("limitMs must be positive.");
  }

  const walls = spec.walls.map((w) => ({ row: w.row, col: w.col }));
  const checkpoints = spec.checkpoints
    .map((cp) => ({ order: cp.order, row: cp.row, col: cp.col }))
    .sort((a, b) => a.order - b.order);

  const start = checkpoints[0];

  return {
    width: spec.width,
    height: spec.height,
    walls,
    checkpoints,
    freeCells: check.freeCells,
    path: [{ row: start.row, col: start.col }],
    nextCheckpointOrder: 2,
    limitMs,
    startedAtMs: null,
    endedAtMs: null,
    status: "playing",
    endReason: null,
    notice: null,
  };
}

export function startClock(
  state: CircuitPlayState,
  nowMs: number,
): CircuitPlayState {
  if (state.status !== "playing" || state.startedAtMs !== null) return state;
  return { ...state, startedAtMs: nowMs };
}

export function elapsedMs(state: CircuitPlayState, nowMs: number): number {
  if (state.startedAtMs === null) return 0;
  const end = state.endedAtMs ?? nowMs;
  return Math.max(0, Math.min(state.limitMs, end - state.startedAtMs));
}

export function remainingMs(state: CircuitPlayState, nowMs: number): number {
  return Math.max(0, state.limitMs - elapsedMs(state, nowMs));
}

export function syncClock(
  state: CircuitPlayState,
  nowMs: number,
): CircuitPlayState {
  if (state.status !== "playing" || state.startedAtMs === null) return state;
  if (nowMs - state.startedAtMs < state.limitMs) return state;
  return {
    ...state,
    endedAtMs: state.startedAtMs + state.limitMs,
    status: "fail",
    endReason: "time",
    notice: null,
  };
}

function live(state: CircuitPlayState, nowMs: number): CircuitPlayState {
  return syncClock(startClock(state, nowMs), nowMs);
}

/**
 * Steps the active circuit trace to `(row, col)`:
 * - Landing on an already-visited earlier cell trims the path back to that cell (natural backtracking).
 * - Landing on the current head keeps the path intact (resume-drag).
 * - Landing on an orthogonally adjacent free cell extends the path if checkpoint ordering is respected.
 * - Reaching the final checkpoint `K` with all free cells covered immediately wins (`status: "success"`, `endReason: "solved"`).
 */
export function stepToCell(
  state: CircuitPlayState,
  row: number,
  col: number,
  nowMs: number,
): CircuitPlayState {
  const timed = live(state, nowMs);
  if (timed.status !== "playing") return timed;

  if (
    !Number.isInteger(row) ||
    !Number.isInteger(col) ||
    row < 0 ||
    col < 0 ||
    row >= timed.height ||
    col >= timed.width
  ) {
    return timed;
  }

  if (isWallAt(timed.walls, row, col)) {
    return timed.notice === "blocked-wall"
      ? timed
      : { ...timed, notice: "blocked-wall" };
  }

  const existingIndex = timed.path.findIndex(
    (step) => step.row === row && step.col === col,
  );
  if (existingIndex >= 0) {
    if (existingIndex === timed.path.length - 1) {
      return timed.notice === null ? timed : { ...timed, notice: null };
    }
    const trimmed = timed.path.slice(0, existingIndex + 1);
    return {
      ...timed,
      path: trimmed,
      nextCheckpointOrder: computeNextCheckpointOrder(
        timed.checkpoints,
        trimmed,
      ),
      notice: null,
    };
  }

  const finalOrder = timed.checkpoints.length;
  if (timed.nextCheckpointOrder > finalOrder) {
    return timed.notice === "missed-cells"
      ? timed
      : { ...timed, notice: "missed-cells" };
  }

  const head = timed.path[timed.path.length - 1];
  const nextCell: CircuitCoord = { row, col };
  if (!areOrthogonallyAdjacent(head, nextCell)) {
    return timed.notice === "not-adjacent"
      ? timed
      : { ...timed, notice: "not-adjacent" };
  }

  const checkpoint = findCheckpointAt(timed.checkpoints, row, col);
  if (checkpoint && checkpoint.order !== timed.nextCheckpointOrder) {
    return timed.notice === "checkpoint-order"
      ? timed
      : { ...timed, notice: "checkpoint-order" };
  }

  const nextPath = [...timed.path, nextCell];
  const nextCheckpointOrder = checkpoint
    ? checkpoint.order + 1
    : timed.nextCheckpointOrder;

  if (
    nextPath.length === timed.freeCells &&
    nextCheckpointOrder === finalOrder + 1
  ) {
    return {
      ...timed,
      path: nextPath,
      nextCheckpointOrder,
      endedAtMs: nowMs,
      status: "success",
      endReason: "solved",
      notice: null,
    };
  }

  if (nextCheckpointOrder === finalOrder + 1) {
    return {
      ...timed,
      path: nextPath,
      nextCheckpointOrder,
      notice: "missed-cells",
    };
  }

  return {
    ...timed,
    path: nextPath,
    nextCheckpointOrder,
    notice: null,
  };
}

/**
 * Keyboard / directional stepping from the current path head.
 * Stepping onto the previous cell naturally backtracks one step.
 */
export function stepDirection(
  state: CircuitPlayState,
  direction: CircuitDirection,
  nowMs: number,
): CircuitPlayState {
  const timed = live(state, nowMs);
  if (timed.status !== "playing") return timed;
  const head = timed.path[timed.path.length - 1];
  const [dr, dc] = DIRECTION_DELTA[direction];
  return stepToCell(timed, head.row + dr, head.col + dc, nowMs);
}

/**
 * Removes the latest step from the path, keeping checkpoint 1 anchored.
 */
export function undoStep(
  state: CircuitPlayState,
  nowMs?: number,
): CircuitPlayState {
  const synced = nowMs !== undefined ? syncClock(state, nowMs) : state;
  if (synced.status !== "playing" || synced.path.length <= 1) return synced;
  const trimmed = synced.path.slice(0, -1);
  return {
    ...synced,
    path: trimmed,
    nextCheckpointOrder: computeNextCheckpointOrder(
      synced.checkpoints,
      trimmed,
    ),
    notice: null,
  };
}

/**
 * Resets the trace back to checkpoint 1 without resetting the round clock.
 */
export function resetPath(
  state: CircuitPlayState,
  nowMs?: number,
): CircuitPlayState {
  const synced = nowMs !== undefined ? syncClock(state, nowMs) : state;
  if (synced.status !== "playing") return synced;
  if (synced.path.length === 1 && synced.notice === null) return synced;
  const start = synced.path[0];
  return {
    ...synced,
    path: [start],
    nextCheckpointOrder: 2,
    notice: null,
  };
}

export function abandon(
  state: CircuitPlayState,
  nowMs: number,
): CircuitPlayState {
  const synced = syncClock(state, nowMs);
  if (synced.status !== "playing") return synced;
  const startedAtMs = synced.startedAtMs ?? nowMs;
  return {
    ...synced,
    startedAtMs,
    endedAtMs: nowMs,
    status: "abandoned",
    endReason: "abandon",
    notice: null,
  };
}

/**
 * Telemetry summary for finished rounds (`duration_ms`, `outcome`, `abandoned`).
 * Zero arbitrary points or scores.
 */
export function playAttempt(state: CircuitPlayState): CircuitAttempt | null {
  if (
    state.status === "playing" ||
    state.startedAtMs === null ||
    state.endedAtMs === null
  ) {
    return null;
  }
  return {
    duration_ms: elapsedMs(state, state.endedAtMs),
    outcome: state.status,
    abandoned: state.status === "abandoned",
  };
}
