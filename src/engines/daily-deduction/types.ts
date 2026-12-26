export const MAX_MISTAKES = 3 as const;

export type DailyLocale = "it" | "en" | "fr" | "es";

export type NodeIdentity = "agent" | "mole";

export type DailyMode = "standard" | "weekend-4x4" | "bluff";

export type TruthRule = "always-true" | "mole-lies";

export type CellNote = "none" | "maybe-agent" | "maybe-mole" | "unsure";

export type ClueTier = 1 | 2 | 3;

export type ClueSpec =
  | {
      readonly kind: "neighbors_exact";
      readonly speaker: number;
      readonly identity: NodeIdentity;
      readonly count: number;
      readonly tier: ClueTier;
    }
  | {
      readonly kind: "orthogonal_exact";
      readonly speaker: number;
      readonly identity: NodeIdentity;
      readonly count: number;
      readonly tier: ClueTier;
    }
  | {
      readonly kind: "row_exact";
      readonly row: number;
      readonly identity: NodeIdentity;
      readonly count: number;
      readonly tier: ClueTier;
    }
  | {
      readonly kind: "col_exact";
      readonly col: number;
      readonly identity: NodeIdentity;
      readonly count: number;
      readonly tier: ClueTier;
    }
  | {
      readonly kind: "row_majority";
      readonly row: number;
      readonly identity: NodeIdentity;
      readonly tier: ClueTier;
    }
  | {
      readonly kind: "col_majority";
      readonly col: number;
      readonly identity: NodeIdentity;
      readonly tier: ClueTier;
    }
  | {
      readonly kind: "row_connected";
      readonly row: number;
      readonly identity: NodeIdentity;
      readonly tier: ClueTier;
    }
  | {
      readonly kind: "col_connected";
      readonly col: number;
      readonly identity: NodeIdentity;
      readonly tier: ClueTier;
    }
  | {
      readonly kind: "corners_exact";
      readonly identity: NodeIdentity;
      readonly count: number;
      readonly tier: ClueTier;
    }
  | {
      readonly kind: "between_exact";
      readonly cellA: number;
      readonly cellB: number;
      readonly identity: NodeIdentity;
      readonly count: number;
      readonly tier: ClueTier;
    }
  | {
      readonly kind: "shared_neighbors_exact";
      readonly speaker: number;
      readonly otherCell: number;
      readonly identity: NodeIdentity;
      readonly count: number;
      readonly tier: ClueTier;
    }
  | {
      readonly kind: "pair_relation";
      readonly cellA: number;
      readonly cellB: number;
      readonly relation: "same" | "different";
      readonly tier: ClueTier;
    }
  | {
      readonly kind: "rows_compare";
      readonly rowA: number;
      readonly rowB: number;
      readonly relation: "more" | "equal";
      readonly identity: NodeIdentity;
      readonly tier: ClueTier;
    }
  | {
      readonly kind: "cols_compare";
      readonly colA: number;
      readonly colB: number;
      readonly relation: "more" | "equal";
      readonly identity: NodeIdentity;
      readonly tier: ClueTier;
    }
  | {
      readonly kind: "global_exact";
      readonly identity: NodeIdentity;
      readonly count: number;
      readonly tier: ClueTier;
    }
  | {
      readonly kind: "direct_identity";
      readonly targetCell: number;
      readonly identity: NodeIdentity;
      readonly tier: ClueTier;
    };

export type ClueKind = ClueSpec["kind"];

export type FormattedClue = {
  /** Compact 1–2 line spy label rendered inside the grid card. */
  readonly shortText: string;
  /** Full natural-language sentence rendered in the active Clue Lens. */
  readonly fullText: string;
  /** Short geometric scope badge, e.g. "VICINI", "RIGA 2", "COL B". */
  readonly scopeLabel: string;
  /** Board cell indices referenced by this clue. */
  readonly scopeCells: readonly number[];
  /** Primary identity accent referenced by the clue. */
  readonly accentIdentity: NodeIdentity | "both";
};

export type DeductionWave = {
  readonly step: number;
  readonly forcedCells: readonly number[];
  readonly requiresSynergy: boolean;
  readonly remainingCandidatesBefore: number;
};

export type DailyPuzzleDefinition = {
  readonly id: string;
  readonly seedKey: string;
  readonly dateIso: string;
  readonly issueCode: string;
  readonly mode: DailyMode;
  readonly cols: 3 | 4;
  readonly rows: 4;
  readonly truthRule: TruthRule;
  readonly callsigns: readonly string[];
  readonly identities: readonly NodeIdentity[];
  readonly clues: readonly ClueSpec[];
  readonly initialRevealed: readonly [number, number];
  readonly openingFocusCell: number;
  readonly deductionWaves: readonly DeductionWave[];
  readonly synergyStepCount: number;
};

export type PublicCellSnapshot =
  | {
      readonly index: number;
      readonly revealed: false;
      readonly callsign: string;
    }
  | {
      readonly index: number;
      readonly revealed: true;
      readonly callsign: string;
      readonly identity: NodeIdentity;
      readonly clue: ClueSpec;
    };

export type PublicBoardSnapshot = {
  readonly cols: 3 | 4;
  readonly rows: 4;
  readonly truthRule: TruthRule;
  readonly cells: readonly PublicCellSnapshot[];
};

export type BoardAnalysis = {
  readonly consistentCount: number;
  readonly forcedByCell: readonly (NodeIdentity | null)[];
  readonly deducibleCells: readonly number[];
  readonly singleClueForcedCells: readonly number[];
};

export type HintMove = {
  readonly clueCells: readonly number[];
  readonly targetCells: readonly number[];
};

export type MoveFeedbackKind =
  | "revealed"
  | "won"
  | "mistake"
  | "lost"
  | "insufficient-evidence"
  | "already-revealed";

export type MoveFeedback = {
  readonly kind: MoveFeedbackKind;
  readonly cellIndex: number;
  readonly chosenIdentity: NodeIdentity;
  readonly revealedIdentity?: NodeIdentity;
};

export type DailyPlayState = {
  readonly puzzleId: string;
  readonly totalCells: number;
  readonly revealed: readonly boolean[];
  readonly deducedByPlayer: readonly boolean[];
  readonly dimmedClues: readonly boolean[];
  readonly notes: readonly CellNote[];
  readonly revealOrder: readonly number[];
  readonly selectedHiddenCell: number | null;
  readonly activeClueCell: number | null;
  readonly hintClueCells: readonly number[];
  readonly hintsUsed: number;
  readonly maxMistakes: number;
  readonly mistakes: number;
  readonly livesRemaining: number;
  readonly insufficientAttempts: number;
  readonly status: "playing" | "won" | "lost";
  readonly lastFeedback: MoveFeedback | null;
};
