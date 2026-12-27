import {
  createCircuitPlay,
  resetPath,
  stepDirection,
  stepToCell,
  undoStep,
} from "../engines/circuit-path/play.ts";
import type { CircuitDirection } from "../engines/circuit-path/types.ts";
import {
  clearTowers,
  createFirewallPlay,
  placeTower,
  remainingBudget,
  remainingSimulations,
  removeTower,
  runSimulationAttempt,
  spentBudget,
} from "../engines/firewall-defense/play.ts";
import { getFirewallLevelDefinition } from "../engines/firewall-defense/levels.ts";
import {
  TOWER_SPECS,
  type PlacedTower,
  type TowerType,
} from "../engines/firewall-defense/types.ts";
import { gameLimitMs } from "../engines/levels.ts";
import { parseSudokuGrid } from "../engines/sudoku/grid.ts";
import {
  createPlay as createSudokuPlay,
  duplicateMask,
  enterDigit,
} from "../engines/sudoku/play.ts";
import { validateFormalPuzzle } from "../engines/sudoku/validate.ts";
import { getWordGridDictionary } from "../engines/word-grid/generator.ts";
import { createWordGridPlay, submitWord } from "../engines/word-grid/play.ts";
import { signSessionToken } from "../sparring/session-token.ts";
import {
  JSONRPC_INVALID_PARAMS,
  McpProtocolError,
  type SanitizedCircuitPathRound,
  type SanitizedSudokuRound,
  type SanitizedWordGridRound,
  type WeeklySessionPayload,
} from "./protocol-types.ts";

const VALID_DIRECTIONS = new Set<string>(["up", "down", "left", "right"]);
const DIRECTION_DELTA: Readonly<
  Record<CircuitDirection, readonly [number, number]>
> = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
};
const VALID_TOWERS = new Set<string>(["laser", "slow", "emp"]);
const MAX_UNLIMITED_FIREWALL_SIMS = 1_024;

export type LocalWeeklyActionDeps = {
  readonly secret?: string;
  readonly loadWordGrid: (
    level: WeeklySessionPayload["lv"],
    locale: WeeklySessionPayload["loc"],
  ) => SanitizedWordGridRound;
  readonly loadSudoku: (
    level: WeeklySessionPayload["lv"],
  ) => SanitizedSudokuRound;
  readonly loadCircuitPath: (
    level: WeeklySessionPayload["lv"],
  ) => SanitizedCircuitPathRound;
};

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function serializeSudokuGrid(
  grid: readonly (readonly number[])[],
): string {
  return grid.map((row) => row.join("")).join("");
}

function parseSudokuString(raw: string): number[][] {
  const rows: number[][] = [];
  for (let r = 0; r < 9; r += 1) {
    const row: number[] = [];
    for (let c = 0; c < 9; c += 1) {
      row.push(Number(raw[r * 9 + c]));
    }
    rows.push(row);
  }
  return rows;
}

