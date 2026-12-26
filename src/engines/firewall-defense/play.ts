import { DEMO_LIMIT_MS, type PlayAttempt } from "../types.ts";
import { simulateDefense } from "./sim.ts";
import {
  TOWER_SPECS,
  type PlacedTower,
  type PublicFirewallLevel,
  type SimulateOptions,
  type SimulationResult,
  type TowerType,
} from "./types.ts";

export type FirewallStatus = "playing" | "success" | "fail" | "abandoned";

export type FirewallEndReason = "defended" | "breached" | "time" | null;

export type FirewallNotice =
  | "core-defended"
  | "core-breached"
  | "attempts-exhausted"
  | "budget-full"
  | "disallowed-module"
  | "invalid-slot"
  | null;

export type FirewallPlayState = {
  readonly level: PublicFirewallLevel;
  readonly placedTowers: readonly PlacedTower[];
  readonly simulationsUsed: number;
  readonly lastSimulation: SimulationResult | null;
  readonly status: FirewallStatus;
  readonly startedAtMs: number | null;
  readonly limitMs: number;
  readonly endedAtMs: number | null;
  readonly notice: FirewallNotice;
  readonly endReason: FirewallEndReason;
};

export function createFirewallPlay(
  level: PublicFirewallLevel,
  limitMs = DEMO_LIMIT_MS,
): FirewallPlayState {
  if (!Number.isFinite(limitMs) || limitMs <= 0) {
    throw new Error("limitMs must be positive.");
  }
  return {
    level,
    placedTowers: [],
    simulationsUsed: 0,
    lastSimulation: null,
    status: "playing",
    startedAtMs: null,
    limitMs,
    endedAtMs: null,
    notice: null,
    endReason: null,
  };
}

export function startClock(
  state: FirewallPlayState,
  nowMs: number,
): FirewallPlayState {
  if (state.startedAtMs !== null || state.status !== "playing") return state;
  return { ...state, startedAtMs: nowMs };
}

export function syncClock(
  state: FirewallPlayState,
  nowMs: number,
): FirewallPlayState {
  if (state.status !== "playing" || state.startedAtMs === null) return state;
  if (nowMs - state.startedAtMs < state.limitMs) return state;
  return {
    ...state,
    status: "fail",
    endReason: "time",
    endedAtMs: state.startedAtMs + state.limitMs,
    notice: null,
  };
}

export function remainingMs(state: FirewallPlayState, nowMs: number): number {
  if (state.startedAtMs === null) return state.limitMs;
  const end = state.endedAtMs ?? nowMs;
  return Math.max(0, state.limitMs - Math.max(0, end - state.startedAtMs));
}

export function elapsedMs(state: FirewallPlayState, nowMs: number): number {
  if (state.startedAtMs === null) return 0;
  const end = state.status === "playing" ? nowMs : (state.endedAtMs ?? nowMs);
  return Math.max(0, end - state.startedAtMs);
}

export function spentBudget(state: FirewallPlayState): number {
  return state.placedTowers.reduce(
    (sum, item) => sum + TOWER_SPECS[item.towerType].cost,
    0,
  );
}

export function remainingBudget(state: FirewallPlayState): number {
  return Math.max(0, state.level.budget - spentBudget(state));
}

export function remainingSimulations(state: FirewallPlayState): number | null {
  if (state.level.maxSimulations === null) return null;
  return Math.max(0, state.level.maxSimulations - state.simulationsUsed);
}

function live(state: FirewallPlayState, nowMs: number): FirewallPlayState {
  return syncClock(startClock(state, nowMs), nowMs);
}

