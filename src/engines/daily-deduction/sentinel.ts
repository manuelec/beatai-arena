import { formatClue } from "./clue-format.ts";
import { cellCol, cellCoord, cellRow, compileClue } from "./clues.ts";
import {
  addDaysIso,
  defaultModeForDate,
  generateDailyPuzzle,
} from "./generator.ts";
import {
  buildDailyShareText,
  createDailyPlayState,
  requestClueHint,
  submitClassification,
} from "./play.ts";
import {
  SENTINEL_LOCALES,
  auditAllClueTemplates,
  auditDailyUiCopyStrings,
  checkClueStatementLinguistics,
} from "./sentinel-linguistics.ts";
import {
  analyzePublicBoard,
  computeExhaustedClues,
  findHintMove,
  findOpeningTargetCell,
  toPublicBoardSnapshot,
  verifyDailyPuzzle,
} from "./solver.ts";
import {
  MAX_MISTAKES,
  type DailyLocale,
  type DailyMode,
  type DailyPuzzleDefinition,
  type NodeIdentity,
} from "./types.ts";

export {
  SENTINEL_LOCALES,
  auditAllClueTemplates,
  auditDailyUiCopyStrings,
  checkClueStatementLinguistics,
} from "./sentinel-linguistics.ts";

export type SentinelMoveStrategy =
  "first-forced" | "last-forced" | "middle-out";

export const SENTINEL_STRATEGIES: readonly SentinelMoveStrategy[] = [
  "first-forced",
  "last-forced",
  "middle-out",
];

export type SentinelAlertCode =
  | "DEAD_ACTIVE_CLUE"
  | "BROKEN_HINT_COMPASS"
  | "BROKEN_OPENING_GUIDE"
  | "LINGUISTIC_STATEMENT_ANOMALY"
  | "GAME_OVER_RULE_ANOMALY"
  | "UI_COPY_ANOMALY"
  | "PLAYABILITY_STALL";

export type SentinelAlert = {
  readonly code: SentinelAlertCode;
  readonly puzzleId: string;
  readonly dateIso: string;
  readonly mode: DailyMode;
  readonly strategy?: SentinelMoveStrategy;
  readonly moveStep?: number;
  readonly locale?: DailyLocale;
  readonly cellIndex?: number;
  readonly message: string;
};

export type PuzzlePlayabilityAuditResult = {
  readonly puzzleId: string;
  readonly dateIso: string;
  readonly issueCode: string;
  readonly mode: DailyMode;
  readonly strategiesSimulated: number;
  readonly clueStatementsChecked: number;
  readonly alerts: readonly SentinelAlert[];
};

export type SentinelRangeSummary = {
  readonly startDateIso: string;
  readonly endDateIso: string;
  readonly daysAudited: number;
  readonly puzzlesAudited: number;
  readonly playthroughsSimulated: number;
  readonly gameOverSimulations: number;
  readonly clueStatementsChecked: number;
  readonly modeCounts: Readonly<Record<DailyMode, number>>;
  readonly alerts: readonly SentinelAlert[];
};

function pickCellByStrategy(
  candidates: readonly number[],
  strategy: SentinelMoveStrategy,
  cols: number,
  rows: number,
): number {
  if (candidates.length === 1 || strategy === "first-forced") {
    return candidates[0];
  }
  if (strategy === "last-forced") {
    return candidates[candidates.length - 1];
  }
  const centerCol = (cols - 1) / 2;
  const centerRow = (rows - 1) / 2;
  const ranked = [...candidates].sort((a, b) => {
    const distA =
      Math.abs(cellCol(a, cols) - centerCol) +
      Math.abs(cellRow(a, cols) - centerRow);
    const distB =
      Math.abs(cellCol(b, cols) - centerCol) +
      Math.abs(cellRow(b, cols) - centerRow);
    if (distA !== distB) return distA - distB;
    return b - a;
  });
  return ranked[0];
}

