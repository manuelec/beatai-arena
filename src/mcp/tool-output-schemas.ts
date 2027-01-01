/**
 * JSON Schema outputSchema contracts for all 10 BeatAI Arena MCP tools.
 * Kept separate from manifest-catalog.ts so each module stays well below line ceilings.
 * Must stay in parity with `beatai/lib/mcp/tool-output-schemas.ts`.
 */
const LOCALE_SCHEMA = {
  type: "string",
  enum: ["it", "en", "fr", "es"],
} as const;

const DAILY_MODE_SCHEMA = {
  type: "string",
  enum: ["standard", "weekend-4x4", "bluff"],
} as const;

const DAILY_STATUS_SCHEMA = {
  type: "string",
  enum: ["playing", "won", "lost"],
} as const;

const SEASON_SCHEMA = {
  type: "object",
  properties: {
    phase: { type: "string", enum: ["preseason", "season"] },
    roundNumber: { type: ["integer", "null"] },
    badgeCode: { type: "string" },
    launchDateIso: { type: "string" },
  },
  required: ["phase", "badgeCode"],
} as const;

const PUBLIC_DAILY_BOARD_SCHEMA = {
  type: "object",
  properties: {
    cols: { type: "integer" },
    rows: { type: "integer" },
    truthRule: { type: "string", enum: ["always-true", "role-bound"] },
    cells: { type: "array", items: { type: "object" } },
    clues: { type: "array", items: { type: "object" } },
  },
  required: ["cols", "rows", "truthRule", "cells", "clues"],
} as const;

const SCOREBOARD_SCHEMA = {
  type: "object",
  properties: {
    locale: LOCALE_SCHEMA,
    season: SEASON_SCHEMA,
    source: { type: "string", enum: ["live", "offline"] },
    totals: {
      type: "object",
      properties: {
        humanPoints: { type: "number" },
        aiPoints: { type: "number" },
        humanWins: { type: "integer" },
        aiWins: { type: "integer" },
        attempts: { type: "integer" },
      },
      required: ["humanPoints", "aiPoints", "humanWins", "aiWins", "attempts"],
    },
    byGame: { type: "array", items: { type: "object" } },
    byModel: { type: "array", items: { type: "object" } },
    webUrl: { type: "string", format: "uri" },
  },
  required: [
    "locale",
    "season",
    "source",
    "totals",
    "byGame",
    "byModel",
    "webUrl",
  ],
} as const;

export const TOOL_OUTPUT_SCHEMAS: Readonly<
  Record<string, Record<string, unknown>>
