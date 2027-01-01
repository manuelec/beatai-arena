import type {
  CircuitCheckpoint,
  CircuitCoord,
} from "../engines/circuit-path/types.ts";
import type { DailyMode, TruthRule } from "../engines/daily-deduction/types.ts";
import type { PublicFirewallLevel } from "../engines/firewall-defense/types.ts";
import type { PlayGame } from "../engines/levels.ts";
import type { SeasonStatus } from "../engines/season.ts";
import type {
  LeaderboardGameRow,
  LeaderboardModelRow,
  Locale,
  PuzzleLevel,
} from "../engines/types.ts";
import type { PracticeReasoningStep } from "../practice/types.ts";
import {
  JSONRPC_INVALID_PARAMS,
  McpProtocolError,
  type DailyHintPayload,
  type DailySessionPayload,
  type PublicDailyBoard,
  type PublicDailyCell,
  type PublicFormattedClue,
  type SessionTokenPayload,
  type SolvedConnectionsGroup,
  type SparDailySessionPayload,
  type SparringCommitPayload,
  type SparringCompetitorStats,
  type SparringHumanBaseline,
  type SparringScorecard,
  type SparringTieBreaker,
  type SparringWinner,
  type TrialSessionPayload,
  type WeeklySessionPayload,
} from "../sparring/types.ts";

export {
  JSONRPC_INVALID_PARAMS,
  McpProtocolError,
  type DailyHintPayload,
  type DailySessionPayload,
  type PublicDailyBoard,
  type PublicDailyCell,
  type PublicFormattedClue,
  type SessionTokenPayload,
  type SolvedConnectionsGroup,
  type SparDailySessionPayload,
  type SparringCommitPayload,
  type SparringCompetitorStats,
  type SparringHumanBaseline,
  type SparringScorecard,
  type SparringTieBreaker,
  type SparringWinner,
  type TrialSessionPayload,
  type WeeklySessionPayload,
};

export const MCP_MODERN_VERSION = "2026-07-28" as const;
export const MCP_LEGACY_VERSIONS = ["2025-11-25", "2025-03-26"] as const;
export const MCP_LEGACY_COMPAT_VERSIONS = [
  "2025-11-25",
  "2025-03-26",
  "2024-11-05",
] as const;
export const MCP_SUPPORTED_VERSIONS = [
  "2026-07-28",
  "2025-11-25",
  "2025-03-26",
] as const;
export const MCP_DEFAULT_LEGACY_VERSION = "2025-11-25" as const;

export type McpSupportedVersion = (typeof MCP_SUPPORTED_VERSIONS)[number];
export type McpAcceptedVersion =
  typeof MCP_MODERN_VERSION | (typeof MCP_LEGACY_COMPAT_VERSIONS)[number];

export const MCP_APP_MIME_TYPE = "text/html;profile=mcp-app" as const;
export const MCP_UI_EXTENSION_ID = "io.modelcontextprotocol/ui" as const;
export const MCP_APPS_PROTOCOL_VERSION = "2026-01-26" as const;

export const SERVER_INFO = {
  name: "beatai-arena",
  title: "BeatAI Arena",
  version: "0.1.1",
  icons: [
    {
      src: "https://beat-ai.xyz/icon.svg",
      mimeType: "image/svg+xml",
      sizes: ["any"],
    },
    {
      src: "https://beat-ai.xyz/apple-icon.png",
      mimeType: "image/png",
      sizes: ["180x180"],
    },
    {
      src: "https://beat-ai.xyz/icon-192.png",
      mimeType: "image/png",
      sizes: ["192x192"],
    },
    {
      src: "https://beat-ai.xyz/icon-512.png",
      mimeType: "image/png",
      sizes: ["512x512"],
    },
  ],
} as const;

export const MAX_MCP_BODY_BYTES = 32 * 1024;
export const MAX_VERIFY_BODY_BYTES = 16 * 1024;