/**
 * Simulates playing `puzzle` from `2/N` to `N/N` across 3 distinct human move-order
 * strategies (`"first-forced"`, `"last-forced"`, `"middle-out"`), asserting at EVERY
 * intermediate board state:
 * - Alert A (`DEAD_ACTIVE_CLUE`): `activeClueCell` is NEVER already exhausted while playing.
 * - Alert B (`BROKEN_HINT_COMPASS`): `requestClueHint` always spotlights a revealed,
 *   non-exhausted clue whose scope touches a deducible hidden suspect, with zero spoilers.
 * - Alert C (`BROKEN_OPENING_GUIDE`): at `T=0`, `findOpeningTargetCell` points to a
 *   genuinely deducible hidden suspect inside `openingFocusCell`'s scope.
 * - Alert D (`LINGUISTIC_STATEMENT_ANOMALY`): every cell's clue in `it`, `en`, `fr`, `es`
 *   is grammatical, natural, and free of stale terms or raw math formulas.
 */
export function auditDailyPuzzlePlayability(
  puzzle: DailyPuzzleDefinition,
): PuzzlePlayabilityAuditResult {
  const alerts: SentinelAlert[] = [];
  const total = puzzle.cols * puzzle.rows;

  const pushAlert = (
    partial: Omit<SentinelAlert, "puzzleId" | "dateIso" | "mode">,
  ) => {
    alerts.push({
      puzzleId: puzzle.id,
      dateIso: puzzle.dateIso,
      mode: puzzle.mode,
      ...partial,
    });
  };

  // Formal solver baseline check
  const verification = verifyDailyPuzzle(puzzle);
  if (!verification.valid) {
    pushAlert({
      code: "PLAYABILITY_STALL",
      message: `verifyDailyPuzzle failed: ${verification.reason}`,
    });
  }

  // Alert C: Opening 5-Second Guide at T=0
  const initialState = createDailyPlayState(puzzle);
  const initialSnapshot = toPublicBoardSnapshot(puzzle, initialState.revealed);
  const initialAnalysis = analyzePublicBoard(initialSnapshot);
  const openingTarget = findOpeningTargetCell(puzzle, initialState.revealed);
  const openingScope = compileClue(
    puzzle.clues[puzzle.openingFocusCell],
    puzzle.cols,
    puzzle.rows,
  ).scopeCells;

  if (puzzle.identities[puzzle.openingFocusCell] !== "agent") {
    pushAlert({
      code: "BROKEN_OPENING_GUIDE",
      cellIndex: puzzle.openingFocusCell,
      message: `openingFocusCell (${puzzle.openingFocusCell}) must be a truthful Agent starter`,
    });
  }
  if (initialState.activeClueCell !== puzzle.openingFocusCell) {
    pushAlert({
      code: "BROKEN_OPENING_GUIDE",
      cellIndex: puzzle.openingFocusCell,
      message: `Initial activeClueCell (${String(initialState.activeClueCell)}) does not match openingFocusCell (${puzzle.openingFocusCell})`,
    });
  }
  if (
    openingTarget === null ||
    openingTarget < 0 ||
    openingTarget >= total ||
    initialState.revealed[openingTarget] ||
    initialAnalysis.forcedByCell[openingTarget] === null ||
    !openingScope.includes(openingTarget)
  ) {
    pushAlert({
      code: "BROKEN_OPENING_GUIDE",
      cellIndex: openingTarget ?? puzzle.openingFocusCell,
      message: `findOpeningTargetCell returned ${String(openingTarget)}, expected a deducible hidden cell inside ${puzzle.callsigns[puzzle.openingFocusCell]}'s scope [${openingScope.join(", ")}]`,
    });
  }

  // Alert D: Linguistic & Agreement Audit across all cells × 4 locales
  let clueStatementsChecked = 0;
  for (let idx = 0; idx < total; idx += 1) {
    for (const locale of SENTINEL_LOCALES) {
      clueStatementsChecked += 1;
      const issues = checkClueStatementLinguistics({
        spec: puzzle.clues[idx],
        cols: puzzle.cols,
        rows: puzzle.rows,
        locale,
        callsigns: puzzle.callsigns,
      });
      for (const issue of issues) {
        pushAlert({
          code: "LINGUISTIC_STATEMENT_ANOMALY",
          locale,
          cellIndex: idx,
          message: `${puzzle.callsigns[idx]} (${cellCoord(idx, puzzle.cols)}): ${issue}`,
        });
      }
    }
  }

  // Simulate full human playthroughs across all 3 move-order strategies
  for (const strategy of SENTINEL_STRATEGIES) {
    let state = createDailyPlayState(puzzle);
    let moveStep = 0;
    const maxSteps = total + 2;

    while (state.status === "playing" && moveStep < maxSteps) {
      const snapshot = toPublicBoardSnapshot(puzzle, state.revealed);
      const analysis = analyzePublicBoard(snapshot);
      const exhausted = computeExhaustedClues(snapshot);

      if (
        analysis.consistentCount === 0 ||
        analysis.deducibleCells.length === 0
      ) {
        pushAlert({
          code: "PLAYABILITY_STALL",
          strategy,
          moveStep,
          message: `Stalled at ${state.revealOrder.length}/${total} revealed (consistentCount=${analysis.consistentCount})`,
        });
        break;
      }

      if (
        puzzle.mode === "standard" &&
        analysis.singleClueForcedCells.length === 0
      ) {
        pushAlert({
          code: "PLAYABILITY_STALL",
          strategy,
          moveStep,
          message: `Standard 3×4 required multi-clue contradiction synergy at ${state.revealOrder.length}/${total}`,
        });
      }

      // Alert A: Active clue in Clue Lens must NEVER be an already-exhausted clue
      if (state.activeClueCell !== null) {
        if (!state.revealed[state.activeClueCell]) {
          pushAlert({
            code: "DEAD_ACTIVE_CLUE",
            strategy,
            moveStep,
            cellIndex: state.activeClueCell,
            message: `activeClueCell ${state.activeClueCell} points to an unrevealed cell`,
          });
        } else if (exhausted[state.activeClueCell]) {
          const deadCallsign = puzzle.callsigns[state.activeClueCell];
          const deadCoord = cellCoord(state.activeClueCell, puzzle.cols);
          pushAlert({
            code: "DEAD_ACTIVE_CLUE",
            strategy,
            moveStep,
            cellIndex: state.activeClueCell,
            message: `Auto-focused Clue Lens landed on already-exhausted clue ${deadCallsign} (${deadCoord}) at ${state.revealOrder.length}/${total}`,
          });
        }
      }

      // Alert B: Anti-Stall Visual Hint Compass must always return live, non-exhausted, spoiler-free lead(s)
      const rawHint = findHintMove(snapshot);
      const hintedState = requestClueHint(state, puzzle);
      const isSynergyStep = analysis.singleClueForcedCells.length === 0;
      if (
        !rawHint ||
        rawHint.clueCells.length === 0 ||
        hintedState.hintClueCells.length === 0 ||
        hintedState.hintClueCells.length !== rawHint.clueCells.length ||
        hintedState.hintClueCells.some(
          (c, idx) => c !== rawHint.clueCells[idx],
        ) ||
        hintedState.activeClueCell !== hintedState.hintClueCells[0]
      ) {
        pushAlert({
          code: "BROKEN_HINT_COMPASS",
          strategy,
          moveStep,
          message: `requestClueHint failed to return valid clueCells at ${state.revealOrder.length}/${total}`,
        });
      } else {
        if (isSynergyStep && hintedState.hintClueCells.length < 2) {
          pushAlert({
            code: "BROKEN_HINT_COMPASS",
            strategy,
            moveStep,
            cellIndex: hintedState.hintClueCells[0],
            message: `Multi-clue synergy step at ${state.revealOrder.length}/${total} returned only ${hintedState.hintClueCells.length} clue card(s)`,
          });
        }
        if (!isSynergyStep && hintedState.hintClueCells.length !== 1) {
          pushAlert({
            code: "BROKEN_HINT_COMPASS",
            strategy,
            moveStep,
            cellIndex: hintedState.hintClueCells[0],
            message: `Single-clue step at ${state.revealOrder.length}/${total} returned ${hintedState.hintClueCells.length} clue cards instead of 1`,
          });
        }

        const uniqueHintSet = new Set(hintedState.hintClueCells);
        if (uniqueHintSet.size !== hintedState.hintClueCells.length) {
          pushAlert({
            code: "BROKEN_HINT_COMPASS",
            strategy,
            moveStep,
            message: `Duplicate clueCells in hint: [${hintedState.hintClueCells.join(", ")}]`,
          });
        }

        const combinedScope = new Set<number>();
        for (const hIdx of hintedState.hintClueCells) {
          if (
            !state.revealed[hIdx] ||
            exhausted[hIdx] ||
            hintedState.dimmedClues[hIdx]
          ) {
            pushAlert({
              code: "BROKEN_HINT_COMPASS",
              strategy,
              moveStep,
              cellIndex: hIdx,
              message: `Hint compass pointed to unrevealed, dimmed, or already-exhausted clue ${puzzle.callsigns[hIdx]} at ${state.revealOrder.length}/${total}`,
            });
          }
          for (const sc of compileClue(
            puzzle.clues[hIdx],
            puzzle.cols,
            puzzle.rows,
          ).scopeCells) {
            combinedScope.add(sc);
          }
        }

        const primaryIdx = hintedState.hintClueCells[0];
        const primaryScope = compileClue(
          puzzle.clues[primaryIdx],
          puzzle.cols,
          puzzle.rows,
        ).scopeCells;
        const touchesDeducible =
          primaryScope.some((c) => analysis.deducibleCells.includes(c)) &&
          rawHint.targetCells.every((t) => combinedScope.has(t));
        const targetsValid =
          rawHint.targetCells.length >= 1 &&
          rawHint.targetCells.every(
            (t) => !state.revealed[t] && analysis.forcedByCell[t] !== null,
          );
        const rawKeys = Object.keys(rawHint).sort().join(",");
        const serializedHint = JSON.stringify(rawHint);
        const leaksIdentity =
          rawKeys !== "clueCells,targetCells" ||
          serializedHint.includes("agent") ||
          serializedHint.includes("mole") ||
          hintedState.lastFeedback !== null;

        if (!touchesDeducible || !targetsValid) {
          pushAlert({
            code: "BROKEN_HINT_COMPASS",
            strategy,
            moveStep,
            cellIndex: primaryIdx,
            message: `Hint compass [${hintedState.hintClueCells.join(", ")}] did not cover deducible targets at ${state.revealOrder.length}/${total}`,
          });
        }
        if (leaksIdentity) {
          pushAlert({
            code: "BROKEN_HINT_COMPASS",
            strategy,
            moveStep,
            cellIndex: primaryIdx,
            message: `Hint compass leaked identity metadata: ${serializedHint}`,
          });
        }
      }

      const candidatePool =
        puzzle.mode === "standard" && analysis.singleClueForcedCells.length > 0
          ? analysis.singleClueForcedCells
          : analysis.deducibleCells;
      const chosenCell = pickCellByStrategy(
        candidatePool,
        strategy,
        puzzle.cols,
        puzzle.rows,
      );
      const forcedIdentity = analysis.forcedByCell[chosenCell];
      if (forcedIdentity === null) {
        pushAlert({
          code: "PLAYABILITY_STALL",
          strategy,
          moveStep,
          cellIndex: chosenCell,
          message: `Chosen cell ${chosenCell} had null forcedIdentity`,
        });
        break;
      }

      moveStep += 1;
      state = submitClassification(state, puzzle, chosenCell, forcedIdentity);
      if (
        state.lastFeedback?.kind === "mistake" ||
        state.lastFeedback?.kind === "insufficient-evidence" ||
        state.lastFeedback?.kind === "lost"
      ) {
        pushAlert({
          code: "PLAYABILITY_STALL",
          strategy,
          moveStep,
          cellIndex: chosenCell,
          message: `Unexpected penalty feedback "${state.lastFeedback.kind}" on valid forced move`,
        });
        break;
      }
    }

    if (
      state.status !== "won" ||
      state.mistakes !== 0 ||
      state.livesRemaining !== MAX_MISTAKES ||
      state.revealOrder.length !== total ||
      !state.deducedByPlayer.every(Boolean)
    ) {
      pushAlert({
        code: "PLAYABILITY_STALL",
        strategy,
        message: `Playthrough ended in status="${state.status}" (${state.revealOrder.length}/${total}, lives=${state.livesRemaining})`,
      });
    }
  }

  return {
    puzzleId: puzzle.id,
    dateIso: puzzle.dateIso,
    issueCode: puzzle.issueCode,
    mode: puzzle.mode,
    strategiesSimulated: SENTINEL_STRATEGIES.length,
    clueStatementsChecked,
    alerts,
  };
}