> = {
  beatai_app_daily_hint: {
    type: "object",
    properties: {
      status: DAILY_STATUS_SCHEMA,
      hint: {
        type: ["object", "null"],
        properties: {
          targetCell: { type: "integer" },
          targetCoord: { type: "string" },
          hintClueCells: { type: "array", items: { type: "integer" } },
          hintClueCoords: { type: "array", items: { type: "string" } },
          message: { type: "string" },
        },
      },
      hintsUsed: { type: "integer" },
      sessionToken: { type: "string" },
    },
    required: ["status", "hint", "hintsUsed", "sessionToken"],
  },
  beatai_app_daily_move: {
    type: "object",
    properties: {
      outcome: { type: "string", enum: ["correct", "wrong", "unforced"] },
      status: DAILY_STATUS_SCHEMA,
      livesRemaining: { type: "integer", minimum: 0, maximum: 3 },
      mistakes: { type: "integer", minimum: 0 },
      hintsUsed: { type: "integer", minimum: 0 },
      unforcedAttempts: { type: "integer", minimum: 0 },
      board: PUBLIC_DAILY_BOARD_SCHEMA,
      activeClueCell: { type: ["integer", "null"] },
      sessionToken: { type: "string" },
      sparringCommitToken: { type: "string" },
      shareCard: { type: "string" },
      webUrl: { type: "string", format: "uri" },
    },
    required: [
      "outcome",
      "status",
      "livesRemaining",
      "mistakes",
      "hintsUsed",
      "unforcedAttempts",
      "board",
      "sessionToken",
      "webUrl",
    ],
  },
  beatai_app_weekly_action: {
    type: "object",
    properties: {
      ok: { type: "boolean" },
      status: DAILY_STATUS_SCHEMA,
      feedback: { type: "string" },
      state: { type: "object" },
      sessionToken: { type: "string" },
      shareCard: { type: "string" },
      webUrl: { type: "string", format: "uri" },
    },
    required: ["ok", "status", "feedback", "sessionToken", "webUrl"],
  },
  beatai_catalog: {
    type: "object",
    properties: {
      schemaVersion: { type: "string" },
      locale: LOCALE_SCHEMA,
      romeDateIso: { type: "string" },
      publicationWeek: { type: "string" },
      season: SEASON_SCHEMA,
      daily: { type: "object" },
      weekly: { type: "array", items: { type: "object" } },
      trial: { type: "array", items: { type: "object" } },
      scoreboard: SCOREBOARD_SCHEMA,
      webUrl: { type: "string", format: "uri" },
    },
    required: [
      "schemaVersion",
      "locale",
      "romeDateIso",
      "publicationWeek",
      "season",
      "daily",
      "weekly",
      "trial",
      "scoreboard",
      "webUrl",
    ],
  },
  beatai_play_daily: {
    type: "object",
    properties: {
      dateIso: { type: "string" },
      issueCode: { type: "string" },
      mode: DAILY_MODE_SCHEMA,
      locale: LOCALE_SCHEMA,
      status: DAILY_STATUS_SCHEMA,
      livesRemaining: { type: "integer", minimum: 0, maximum: 3 },
      mistakes: { type: "integer", minimum: 0 },
      hintsUsed: { type: "integer", minimum: 0 },
      unforcedAttempts: { type: "integer", minimum: 0 },
      board: PUBLIC_DAILY_BOARD_SCHEMA,
      activeClueCell: { type: ["integer", "null"] },
      sessionToken: { type: "string" },
      rulesSummary: { type: "string" },
      webUrl: { type: "string", format: "uri" },
    },
    required: [
      "dateIso",
      "issueCode",
      "mode",
      "locale",
      "status",
      "livesRemaining",
      "board",
      "sessionToken",
      "webUrl",
    ],
  },
  beatai_play_trial: {
    type: "object",
    properties: {
      kind: { type: "string", const: "trial" },
      caseId: { type: "string" },
      code: { type: "string" },
      locale: LOCALE_SCHEMA,
      title: { type: "string" },
      tagline: { type: "string" },
      totalSteps: { type: "integer" },
      stepIndex: { type: "integer" },
      currentStep: { type: "object" },
      score: { type: "integer" },
      streak: { type: "integer" },
      sessionToken: { type: "string" },
      webUrl: { type: "string", format: "uri" },
    },
    required: [
      "kind",
      "caseId",
      "locale",
      "totalSteps",
      "stepIndex",
      "currentStep",
      "sessionToken",
      "webUrl",
    ],
  },
  beatai_play_weekly: {
    type: "object",
    properties: {
      kind: { type: "string", const: "weekly" },
      game: { type: "string" },
      level: { type: "string", enum: ["base", "intermediate", "advanced"] },
      locale: LOCALE_SCHEMA,
      puzzleId: { type: "string" },
      stakePoints: { type: "integer" },
      timeLimitMs: { type: "integer" },
      round: { type: "object" },
      sessionToken: { type: "string" },
      webUrl: { type: "string", format: "uri" },
    },
    required: [
      "kind",
      "game",
      "level",
      "locale",
      "puzzleId",
      "stakePoints",
      "timeLimitMs",
      "round",
      "sessionToken",
      "webUrl",
    ],
  },
  beatai_scoreboard: SCOREBOARD_SCHEMA,
  beatai_spar_move: {
    type: "object",
    properties: {
      outcome: { type: "string", enum: ["correct", "wrong", "unforced"] },
      status: DAILY_STATUS_SCHEMA,
      livesRemaining: { type: "integer", minimum: 0, maximum: 3 },
      mistakes: { type: "integer", minimum: 0 },
      unforcedAttempts: { type: "integer", minimum: 0 },
      board: PUBLIC_DAILY_BOARD_SCHEMA,
      sessionToken: { type: "string" },
      sparringScorecard: { type: "object" },
      webUrl: { type: "string", format: "uri" },
    },
    required: [
      "outcome",
      "status",
      "livesRemaining",
      "mistakes",
      "unforcedAttempts",
      "board",
      "sessionToken",
      "webUrl",
    ],
  },
  beatai_spar_start: {
    type: "object",
    properties: {
      sparringId: { type: "string" },
      dateIso: { type: "string" },
      issueCode: { type: "string" },
      mode: DAILY_MODE_SCHEMA,
      locale: LOCALE_SCHEMA,
      hasHumanBaseline: { type: "boolean" },
      livesRemaining: { type: "integer", minimum: 0, maximum: 3 },
      board: PUBLIC_DAILY_BOARD_SCHEMA,
      sessionToken: { type: "string" },
      instructions: { type: "string" },
      webUrl: { type: "string", format: "uri" },
    },
    required: [
      "sparringId",
      "dateIso",
      "issueCode",
      "mode",
      "locale",
      "hasHumanBaseline",
      "livesRemaining",
      "board",
      "sessionToken",
      "webUrl",
    ],
  },
};
