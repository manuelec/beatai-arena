import { cellCoord } from "./clues.ts";
import {
  analyzePublicBoard,
  computeExhaustedClues,
  findHintMove,
  toPublicBoardSnapshot,
} from "./solver.ts";
import {
  MAX_MISTAKES,
  type CellNote,
  type DailyLocale,
  type DailyPlayState,
  type DailyPuzzleDefinition,
  type NodeIdentity,
} from "./types.ts";

export function createDailyPlayState(
  puzzle: DailyPuzzleDefinition,
): DailyPlayState {
  const totalCells = puzzle.cols * puzzle.rows;
  const revealed = new Array<boolean>(totalCells).fill(false);
  const deducedByPlayer = new Array<boolean>(totalCells).fill(false);
  const dimmedClues = new Array<boolean>(totalCells).fill(false);
  const notes = new Array<CellNote>(totalCells).fill("none");

  for (const idx of puzzle.initialRevealed) {
    revealed[idx] = true;
    deducedByPlayer[idx] = true;
  }

  return {
    puzzleId: puzzle.id,
    totalCells,
    revealed,
    deducedByPlayer,
    dimmedClues,
    notes,
    revealOrder: [...puzzle.initialRevealed],
    selectedHiddenCell: null,
    activeClueCell: puzzle.openingFocusCell,
    hintClueCells: [],
    hintsUsed: 0,
    maxMistakes: MAX_MISTAKES,
    mistakes: 0,
    livesRemaining: MAX_MISTAKES,
    insufficientAttempts: 0,
    status: "playing",
    lastFeedback: null,
  };
}

function isValidCellIndex(cellIndex: number, totalCells: number): boolean {
  return (
    Number.isInteger(cellIndex) && cellIndex >= 0 && cellIndex < totalCells
  );
}

export function selectCell(
  state: DailyPlayState,
  cellIndex: number,
): DailyPlayState {
  if (!isValidCellIndex(cellIndex, state.totalCells)) return state;

  if (state.revealed[cellIndex]) {
    const nextActive = state.activeClueCell === cellIndex ? null : cellIndex;
    return {
      ...state,
      activeClueCell: nextActive,
      // Preserve multi-card amber highlight when inspecting any of the hinted clue cards
      hintClueCells:
        nextActive !== null && state.hintClueCells.includes(nextActive)
          ? state.hintClueCells
          : [],
      lastFeedback: null,
    };
  }

  if (state.status !== "playing") return state;

  const nextSelected =
    state.selectedHiddenCell === cellIndex ? null : cellIndex;
  return {
    ...state,
    selectedHiddenCell: nextSelected,
    lastFeedback: null,
  };
}