export const JSONRPC_PARSE_ERROR = -32700 as const;
export const JSONRPC_INVALID_REQUEST = -32600 as const;
export const JSONRPC_METHOD_NOT_FOUND = -32601 as const;
export const JSONRPC_INTERNAL_ERROR = -32603 as const;
export const MCP_HEADER_MISMATCH_ERROR = -32020 as const;
export const MCP_UNSUPPORTED_PROTOCOL_ERROR = -32022 as const;
export const MCP_RATE_LIMIT_ERROR = -32029 as const;

export const DAILY_MOLE_UI_URI = "ui://beatai/daily-mole.html" as const;
export const WEEKLY_ARENA_UI_URI = "ui://beatai/weekly-arena.html" as const;

export type McpUiResourceMeta = {
  readonly csp: {
    readonly connectDomains: readonly string[];
    readonly resourceDomains: readonly string[];
  };
  readonly prefersBorder: boolean;
  readonly availableDisplayModes: readonly ("inline" | "fullscreen")[];
  readonly preferredDisplayMode: "inline" | "fullscreen";
};

export const UI_RESOURCE_META: McpUiResourceMeta = {
  csp: {
    connectDomains: [],
    resourceDomains: [],
  },
  prefersBorder: true,
  availableDisplayModes: ["inline", "fullscreen"],
  preferredDisplayMode: "inline",
};

export type JsonRpcId = string | number | null;

export type JsonRpcRequest = {
  readonly jsonrpc: "2.0";
  readonly id?: JsonRpcId;
  readonly method: string;
  readonly params?: Record<string, unknown>;
};

export type JsonRpcErrorPayload = {
  readonly code: number;
  readonly message: string;
  readonly data?: unknown;
};

export type JsonRpcResponse =
  | {
      readonly jsonrpc: "2.0";
      readonly id: JsonRpcId;
      readonly result: unknown;
    }
  | {
      readonly jsonrpc: "2.0";
      readonly id: JsonRpcId;
      readonly error: JsonRpcErrorPayload;
    };

export type ToolAnnotations = {
  readonly title: string;
  readonly readOnlyHint: boolean;
  readonly destructiveHint: boolean;
  readonly idempotentHint: boolean;
  readonly openWorldHint: boolean;
};

export type McpUiEntrypoint = {
  readonly type: "global" | "thread";
};

export type McpUiToolMeta = {
  readonly visibility: readonly ("model" | "app")[];
  readonly resourceUri?: string;
  readonly entrypoints?: readonly McpUiEntrypoint[];
};

export type McpToolDefinition = {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Record<string, unknown>;
  readonly outputSchema?: Record<string, unknown>;
  readonly annotations: ToolAnnotations;
  readonly _meta: {
    readonly ui: McpUiToolMeta;
  };
};

export type McpResourceDefinition = {
  readonly uri: string;
  readonly name: string;
  readonly description: string;
  readonly mimeType: string;
  readonly _meta?: {
    readonly ui: McpUiResourceMeta;
  };
};

export type McpPromptArgument = {
  readonly name: string;
  readonly description: string;
  readonly required?: boolean;
};

export type McpPromptDefinition = {
  readonly name: string;
  readonly description: string;
  readonly arguments: readonly McpPromptArgument[];
};

export type McpToolCallResult = {
  readonly content: readonly { readonly type: "text"; readonly text: string }[];
  readonly structuredContent: Record<string, unknown>;
  readonly isError: boolean;
};

export type PublicTrialStep =
  | {
      readonly id: string;
      readonly number: 1 | 2 | 3 | 5;
      readonly kind: "swipe" | "boss-wager";
      readonly domain: string;
      readonly claim: string;
      readonly basePoints: number;
      readonly timeLimitSec: number;
      readonly validChoices: readonly ["R", "F"];
      readonly wagerOptions?: readonly [1, 2, 3];
    }
  | {
      readonly id: string;
      readonly number: 4;
      readonly kind: "inspect";
      readonly domain: string;
      readonly headline: string;
      readonly memoCode: string;
      readonly basePoints: number;
      readonly timeLimitSec: number;
      readonly validChoices: readonly ["L1", "L2", "L3"];
      readonly lines: readonly {
        readonly id: "L1" | "L2" | "L3";
        readonly text: string;
      }[];
    };