export function placeTower(
  state: FirewallPlayState,
  slotId: string,
  towerType: TowerType,
  nowMs: number,
): FirewallPlayState {
  const timed = live(state, nowMs);
  if (timed.status !== "playing") return timed;

  const slotExists = timed.level.buildSlots.some((s) => s.id === slotId);
  if (!slotExists) {
    return timed.notice === "invalid-slot"
      ? timed
      : { ...timed, notice: "invalid-slot" };
  }

  if (!timed.level.allowedTowers.includes(towerType)) {
    return timed.notice === "disallowed-module"
      ? timed
      : { ...timed, notice: "disallowed-module" };
  }

  const existingIdx = timed.placedTowers.findIndex((t) => t.slotId === slotId);
  const newCost = TOWER_SPECS[towerType].cost;

  if (existingIdx >= 0) {
    const existing = timed.placedTowers[existingIdx];
    if (existing.towerType === towerType) {
      return timed.notice === null ? timed : { ...timed, notice: null };
    }
    const oldCost = TOWER_SPECS[existing.towerType].cost;
    const nextSpent = spentBudget(timed) - oldCost + newCost;
    if (nextSpent > timed.level.budget) {
      return { ...timed, notice: "budget-full" };
    }
    const nextTowers = timed.placedTowers.map((t, idx) =>
      idx === existingIdx ? { slotId, towerType } : t,
    );
    return {
      ...timed,
      placedTowers: nextTowers,
      notice: null,
    };
  }

  if (spentBudget(timed) + newCost > timed.level.budget) {
    return timed.notice === "budget-full"
      ? timed
      : { ...timed, notice: "budget-full" };
  }

  return {
    ...timed,
    placedTowers: [...timed.placedTowers, { slotId, towerType }],
    notice: null,
  };
}

export function removeTower(
  state: FirewallPlayState,
  slotId: string,
  nowMs: number,
): FirewallPlayState {
  const timed = live(state, nowMs);
  if (timed.status !== "playing") return timed;
  if (!timed.placedTowers.some((t) => t.slotId === slotId)) {
    return timed;
  }
  return {
    ...timed,
    placedTowers: timed.placedTowers.filter((t) => t.slotId !== slotId),
    notice: null,
  };
}

export function clearTowers(
  state: FirewallPlayState,
  nowMs: number,
): FirewallPlayState {
  const timed = live(state, nowMs);
  if (timed.status !== "playing" || timed.placedTowers.length === 0) {
    return timed;
  }
  return {
    ...timed,
    placedTowers: [],
    notice: null,
  };
}

export function runSimulationAttempt(
  state: FirewallPlayState,
  nowMs: number,
  options?: SimulateOptions,
): FirewallPlayState {
  const timed = live(state, nowMs);
  if (timed.status !== "playing") return timed;

  const result = simulateDefense(timed.level, timed.placedTowers, options);
  const nextUsed = timed.simulationsUsed + 1;

  if (result.coreSurvived && result.leakedCount === 0) {
    return {
      ...timed,
      simulationsUsed: nextUsed,
      lastSimulation: result,
      status: "success",
      endReason: "defended",
      endedAtMs: nowMs,
      notice: "core-defended",
    };
  }

  const maxSims = timed.level.maxSimulations;
  if (maxSims !== null && nextUsed >= maxSims) {
    return {
      ...timed,
      simulationsUsed: nextUsed,
      lastSimulation: result,
      status: "fail",
      endReason: "breached",
      endedAtMs: nowMs,
      notice: "attempts-exhausted",
    };
  }

  return {
    ...timed,
    simulationsUsed: nextUsed,
    lastSimulation: result,
    notice: "core-breached",
  };
}

export function abandon(
  state: FirewallPlayState,
  nowMs: number,
): FirewallPlayState {
  const timed = live(state, nowMs);
  if (timed.status !== "playing") return timed;
  return {
    ...timed,
    status: "abandoned",
    endReason: null,
    endedAtMs: nowMs,
    notice: null,
  };
}

export function playAttempt(state: FirewallPlayState): PlayAttempt | null {
  if (
    state.status === "playing" ||
    state.startedAtMs === null ||
    state.endedAtMs === null
  ) {
    return null;
  }

  const duration_ms = Math.max(0, state.endedAtMs - state.startedAtMs);
  if (state.status === "abandoned") {
    return { duration_ms, outcome: "abandoned", abandoned: true };
  }
  if (state.status === "success") {
    return { duration_ms, outcome: "success", abandoned: false };
  }
  return { duration_ms, outcome: "fail", abandoned: false };
}