function sameNumberTuple(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Spotlights the non-exhausted clue card(s) that drive the next deduction
 * (1 card on constructive waves, 2+ cards on weekend/bluff synergy waves)
 * without revealing whether any target cell is an Agent or a Mole.
 */
export function requestClueHint(
  state: DailyPlayState,
  puzzle: DailyPuzzleDefinition,
): DailyPlayState {
  if (state.status !== "playing") return state;
  const hint = findHintMove(toPublicBoardSnapshot(puzzle, state.revealed));
  if (!hint || hint.clueCells.length === 0) return state;

  const hintSet = new Set(hint.clueCells);
  const anyDimmed = hint.clueCells.some((idx) => state.dimmedClues[idx]);
  const nextDimmed = anyDimmed
    ? state.dimmedClues.map((d, idx) => (hintSet.has(idx) ? false : d))
    : state.dimmedClues;

  const nextHintsUsed = sameNumberTuple(hint.clueCells, state.hintClueCells)
    ? state.hintsUsed
    : state.hintsUsed + 1;

  return {
    ...state,
    dimmedClues: nextDimmed,
    activeClueCell: hint.clueCells[0],
    hintClueCells: hint.clueCells,
    selectedHiddenCell: null,
    hintsUsed: nextHintsUsed,
    lastFeedback: null,
  };
}

export function toggleClueDimmed(
  state: DailyPlayState,
  cellIndex: number,
): DailyPlayState {
  if (
    !isValidCellIndex(cellIndex, state.totalCells) ||
    !state.revealed[cellIndex]
  ) {
    return state;
  }
  const next = [...state.dimmedClues];
  next[cellIndex] = !next[cellIndex];
  return {
    ...state,
    dimmedClues: next,
    activeClueCell:
      next[cellIndex] && state.activeClueCell === cellIndex
        ? null
        : state.activeClueCell,
    hintClueCells: next[cellIndex]
      ? state.hintClueCells.filter((idx) => idx !== cellIndex)
      : state.hintClueCells,
  };
}

export function setCellNote(
  state: DailyPlayState,
  cellIndex: number,
  note: CellNote,
): DailyPlayState {
  if (
    state.status !== "playing" ||
    !isValidCellIndex(cellIndex, state.totalCells) ||
    state.revealed[cellIndex]
  ) {
    return state;
  }
  const next = [...state.notes];
  next[cellIndex] = next[cellIndex] === note ? "none" : note;
  return {
    ...state,
    notes: next,
  };
}

/**
 * Classifies `cellIndex` as `chosenIdentity` under pure-deduction 3-Lives (`♥♥♥`) rules:
 * - Computed strictly from `PublicBoardSnapshot` so unforced cells (`forced === null`) never leak
 *   `puzzle.identities[cellIndex]`.
 * - Both premature guesses (`forced === null`) and wrong deductions (`chosenIdentity !== forced`)
 *   cost 1 cover (`mistakes + 1`), ending in Game Over (`status === "lost"`) on the 3rd mistake.
 */
export function submitClassification(
  state: DailyPlayState,
  puzzle: DailyPuzzleDefinition,
  cellIndex: number,
  chosenIdentity: NodeIdentity,
): DailyPlayState {
  if (
    state.status !== "playing" ||
    !isValidCellIndex(cellIndex, state.totalCells)
  ) {
    return state;
  }

  if (state.revealed[cellIndex]) {
    return {
      ...state,
      lastFeedback: {
        kind: "already-revealed",
        cellIndex,
        chosenIdentity,
      },
    };
  }

  const publicSnapshot = toPublicBoardSnapshot(puzzle, state.revealed);
  const analysis = analyzePublicBoard(publicSnapshot);
  const forced = analysis.forcedByCell[cellIndex];

  if (forced === null) {
    const nextMistakes = state.mistakes + 1;
    const nextInsufficient = state.insufficientAttempts + 1;
    const nextLives = Math.max(0, state.maxMistakes - nextMistakes);

    if (nextMistakes >= state.maxMistakes) {
      return {
        ...state,
        revealed: new Array<boolean>(state.totalCells).fill(true),
        selectedHiddenCell: null,
        activeClueCell: cellIndex,
        hintClueCells: [],
        mistakes: nextMistakes,
        livesRemaining: 0,
        insufficientAttempts: nextInsufficient,
        status: "lost",
        lastFeedback: {
          kind: "lost",
          cellIndex,
          chosenIdentity,
        },
      };
    }

    return {
      ...state,
      selectedHiddenCell: cellIndex,
      mistakes: nextMistakes,
      livesRemaining: nextLives,
      insufficientAttempts: nextInsufficient,
      lastFeedback: {
        kind: "insufficient-evidence",
        cellIndex,
        chosenIdentity,
      },
    };
  }

  if (chosenIdentity !== forced) {
    const nextMistakes = state.mistakes + 1;
    const nextLives = Math.max(0, state.maxMistakes - nextMistakes);

    if (nextMistakes >= state.maxMistakes) {
      return {
        ...state,
        revealed: new Array<boolean>(state.totalCells).fill(true),
        selectedHiddenCell: null,
        activeClueCell: cellIndex,
        hintClueCells: [],
        mistakes: nextMistakes,
        livesRemaining: 0,
        status: "lost",
        lastFeedback: {
          kind: "lost",
          cellIndex,
          chosenIdentity,
          revealedIdentity: forced,
        },
      };
    }

    return {
      ...state,
      selectedHiddenCell: cellIndex,
      mistakes: nextMistakes,
      livesRemaining: nextLives,
      lastFeedback: {
        kind: "mistake",
        cellIndex,
        chosenIdentity,
      },
    };
  }

  const nextRevealed = [...state.revealed];
  nextRevealed[cellIndex] = true;

  const nextDeduced = [...state.deducedByPlayer];
  nextDeduced[cellIndex] = true;

  const nextNotes = [...state.notes];
  nextNotes[cellIndex] = "none";

  const nextRevealOrder = [...state.revealOrder, cellIndex];
  const allRevealed = nextRevealOrder.length === state.totalCells;

  let nextActiveClueCell: number | null = null;
  if (!allRevealed) {
    const nextSnapshot = toPublicBoardSnapshot(puzzle, nextRevealed);
    const exhausted = computeExhaustedClues(nextSnapshot);
    nextActiveClueCell = !exhausted[cellIndex]
      ? cellIndex
      : (findHintMove(nextSnapshot)?.clueCells[0] ?? null);
  }

  return {
    ...state,
    revealed: nextRevealed,
    deducedByPlayer: nextDeduced,
    notes: nextNotes,
    revealOrder: nextRevealOrder,
    selectedHiddenCell: null,
    activeClueCell: nextActiveClueCell,
    hintClueCells: [],
    status: allRevealed ? "won" : "playing",
    lastFeedback: {
      kind: allRevealed ? "won" : "revealed",
      cellIndex,
      chosenIdentity,
      revealedIdentity: forced,
    },
  };
}

function formatDurationMmSs(durationMs: number): string {
  const totalSec = Math.max(0, Math.floor(durationMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

const SHARE_GAME_NAME: Readonly<Record<DailyLocale, string>> = {
  it: "La Talpa",
  en: "The Mole",
  fr: "La Taupe",
  es: "El Topo",
};

const SHARE_COVER_BLOWN: Readonly<Record<DailyLocale, string>> = {
  it: "💔 Copertura saltata",
  en: "💔 Cover blown",
  fr: "💔 Couverture grillée",
  es: "💔 Tapadera caída",
};

const SHARE_FAIR_HUMAN_WIN: Readonly<Record<DailyLocale, string>> = {
  it: "🏆 Punto agli Umani",
  en: "🏆 Point to Humans",
  fr: "🏆 Point aux Humains",
  es: "🏆 Punto para Humanos",
};

const SHARE_FAIR_AI_WIN: Readonly<Record<DailyLocale, string>> = {
  it: "🤖 Punto all'IA",
  en: "🤖 Point to AI",
  fr: "🤖 Point à l'IA",
  es: "🤖 Punto para la IA",
};

function formatShareHintTag(hintsUsed: number, locale: DailyLocale): string {
  if (hintsUsed <= 0) return "";
  if (locale === "en") {
    return hintsUsed === 1 ? " (💡 1 hint)" : ` (💡 ${hintsUsed} hints)`;
  }
  if (locale === "fr") {
    return hintsUsed === 1 ? " (💡 1 indice)" : ` (💡 ${hintsUsed} indices)`;
  }
  if (locale === "es") {
    return hintsUsed === 1 ? " (💡 1 pista)" : ` (💡 ${hintsUsed} pistas)`;
  }
  return hintsUsed === 1 ? " (💡 1 indizio)" : ` (💡 ${hintsUsed} indizi)`;
}

const SHARE_MODE_TAG: Readonly<
  Record<DailyLocale, Readonly<Record<DailyPuzzleDefinition["mode"], string>>>
> = {
  it: {
    standard: "",
    "weekend-4x4": " · Rete 4×4",
    bluff: " · Doppio Gioco",
  },
  en: {
    standard: "",
    "weekend-4x4": " · Wide Net 4×4",
    bluff: " · Double Agents",
  },
  fr: {
    standard: "",
    "weekend-4x4": " · Réseau 4×4",
    bluff: " · Double Jeu",
  },
  es: {
    standard: "",
    "weekend-4x4": " · Red 4×4",
    bluff: " · Doble Juego",
  },
};

/**
 * Builds a spoiler-free shareable daily dossier summary:
 * - `🟦` starter informant · `🟩` clean deduction · `🟨` after mistake · `🟥` missed on loss
 */
export function buildDailyShareText(params: {
  readonly puzzle: DailyPuzzleDefinition;
  readonly state: DailyPlayState;
  readonly durationMs: number;
  readonly locale: DailyLocale;
  readonly mistookCells?: ReadonlySet<number>;
}): string {
  const { puzzle, state, durationMs, locale, mistookCells } = params;
  const title = SHARE_GAME_NAME[locale];
  const modeTag = SHARE_MODE_TAG[locale][puzzle.mode];
  const timeStr = formatDurationMmSs(durationMs);

  const isLost = state.status === "lost" || state.livesRemaining <= 0;
  const summaryLine = isLost
    ? `${SHARE_COVER_BLOWN[locale]} · ${SHARE_FAIR_AI_WIN[locale]}`
    : `${"♥".repeat(state.livesRemaining)}${"♡".repeat(
        Math.max(0, state.maxMistakes - state.livesRemaining),
      )} · ${timeStr} · ${SHARE_FAIR_HUMAN_WIN[locale]}${formatShareHintTag(
        state.hintsUsed,
        locale,
      )}`;

  const starters = new Set<number>(puzzle.initialRevealed);
  const rowsText: string[] = [];
  for (let r = 0; r < puzzle.rows; r += 1) {
    let line = "";
    for (let c = 0; c < puzzle.cols; c += 1) {
      const idx = r * puzzle.cols + c;
      if (starters.has(idx)) {
        line += "🟦";
      } else if (!state.deducedByPlayer[idx]) {
        line += isLost ? "🟥" : "⬛";
      } else if (mistookCells?.has(idx)) {
        line += "🟨";
      } else {
        line += "🟩";
      }
    }
    rowsText.push(line);
  }

  return [
    `BeatAI · ${title} ${puzzle.issueCode}${modeTag}`,
    summaryLine,
    "",
    ...rowsText,
    "",
    "https://beat-ai.xyz/quotidiano",
  ].join("\n");
}

export { cellCoord };
