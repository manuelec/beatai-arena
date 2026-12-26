import type { AttemptOutcome } from "../types.ts";

export type CircuitLevel = "base" | "intermediate" | "advanced";

export type CircuitCoord = {
  readonly row: number;
  readonly col: number;
};

export type CircuitCheckpoint = {
  readonly order: number;
  readonly row: number;
  readonly col: number;
};

/**
 * Public board specification sent to clients.
 * Intentionally excludes any solution `path`.
 */
export type CircuitPuzzleSpec = {
  readonly width: number;
  readonly height: number;
  readonly walls: readonly CircuitCoord[];
  readonly checkpoints: readonly CircuitCheckpoint[];
};

/**
 * Complete circuit puzzle definition including the verified Hamiltonian path.
 * Used server-side for generation, testing, and deterministic feasibility gates.
 */
export type CircuitDefinition = CircuitPuzzleSpec & {
  readonly path: readonly CircuitCoord[];
};

export type GeneratedCircuitLevel = CircuitDefinition & {
  readonly seed: number;
  readonly level: CircuitLevel;
  readonly freeCells: number;
};

/**
 * Public round payload for `/gioca/circuito-continuo`.
 * Never includes `path` or `solution`.
 */
export type PublicCircuitRound = CircuitPuzzleSpec & {
  readonly seed: number;
  readonly level: CircuitLevel;
  readonly authorModel: string;
  readonly judgeModel: string;
  readonly insight: string;
};

export type CircuitValidationResult =
  | {
      readonly ok: true;
      readonly freeCells: number;
      readonly checkpointCount: number;
    }
  | {
      readonly ok: false;
      readonly code: string;
      readonly reason: string;
    };

export type CircuitStatus = "playing" | "success" | "fail" | "abandoned";

export type CircuitEndReason = "solved" | "time" | "abandon" | null;

export type CircuitNotice =
  "blocked-wall" | "not-adjacent" | "checkpoint-order" | "missed-cells" | null;

export type CircuitDirection = "up" | "down" | "left" | "right";

export type CircuitPlayState = {
  readonly width: number;
  readonly height: number;
  readonly walls: readonly CircuitCoord[];
  readonly checkpoints: readonly CircuitCheckpoint[];
  readonly freeCells: number;
  readonly path: readonly CircuitCoord[];
  /** Next checkpoint order (2..K) that must be visited, or K+1 once K is reached. */
  readonly nextCheckpointOrder: number;
  readonly limitMs: number;
  readonly startedAtMs: number | null;
  readonly endedAtMs: number | null;
  readonly status: CircuitStatus;
  readonly endReason: CircuitEndReason;
  readonly notice: CircuitNotice;
};

export type CircuitAttempt = {
  readonly duration_ms: number;
  readonly outcome: AttemptOutcome;
  readonly abandoned: boolean;
};