export type SanitizedSequenceRound = {
  readonly puzzleId: string | null;
  readonly locale: Locale;
  readonly domain: "logical" | "linguistic";
  readonly prompt: string;
  readonly items: readonly string[];
  readonly authorModel: string;
  readonly judgeModel: string;
};

export type SanitizedConnectionsRound = {
  readonly puzzleId: string | null;
  readonly locale: Locale;
  readonly words: readonly string[];
  readonly maxMistakes: number;
  readonly authorModel: string;
  readonly judgeModel: string;
};

export type SanitizedReasoningRound = {
  readonly puzzleId: string | null;
  readonly locale: Locale;
  readonly title: string;
  readonly scenario: string;
  readonly steps: readonly PracticeReasoningStep[];
  readonly aiConclusion: string;
  readonly trapChoices: readonly string[];
  readonly authorModel: string;
  readonly judgeModel: string;
};

export type SanitizedWordGridRound = {
  readonly grid: readonly (readonly string[])[];
  readonly targetCount: number;
  readonly minWordLength: number;
  readonly authorModel: string;
  readonly judgeModel: string;
};

export type SanitizedSudokuRound = {
  readonly seed: number;
  readonly givens: readonly (readonly number[])[];
  readonly authorModel: string;
  readonly judgeModel: string;
};

export type SanitizedCircuitPathRound = {
  readonly width: number;
  readonly height: number;
  readonly walls: readonly CircuitCoord[];
  readonly checkpoints: readonly CircuitCheckpoint[];
  readonly seed: number;
  readonly level: PuzzleLevel;
  readonly authorModel: string;
  readonly judgeModel: string;
};

export type SanitizedFirewallDefenseRound = {
  readonly level: PublicFirewallLevel;
  readonly authorModel: string;
  readonly judgeModel: string;
};

export type SanitizedWeeklyRoundByGame = {
  readonly sequence: SanitizedSequenceRound;
  readonly connections: SanitizedConnectionsRound;
  readonly "ai-reasoning-error": SanitizedReasoningRound;
  readonly "word-grid": SanitizedWordGridRound;
  readonly sudoku: SanitizedSudokuRound;
  readonly "circuit-path": SanitizedCircuitPathRound;
  readonly "firewall-defense": SanitizedFirewallDefenseRound;
};

export type SanitizedWeeklyRound = SanitizedWeeklyRoundByGame[PlayGame];

export type ArenaScoreboardResponse = {
  readonly locale: Locale;
  readonly season: SeasonStatus;
  readonly source: "live" | "offline";
  readonly totals: {
    readonly humanPoints: number;
    readonly aiPoints: number;
    readonly humanWins: number;
    readonly aiWins: number;
    readonly attempts: number;
  };
  readonly byGame: readonly LeaderboardGameRow[];
  readonly byModel: readonly LeaderboardModelRow[];
  readonly webUrl: string;
};

export type ArenaCatalogResponse = {
  readonly schemaVersion: "1.0";
  readonly locale: Locale;
  readonly romeDateIso: string;
  readonly publicationWeek: string;
  readonly season: SeasonStatus;
  readonly daily: {
    readonly dateIso: string;
    readonly issueCode: string;
    readonly mode: DailyMode;
    readonly cols: 3 | 4;
    readonly rows: 4;
    readonly truthRule: TruthRule;
    readonly initialRevealedCount: number;
    readonly title: string;
    readonly webUrl: string;
  };
  readonly weekly: readonly {
    readonly game: PlayGame;
    readonly slug: string;
    readonly title: string;
    readonly availableLevels: readonly PuzzleLevel[];
    readonly stakes: Readonly<Record<PuzzleLevel, number>>;
    readonly timeLimitMs: Readonly<Record<PuzzleLevel, number>>;
    readonly webUrl: string;
  }[];
  readonly trial: readonly {
    readonly id: string;
    readonly code: string;
    readonly title: string;
    readonly tagline: string;
    readonly totalSteps: 5;
    readonly webUrl: string;
  }[];
  readonly scoreboard: ArenaScoreboardResponse;
  readonly webUrl: string;
};