/**
 * Verifies the 3-Lives (`♥♥♥`) Game Over rules on `puzzle` for BOTH:
 * 1. Three premature random guesses on unforced suspects (`♥♥♡` -> `♥♡♡` -> `♡♡♡` lost, zero oracle leak).
 * 2. Three wrong accusations on forced suspects (`♥♥♡` -> `♥♡♡` -> `♡♡♡` lost, missed Moles exposed).
 */
export function auditThreeMistakeGameOver(
  puzzle: DailyPuzzleDefinition,
): SentinelAlert[] {
  const alerts: SentinelAlert[] = [];
  const total = puzzle.cols * puzzle.rows;

  const initial = createDailyPlayState(puzzle);
  const analysis = analyzePublicBoard(
    toPublicBoardSnapshot(puzzle, initial.revealed),
  );
  const forcedSet = new Set(analysis.deducibleCells);
  const unforcedCell = puzzle.identities.findIndex(
    (_, idx) => !initial.revealed[idx] && !forcedSet.has(idx),
  );

  // Path 1: 3 random guesses on an unforced suspect must cost 1 cover each with zero oracle leak
  if (unforcedCell >= 0) {
    let s = initial;
    for (let attempt = 1; attempt <= MAX_MISTAKES; attempt += 1) {
      const guess: NodeIdentity = attempt % 2 === 1 ? "agent" : "mole";
      s = submitClassification(s, puzzle, unforcedCell, guess);
      const expectedLives = MAX_MISTAKES - attempt;

      if (s.livesRemaining !== expectedLives || s.mistakes !== attempt) {
        alerts.push({
          code: "GAME_OVER_RULE_ANOMALY",
          puzzleId: puzzle.id,
          dateIso: puzzle.dateIso,
          mode: puzzle.mode,
          cellIndex: unforcedCell,
          message: `Unproven guess #${attempt} left ${s.livesRemaining} lives / ${s.mistakes} mistakes (expected ${expectedLives} / ${attempt})`,
        });
      }
      if (s.lastFeedback?.revealedIdentity !== undefined) {
        alerts.push({
          code: "GAME_OVER_RULE_ANOMALY",
          puzzleId: puzzle.id,
          dateIso: puzzle.dateIso,
          mode: puzzle.mode,
          cellIndex: unforcedCell,
          message: `Unproven guess #${attempt} leaked revealedIdentity="${s.lastFeedback.revealedIdentity}"`,
        });
      }
      if (attempt < MAX_MISTAKES && s.status !== "playing") {
        alerts.push({
          code: "GAME_OVER_RULE_ANOMALY",
          puzzleId: puzzle.id,
          dateIso: puzzle.dateIso,
          mode: puzzle.mode,
          cellIndex: unforcedCell,
          message: `Unproven guess #${attempt} ended game prematurely (${s.status})`,
        });
      }
    }
    if (
      s.status !== "lost" ||
      s.lastFeedback?.kind !== "lost" ||
      !s.revealed.every(Boolean) ||
      s.deducedByPlayer.filter(Boolean).length !== 2
    ) {
      alerts.push({
        code: "GAME_OVER_RULE_ANOMALY",
        puzzleId: puzzle.id,
        dateIso: puzzle.dateIso,
        mode: puzzle.mode,
        cellIndex: unforcedCell,
        message: `3rd unproven guess failed to transition cleanly to Game Over (status=${s.status})`,
      });
    }
  }

  // Path 2: 3 wrong deductions on a forced suspect + fair loss share text across all 4 locales
  const forcedTarget = analysis.deducibleCells[0];
  if (forcedTarget !== undefined) {
    const rightId = analysis.forcedByCell[forcedTarget]!;
    const wrongId: NodeIdentity = rightId === "mole" ? "agent" : "mole";
    let s = initial;
    for (let attempt = 1; attempt <= MAX_MISTAKES; attempt += 1) {
      s = submitClassification(s, puzzle, forcedTarget, wrongId);
    }
    if (
      s.status !== "lost" ||
      s.livesRemaining !== 0 ||
      s.revealed.filter(Boolean).length !== total ||
      s.deducedByPlayer.filter(Boolean).length !== 2
    ) {
      alerts.push({
        code: "GAME_OVER_RULE_ANOMALY",
        puzzleId: puzzle.id,
        dateIso: puzzle.dateIso,
        mode: puzzle.mode,
        cellIndex: forcedTarget,
        message: `3rd wrong deduction failed Game Over state invariants`,
      });
    }
    for (const locale of SENTINEL_LOCALES) {
      const share = buildDailyShareText({
        puzzle,
        state: s,
        durationMs: 65_000,
        locale,
      });
      if (/1-Hop|Bot|1:33|nessuna vita persa/i.test(share)) {
        alerts.push({
          code: "UI_COPY_ANOMALY",
          puzzleId: puzzle.id,
          dateIso: puzzle.dateIso,
          mode: puzzle.mode,
          locale,
          message: `Share text contained stale benchmark copy: "${share}"`,
        });
      }
    }
  }

  return alerts;
}

