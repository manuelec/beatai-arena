import type {
  DailyMode,
  NodeIdentity,
  TruthRule,
} from "../engines/daily-deduction/types.ts";
import type { PlacedTower } from "../engines/firewall-defense/types.ts";
import type { PlayGame } from "../engines/levels.ts";
import type { TrialChoiceId, TrialWager } from "../engines/trial/types.ts";
import type { Locale, PuzzleLevel } from "../engines/types.ts";

export const SESSION_TOKEN_PREFIX = "bms1" as const;
export const SPARRING_COMMIT_PREFIX = "bsc1" as const;

export const SESSION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
export const SPARRING_COMMIT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_FUTURE_SKEW_MS = 5_000;

export const JSONRPC_INVALID_PARAMS = -32602 as const;

export class McpProtocolError extends Error {
  readonly code: number;
  readonly httpStatus: number;
  readonly data?: unknown;

  constructor(
    code: number,
    message: string,
    options?: { httpStatus?: number; data?: unknown },
  ) {
    super(message);
    this.name = "McpProtocolError";
    this.code = code;
    this.httpStatus = options?.httpStatus ?? 200;
    this.data = options?.data;
  }
}

export type SolvedConnectionsGroup = {
  readonly category: string;
  readonly words: readonly string[];
  readonly tier?: number | null;
};

export type SparringHumanBaseline = {
  readonly st: "won" | "lost";
  readonly lv: number;
  readonly hi: number;
  readonly ua: number;
};

export type DailySessionPayload = {
  readonly v: 1;
  readonly k: "daily";
  readonly d: string;
  readonly m: DailyMode;
  readonly loc: Locale;
  readonly r: number;
  readonly dp: number;
  readonly mc: number;
  readonly ro: readonly number[];
  readonly e: number;
  readonly h: number;
  readonly ua: number;
  readonly hc: readonly number[];
  readonly st: "playing" | "won" | "lost";
  readonly iat: number;
};

export type SparDailySessionPayload = {
  readonly v: 1;
  readonly k: "spar-daily";
  readonly sid: string;
  readonly d: string;
  readonly m: DailyMode;
  readonly loc: Locale;
  readonly r: number;
  readonly dp: number;
  readonly mc: number;
  readonly ro: readonly number[];
  readonly e: number;
  readonly h: number;
  readonly ua: number;
  readonly st: "playing" | "won" | "lost";
  readonly hb: SparringHumanBaseline | null;
  readonly iat: number;
};

export type TrialSessionPayload = {
  readonly v: 1;
  readonly k: "trial";
  readonly cid: string;
  readonly loc: Locale;
  readonly ch: readonly TrialChoiceId[];
  readonly wg: TrialWager;
  readonly st: "playing" | "won" | "lost";
  readonly iat: number;
};

export type WeeklySessionPayload = {
  readonly v: 1;
  readonly k: "weekly";
  readonly g: PlayGame;
  readonly lv: PuzzleLevel;
  readonly loc: Locale;
  readonly pid: string | null;
  readonly st: "playing" | "won" | "lost";
  readonly e: number;
  readonly sg?: readonly SolvedConnectionsGroup[];
  readonly th?: readonly string[];
  readonly au?: number;
  readonly tv?: readonly string[];
  readonly fw?: readonly string[];
  readonly gd?: string;
  readonly pt?: readonly (readonly [number, number])[];
  readonly tw?: readonly PlacedTower[];
  readonly su?: number;
  readonly iat: number;
};

export type SessionTokenPayload =
  | DailySessionPayload
  | SparDailySessionPayload
  | TrialSessionPayload
  | WeeklySessionPayload;

export type SparringCommitPayload = {
  readonly v: 1;
  readonly k: "daily";
  readonly d: string;
  readonly m: DailyMode;
  readonly loc: Locale;
  readonly st: "won" | "lost";
  readonly lv: number;
  readonly hi: number;
  readonly ua: number;
  readonly iat: number;
};

export type PublicFormattedClue = {
  readonly shortText: string;
  readonly fullText: string;
  readonly scopeLabel: string;
  readonly scopeCells: readonly number[];
  readonly accentIdentity: NodeIdentity | "both";
};

export type PublicDailyCell =
  | {
      readonly index: number;
      readonly coord: string;
      readonly callsign: string;
      readonly revealed: false;
    }
  | {
      readonly index: number;
      readonly coord: string;
      readonly callsign: string;
      readonly revealed: true;
      readonly identity: NodeIdentity;
      readonly clue: PublicFormattedClue;
      readonly exhausted: boolean;
    };

export type PublicDailyBoard = {
  readonly cols: 3 | 4;
  readonly rows: 4;
  readonly truthRule: TruthRule;
  readonly totalCells: number;
  readonly revealedCount: number;
  readonly cells: readonly PublicDailyCell[];
};

export type DailyHintPayload = {
  readonly targetCell: number;
  readonly targetCoord: string;
  readonly hintClueCells: readonly number[];
  readonly hintClueCoords: readonly string[];
  readonly message: string;
};

export type SparringCompetitorStats = {
  readonly status: "won" | "lost";
  readonly livesRemaining: number;
  readonly maxLives: 3;
  readonly hintsUsed: number;
  readonly unforcedAttempts: number;
  readonly hearts: string;
};

export type SparringWinner = "human" | "ai" | "draw";

export type SparringTieBreaker =
  "outcome" | "lives" | "hints" | "unforced" | "draw" | "standalone";

export type SparringScorecard = {
  readonly sparringId: string;
  readonly dateIso: string;
  readonly issueCode: string;
  readonly mode: DailyMode;
  readonly locale: Locale;
  readonly hasHumanBaseline: boolean;
  readonly winner: SparringWinner | null;
  readonly tieBreaker: SparringTieBreaker;
  readonly human: SparringCompetitorStats | null;
  readonly ai: SparringCompetitorStats;
  readonly shareMarkdown: string;
  readonly webUrl: string;
};