export async function handleLocalWeeklyAction(
  session: WeeklySessionPayload,
  action: string,
  payload: Record<string, unknown>,
  webUrl: string,
  nowMs: number,
  deps: LocalWeeklyActionDeps,
): Promise<{
  readonly structuredContent: Record<string, unknown>;
  readonly text: string;
}> {
  if (session.g === "word-grid") {
    if (action !== "submit_word" && action !== "submit") {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        "Invalid action for word-grid.",
      );
    }
    if (typeof payload.word !== "string" || payload.word.trim().length === 0) {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        "payload.word must be a non-empty string.",
      );
    }
    const round = deps.loadWordGrid(session.lv, session.loc);
    const dictionary = getWordGridDictionary(session.loc);
    const baseState = createWordGridPlay(
      round.grid,
      round.targetCount,
      gameLimitMs("word-grid", session.lv),
      round.minWordLength,
    );
    const rebuiltState = {
      ...baseState,
      foundWords: [...(session.fw ?? [])],
      startedAtMs: nowMs - 1_000,
    };
    const next = submitWord(rebuiltState, payload.word, nowMs, dictionary);
    const accepted = next.foundWords.length > rebuiltState.foundWords.length;
    const nextStatus: "playing" | "won" | "lost" =
      next.status === "success" ? "won" : "playing";
    const nextToken = signSessionToken(
      {
        ...session,
        fw: next.foundWords,
        st: nextStatus,
        iat: nowMs,
      },
      { secret: deps.secret },
    );
    const feedback = accepted
      ? `Accepted '${next.lastWord ?? payload.word.toUpperCase()}' (${next.foundWords.length}/${next.targetCount}).`
      : `Rejected (${next.notice ?? "invalid"}).`;
    const shareCard =
      nextStatus === "won"
        ? `BeatAI · word-grid (${session.lv}, ${session.loc}) · ${next.foundWords.length}/${next.targetCount}\n${webUrl}`
        : undefined;
    return {
      structuredContent: {
        ok: accepted,
        status: nextStatus,
        feedback,
        state: {
          foundWords: next.foundWords,
          targetCount: next.targetCount,
          minWordLength: next.minWordLength,
          notice: next.notice,
        },
        sessionToken: nextToken,
        ...(shareCard ? { shareCard } : {}),
        webUrl,
      },
      text: shareCard ?? feedback,
    };
  }

  if (session.g === "sudoku") {
    const round = deps.loadSudoku(session.lv);
    const currentGrid = session.gd
      ? parseSudokuString(session.gd)
      : round.givens.map((row) => [...row]);

    const hasCellEntryInput =
      payload.grid === undefined &&
      (payload.row !== undefined ||
        payload.col !== undefined ||
        payload.digit !== undefined ||
        payload.value !== undefined);
    const effectiveAction =
      action === "submit"
        ? hasCellEntryInput
          ? "enter_digit"
          : "check_sudoku"
        : action;

    if (effectiveAction === "enter_digit") {
      const rawDigit = payload.digit ?? payload.value;
      if (
        typeof payload.row !== "number" ||
        !Number.isInteger(payload.row) ||
        payload.row < 0 ||
        payload.row > 8 ||
        typeof payload.col !== "number" ||
        !Number.isInteger(payload.col) ||
        payload.col < 0 ||
        payload.col > 8 ||
        typeof rawDigit !== "number" ||
        !Number.isInteger(rawDigit) ||
        rawDigit < 0 ||
        rawDigit > 9
      ) {
        throw new McpProtocolError(
          JSONRPC_INVALID_PARAMS,
          "enter_digit requires integer row (0..8), col (0..8), and digit (0..9).",
        );
      }
      if (round.givens[payload.row][payload.col] !== 0) {
        const nextToken = signSessionToken(
          {
            ...session,
            gd: serializeSudokuGrid(currentGrid),
            st: "playing",
            iat: nowMs,
          },
          { secret: deps.secret },
        );
        const duplicates = duplicateMask(currentGrid);
        const feedback = "Cannot modify a given cell.";
        return {
          structuredContent: {
            ok: false,
            status: "playing",
            feedback,
            state: {
              cells: currentGrid,
              duplicates,
              notice: "locked-given",
            },
            sessionToken: nextToken,
            webUrl,
          },
          text: feedback,
        };
      }
      const baseState = createSudokuPlay(
        round.givens,
        gameLimitMs("sudoku", session.lv),
      );
      const rebuilt = {
        ...baseState,
        cells: currentGrid,
        startedAtMs: nowMs - 1_000,
      };
      const next = enterDigit(
        rebuilt,
        payload.row,
        payload.col,
        rawDigit,
        nowMs,
      );
      const nextStatus: "playing" | "won" | "lost" =
        next.status === "success" ? "won" : "playing";
      const nextToken = signSessionToken(
        {
          ...session,
          gd: serializeSudokuGrid(next.cells),
          st: nextStatus,
          iat: nowMs,
        },
        { secret: deps.secret },
      );
      const duplicates = duplicateMask(next.cells);
      const feedback =
        nextStatus === "won" ? "Sudoku solved!" : "Digit updated.";
      return {
        structuredContent: {
          ok: true,
          status: nextStatus,
          feedback,
          state: { cells: next.cells, duplicates },
          sessionToken: nextToken,
          ...(nextStatus === "won"
            ? {
                shareCard: `BeatAI · sudoku (${session.lv}) · Solved\n${webUrl}`,
              }
            : {}),
          webUrl,
        },
        text: feedback,
      };
    }

    if (
      effectiveAction === "check_sudoku" ||
      effectiveAction === "submit_grid"
    ) {
      const hasCustomGrid = payload.grid !== undefined;
      const candidate = hasCustomGrid ? payload.grid : currentGrid;
      const parsedCandidate = hasCustomGrid
        ? parseSudokuGrid(payload.grid)
        : currentGrid;
      const validation = validateFormalPuzzle(
        { kind: "sudoku", givens: round.givens },
        candidate,
      );
      const solved = validation.track === "solver" && validation.ok;
      const nextGrid = parsedCandidate ?? currentGrid;
      const nextStatus: "playing" | "won" | "lost" = solved ? "won" : "playing";
      const nextToken = signSessionToken(
        {
          ...session,
          gd: solved
            ? serializeSudokuGrid(nextGrid)
            : (session.gd ?? serializeSudokuGrid(currentGrid)),
          st: nextStatus,
          iat: nowMs,
        },
        { secret: deps.secret },
      );
      const reason =
        validation.track === "solver" && !validation.ok
          ? validation.reason
          : null;
      const feedback = solved
        ? "Sudoku solved!"
        : `Sudoku not yet solved (${reason ?? "invalid"}).`;
      return {
        structuredContent: {
          ok: solved,
          status: nextStatus,
          feedback,
          state: { solved, reason, cells: nextGrid },
          sessionToken: nextToken,
          ...(solved
            ? {
                shareCard: `BeatAI · sudoku (${session.lv}) · Solved\n${webUrl}`,
              }
            : {}),
          webUrl,
        },
        text: feedback,
      };
    }

    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "Invalid action for sudoku.",
    );
  }

  if (session.g === "circuit-path") {
    const round = deps.loadCircuitPath(session.lv);
    let state = createCircuitPlay(
      {
        width: round.width,
        height: round.height,
        walls: round.walls,
        checkpoints: round.checkpoints,
      },
      gameLimitMs("circuit-path", session.lv),
    );
    const savedPath = session.pt ?? [];
    for (let i = 1; i < savedPath.length; i += 1) {
      state = stepToCell(state, savedPath[i][0], savedPath[i][1], nowMs - 500);
    }

    const effectiveAction =
      action === "submit"
        ? payload.path === undefined &&
          (payload.row !== undefined || payload.col !== undefined)
          ? "step_cell"
          : payload.path === undefined && payload.direction !== undefined
            ? "step_direction"
            : "submit_path"
        : action;

    if (effectiveAction === "step_cell") {
      if (
        typeof payload.row !== "number" ||
        !Number.isInteger(payload.row) ||
        typeof payload.col !== "number" ||
        !Number.isInteger(payload.col)
      ) {
        throw new McpProtocolError(
          JSONRPC_INVALID_PARAMS,
          "step_cell requires integer row and col.",
        );
      }
      if (
        payload.row < 0 ||
        payload.row >= round.height ||
        payload.col < 0 ||
        payload.col >= round.width
      ) {
        throw new McpProtocolError(
          JSONRPC_INVALID_PARAMS,
          "Cell coordinates out of bounds.",
        );
      }
      state = stepToCell(state, payload.row, payload.col, nowMs);
    } else if (effectiveAction === "step_direction") {
      if (
        typeof payload.direction !== "string" ||
        !VALID_DIRECTIONS.has(payload.direction)
      ) {
        throw new McpProtocolError(
          JSONRPC_INVALID_PARAMS,
          "step_direction requires direction 'up' | 'down' | 'left' | 'right'.",
        );
      }
      const head = state.path[state.path.length - 1];
      const [dRow, dCol] =
        DIRECTION_DELTA[payload.direction as CircuitDirection];
      const nextRow = head.row + dRow;
      const nextCol = head.col + dCol;
      if (
        nextRow < 0 ||
        nextRow >= round.height ||
        nextCol < 0 ||
        nextCol >= round.width
      ) {
        const nextToken = signSessionToken(
          {
            ...session,
            pt: state.path.map((c) => [c.row, c.col] as const),
            st: "playing",
            iat: nowMs,
          },
          { secret: deps.secret },
        );
        return {
          structuredContent: {
            ok: false,
            status: "playing",
            feedback: "Move is out of bounds.",
            state: {
              path: state.path,
              freeCells: state.freeCells,
              nextCheckpointOrder: state.nextCheckpointOrder,
              notice: "out-of-bounds",
            },
            sessionToken: nextToken,
            webUrl,
          },
          text: "Move is out of bounds.",
        };
      }
      state = stepDirection(
        state,
        payload.direction as CircuitDirection,
        nowMs,
      );
    } else if (effectiveAction === "undo") {
      state = undoStep(state, nowMs);
    } else if (effectiveAction === "reset") {
      state = resetPath(state, nowMs);
    } else if (
      effectiveAction === "check_circuit" ||
      effectiveAction === "submit_path"
    ) {
      if (Array.isArray(payload.path)) {
        state = resetPath(state, nowMs);
        for (let i = 0; i < payload.path.length; i += 1) {
          const item = payload.path[i];
          if (
            !isPlainRecord(item) ||
            typeof item.row !== "number" ||
            !Number.isInteger(item.row) ||
            typeof item.col !== "number" ||
            !Number.isInteger(item.col)
          ) {
            throw new McpProtocolError(
              JSONRPC_INVALID_PARAMS,
              "payload.path entries must be { row: integer, col: integer }.",
            );
          }
          if (
            item.row < 0 ||
            item.row >= round.height ||
            item.col < 0 ||
            item.col >= round.width
          ) {
            throw new McpProtocolError(
              JSONRPC_INVALID_PARAMS,
              "payload.path contains out-of-bounds coordinates.",
            );
          }
          if (
            i === 0 &&
            state.path.length === 1 &&
            state.path[0].row === item.row &&
            state.path[0].col === item.col
          ) {
            continue;
          }
          state = stepToCell(state, item.row, item.col, nowMs);
        }
      }
    } else {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        "Invalid action for circuit-path.",
      );
    }

    const nextStatus: "playing" | "won" | "lost" =
      state.status === "success" ? "won" : "playing";
    const nextToken = signSessionToken(
      {
        ...session,
        pt: state.path.map((c) => [c.row, c.col] as const),
        st: nextStatus,
        iat: nowMs,
      },
      { secret: deps.secret },
    );
    const feedback =
      nextStatus === "won"
        ? `Circuit complete! All ${state.freeCells} cells energized.`
        : state.notice
          ? `Circuit notice: ${state.notice} (${state.path.length}/${state.freeCells}).`
          : `Path length: ${state.path.length}/${state.freeCells}.`;
    return {
      structuredContent: {
        ok: state.notice === null,
        status: nextStatus,
        feedback,
        state: {
          path: state.path,
          freeCells: state.freeCells,
          nextCheckpointOrder: state.nextCheckpointOrder,
          notice: state.notice,
        },
        sessionToken: nextToken,
        ...(nextStatus === "won"
          ? {
              shareCard: `BeatAI · circuit-path (${session.lv}) · ${state.freeCells}/${state.freeCells}\n${webUrl}`,
            }
          : {}),
        webUrl,
      },
      text: feedback,
    };
  }

  if (session.g === "firewall-defense") {
    const levelDef = getFirewallLevelDefinition(session.lv);
    let fwState = createFirewallPlay(
      levelDef,
      gameLimitMs("firewall-defense", session.lv),
    );
    fwState = {
      ...fwState,
      placedTowers: [...(session.tw ?? [])],
      simulationsUsed: session.su ?? 0,
      startedAtMs: nowMs - 1_000,
    };

    const effectiveFirewallAction =
      action === "submit"
        ? payload.placements === undefined &&
          payload.towers === undefined &&
          (payload.slotId !== undefined || payload.towerType !== undefined)
          ? "place_tower"
          : "simulate_firewall"
        : action;

    if (effectiveFirewallAction === "place_tower") {
      if (
        typeof payload.slotId !== "string" ||
        typeof payload.towerType !== "string" ||
        !VALID_TOWERS.has(payload.towerType)
      ) {
        throw new McpProtocolError(
          JSONRPC_INVALID_PARAMS,
          "place_tower requires slotId and towerType ('laser' | 'slow' | 'emp').",
        );
      }
      fwState = placeTower(
        fwState,
        payload.slotId,
        payload.towerType as TowerType,
        nowMs,
      );
      const nextToken = signSessionToken(
        {
          ...session,
          tw: fwState.placedTowers,
          su: fwState.simulationsUsed,
          st: "playing",
          iat: nowMs,
        },
        { secret: deps.secret },
      );
      const feedback =
        fwState.notice !== null
          ? `Tower placement rejected (${fwState.notice}).`
          : `Placed ${payload.towerType} at ${payload.slotId} (budget left: ${remainingBudget(fwState)}).`;
      return {
        structuredContent: {
          ok: fwState.notice === null,
          status: "playing",
          feedback,
          state: {
            placedTowers: fwState.placedTowers,
            spentBudget: spentBudget(fwState),
            remainingBudget: remainingBudget(fwState),
            remainingSimulations: remainingSimulations(fwState),
            notice: fwState.notice,
          },
          sessionToken: nextToken,
          webUrl,
        },
        text: feedback,
      };
    }

    if (effectiveFirewallAction === "remove_tower") {
      if (typeof payload.slotId !== "string") {
        throw new McpProtocolError(
          JSONRPC_INVALID_PARAMS,
          "remove_tower requires slotId.",
        );
      }
      fwState = removeTower(fwState, payload.slotId, nowMs);
      const nextToken = signSessionToken(
        {
          ...session,
          tw: fwState.placedTowers,
          su: fwState.simulationsUsed,
          st: "playing",
          iat: nowMs,
        },
        { secret: deps.secret },
      );
      const feedback = `Removed tower (budget left: ${remainingBudget(fwState)}).`;
      return {
        structuredContent: {
          ok: true,
          status: "playing",
          feedback,
          state: {
            placedTowers: fwState.placedTowers,
            spentBudget: spentBudget(fwState),
            remainingBudget: remainingBudget(fwState),
            remainingSimulations: remainingSimulations(fwState),
          },
          sessionToken: nextToken,
          webUrl,
        },
        text: feedback,
      };
    }

    if (effectiveFirewallAction === "clear_towers") {
      fwState = clearTowers(fwState, nowMs);
      const nextToken = signSessionToken(
        {
          ...session,
          tw: [],
          su: fwState.simulationsUsed,
          st: "playing",
          iat: nowMs,
        },
        { secret: deps.secret },
      );
      return {
        structuredContent: {
          ok: true,
          status: "playing",
          feedback: "Cleared all placed towers.",
          state: {
            placedTowers: [],
            spentBudget: 0,
            remainingBudget: levelDef.budget,
            remainingSimulations: remainingSimulations(fwState),
          },
          sessionToken: nextToken,
          webUrl,
        },
        text: "Cleared all placed towers.",
      };
    }

    if (
      effectiveFirewallAction === "simulate_firewall" ||
      effectiveFirewallAction === "run_simulation"
    ) {
      const rawPlacements = payload.placements ?? payload.towers;
      if (rawPlacements !== undefined && !Array.isArray(rawPlacements)) {
        throw new McpProtocolError(
          JSONRPC_INVALID_PARAMS,
          "payload.placements must be an array of { slotId, towerType }.",
        );
      }
      if (Array.isArray(rawPlacements)) {
        const validSlotIds = new Set(levelDef.buildSlots.map((s) => s.id));
        const seenSlots = new Set<string>();
        const customTowers: PlacedTower[] = [];
        let customSpent = 0;
        for (const item of rawPlacements) {
          if (
            !isPlainRecord(item) ||
            typeof item.slotId !== "string" ||
            typeof item.towerType !== "string" ||
            !VALID_TOWERS.has(item.towerType)
          ) {
            throw new McpProtocolError(
              JSONRPC_INVALID_PARAMS,
              "placements entries must have { slotId, towerType }.",
            );
          }
          if (
            !validSlotIds.has(item.slotId) ||
            !(levelDef.allowedTowers as readonly string[]).includes(
              item.towerType,
            ) ||
            seenSlots.has(item.slotId)
          ) {
            throw new McpProtocolError(
              JSONRPC_INVALID_PARAMS,
              "Invalid tower placement.",
            );
          }
          seenSlots.add(item.slotId);
          const towerType = item.towerType as TowerType;
          customSpent += TOWER_SPECS[towerType].cost;
          customTowers.push({ slotId: item.slotId, towerType });
        }
        if (customSpent > levelDef.budget) {
          throw new McpProtocolError(
            JSONRPC_INVALID_PARAMS,
            `Tower placement exceeds level budget (${customSpent} > ${levelDef.budget}).`,
          );
        }
        fwState = { ...fwState, placedTowers: customTowers };
      }

      if (
        levelDef.maxSimulations === null &&
        fwState.simulationsUsed >= MAX_UNLIMITED_FIREWALL_SIMS
      ) {
        throw new McpProtocolError(
          JSONRPC_INVALID_PARAMS,
          "Maximum simulation cap reached for this session.",
        );
      }

      const simState = runSimulationAttempt(fwState, nowMs);
      const nextStatus: "playing" | "won" | "lost" =
        simState.status === "success"
          ? "won"
          : simState.status === "fail"
            ? "lost"
            : "playing";
      const nextToken = signSessionToken(
        {
          ...session,
          tw: simState.placedTowers,
          su: simState.simulationsUsed,
          st: nextStatus,
          iat: nowMs,
        },
        { secret: deps.secret },
      );
      const simRes = simState.lastSimulation;
      const feedback = simRes?.coreSurvived
        ? `Firewall held! Neutralized ${simRes.neutralizedCount}/${simRes.totalPackets} packets.`
        : simRes
          ? `Core breached (${simRes.leakedCount} leaked). Remaining attempts: ${remainingSimulations(simState) ?? "unlimited"}.`
          : `Simulation rejected (${simState.notice ?? "invalid"}).`;
      return {
        structuredContent: {
          ok: Boolean(simRes?.coreSurvived),
          status: nextStatus,
          feedback,
          state: {
            victory: Boolean(simRes?.coreSurvived),
            coreSurvived: Boolean(simRes?.coreSurvived),
            neutralizedCount: simRes?.neutralizedCount ?? 0,
            totalPackets: simRes?.totalPackets ?? 0,
            leakedPackets: simRes?.leakedCount ?? 0,
            simulationsUsed: simState.simulationsUsed,
            remainingSimulations: remainingSimulations(simState),
          },
          sessionToken: nextToken,
          ...(nextStatus !== "playing"
            ? {
                shareCard: `BeatAI · firewall-defense (${session.lv}) · ${nextStatus.toUpperCase()}\n${webUrl}`,
              }
            : {}),
          webUrl,
        },
        text: feedback,
      };
    }

    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "Invalid action for firewall-defense.",
    );
  }

  throw new McpProtocolError(
    JSONRPC_INVALID_PARAMS,
    "Unsupported local weekly game.",
  );
}