/**
 * Runs the full maintainer sentinel across `days` consecutive calendar days
 * (default: 90 days starting `2026-11-26` through `2027-02-23`), covering weekday
 * `standard` (`3×4`), Saturday `weekend-4x4` (`4×4`), and Sunday `bluff` (`mole-lies`).
 */
export function auditDailySentinelRange(options?: {
  readonly startDateIso?: string;
  readonly days?: number;
}): SentinelRangeSummary {
  const startDateIso = options?.startDateIso ?? "2026-11-26";
  const days = options?.days ?? 90;
  const endDateIso = addDaysIso(startDateIso, Math.max(0, days - 1));

  const modeCounts: Record<DailyMode, number> = {
    standard: 0,
    "weekend-4x4": 0,
    bluff: 0,
  };
  const alerts: SentinelAlert[] = [];
  let puzzlesAudited = 0;
  let playthroughsSimulated = 0;
  let gameOverSimulations = 0;
  let clueStatementsChecked = 0;

  for (let offset = 0; offset < days; offset += 1) {
    const dateIso = addDaysIso(startDateIso, offset);
    const mode = defaultModeForDate(dateIso);
    modeCounts[mode] += 1;

    const puzzle = generateDailyPuzzle(dateIso, mode);
    puzzlesAudited += 1;

    const playAudit = auditDailyPuzzlePlayability(puzzle);
    playthroughsSimulated += playAudit.strategiesSimulated;
    clueStatementsChecked += playAudit.clueStatementsChecked;
    alerts.push(...playAudit.alerts);

    const gameOverAlerts = auditThreeMistakeGameOver(puzzle);
    gameOverSimulations += 1;
    alerts.push(...gameOverAlerts);
  }

  for (const issue of auditAllClueTemplates()) {
    alerts.push({
      code: "LINGUISTIC_STATEMENT_ANOMALY",
      puzzleId: "template-matrix",
      dateIso: startDateIso,
      mode: "weekend-4x4",
      message: issue,
    });
  }

  for (const issue of auditDailyUiCopyStrings()) {
    alerts.push({
      code: "UI_COPY_ANOMALY",
      puzzleId: "daily-ui-copy",
      dateIso: startDateIso,
      mode: "standard",
      message: issue,
    });
  }

  return {
    startDateIso,
    endDateIso,
    daysAudited: days,
    puzzlesAudited,
    playthroughsSimulated,
    gameOverSimulations,
    clueStatementsChecked,
    modeCounts,
    alerts,
  };
}
