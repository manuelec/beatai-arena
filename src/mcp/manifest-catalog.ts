import { PLAY_GAMES } from "../engines/levels.ts";
import { PUZZLE_LEVELS } from "../engines/types.ts";
import { resolveLocaleArg } from "../sparring/daily-render.ts";
import { MCP_APP_MIME_TYPE, UI_RESOURCE_META } from "./apps-ui.ts";
import {
  DAILY_MOLE_UI_URI,
  JSONRPC_INVALID_PARAMS,
  McpProtocolError,
  WEEKLY_ARENA_UI_URI,
  type McpPromptDefinition,
  type McpResourceDefinition,
  type McpToolDefinition,
} from "./protocol-types.ts";
import { TOOL_OUTPUT_SCHEMAS } from "./tool-output-schemas.ts";

const VALID_PROMPT_GAMES = new Set<string>(PLAY_GAMES);
const VALID_PROMPT_LEVELS = new Set<string>(PUZZLE_LEVELS);
const COMMIT_TOKEN_RE = /^[a-zA-Z0-9_.-]{1,512}$/;

/**
 * Deterministic alphabetically sorted catalog of all 10 BeatAI Arena MCP tools.
 * Must stay in exact parity with `beatai-arena/src/mcp/manifest-catalog.ts`.
 */
export const MCP_TOOLS: readonly McpToolDefinition[] = [
  {
    name: "beatai_app_daily_hint",
    description:
      "Stateless read-only app-only hint tool for La Talpa (zero user data stored, no account linkage, zero DB writes). Use inside the MCP App UI when a player asks for the next logical step. Inputs: signed bms1 sessionToken. Returns targetCell, synergistic hintClueCells, localized message, updated hintsUsed, and refreshed sessionToken without revealing hidden identities.",
    inputSchema: {
      type: "object",
      properties: {
        sessionToken: {
          type: "string",
          minLength: 10,
          description: "Signed bms1 daily session token.",
        },
      },
      required: ["sessionToken"],
      additionalProperties: false,
    },
    outputSchema: TOOL_OUTPUT_SCHEMAS.beatai_app_daily_hint,
    annotations: {
      title: "Daily Dossier Clue Hint",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    _meta: {
      ui: { visibility: ["app"] },
    },
  },
  {
    name: "beatai_app_daily_move",
    description:
      "Stateless read-only app-only move verifier for La Talpa (zero user data stored, no account linkage, zero DB writes). Use inside the MCP App UI to evaluate a player deduction under 3-lives pure-deduction rules. Inputs: signed bms1 sessionToken, cellIndex (0..15), and guess ('agent' or 'mole'). Returns updated board, outcome, livesRemaining, refreshed sessionToken, and signed bsc1 sparringCommitToken on completion.",
    inputSchema: {
      type: "object",
      properties: {
        sessionToken: { type: "string", minLength: 10 },
        cellIndex: { type: "integer", minimum: 0, maximum: 15 },
        guess: { type: "string", enum: ["agent", "mole"] },
      },
      required: ["sessionToken", "cellIndex", "guess"],
      additionalProperties: false,
    },
    outputSchema: TOOL_OUTPUT_SCHEMAS.beatai_app_daily_move,
    annotations: {
      title: "Submit Daily Deduction Move",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    _meta: {
      ui: { visibility: ["app"] },
    },
  },
  {
    name: "beatai_app_weekly_action",
    description:
      "Stateless read-only app-only move verifier for Processo trials and all 7 BeatAI weekly challenges (zero user data stored, no account linkage, zero DB writes). Use inside the MCP App UI to check a single player action or answer. Inputs: signed bms1 sessionToken, action enum, and action payload object. Returns ok, status, feedback, updated state, refreshed sessionToken, and optional shareCard.",
    inputSchema: {
      type: "object",
      properties: {
        sessionToken: { type: "string", minLength: 10 },
        action: {
          type: "string",
          enum: [
            "submit",
            "submit_sequence",
            "submit_answer",
            "submit_connections",
            "submit_group",
            "submit_reasoning",
            "submit_verdict",
            "submit_word",
            "enter_digit",
            "check_sudoku",
            "submit_grid",
            "step_cell",
            "step_direction",
            "undo",
            "reset",
            "check_circuit",
            "submit_path",
            "place_tower",
            "remove_tower",
            "clear_towers",
            "simulate_firewall",
            "run_simulation",
            "submit_trial_choice",
            "submit_trial_step",
          ],
        },
        payload: { type: "object", additionalProperties: true },
      },
      required: ["sessionToken", "action", "payload"],
      additionalProperties: false,
    },
    outputSchema: TOOL_OUTPUT_SCHEMAS.beatai_app_weekly_action,
    annotations: {
      title: "Submit Weekly or Trial Action",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    _meta: {
      ui: { visibility: ["app"] },
    },
  },
  {
    name: "beatai_catalog",
    description:
      "Stateless read-only catalog reader for BeatAI Arena (zero user data stored, no account linkage, zero DB writes). Use when a user asks what games are available today or wants to pick a challenge. Inputs: optional locale ('it', 'en', 'fr', 'es'; default 'it'). Returns today's Europe/Rome daily dossier, 7 weekly challenges, 3 Processo cases, Season status, and aggregate scoreboard.",
    inputSchema: {
      type: "object",
      properties: {
        locale: { type: "string", enum: ["it", "en", "fr", "es"] },
      },
      additionalProperties: false,
    },
    outputSchema: TOOL_OUTPUT_SCHEMAS.beatai_catalog,
    annotations: {
      title: "BeatAI Arena Catalog",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    _meta: {
      ui: { visibility: ["model", "app"] },
    },
  },
  {
    name: "beatai_play_daily",
    description:
      "Stateless read-only launcher for today's deterministic La Talpa daily deduction dossier (zero user data stored, no account linkage, zero DB writes). Use when a user wants a quick logic break (Mon-Fri 3x4, Sat 4x4 Network, Sun Double Agents). Inputs: optional dateIso (YYYY-MM-DD), mode, and locale ('it', 'en', 'fr', 'es'). Returns spoiler-free public board, 3 lives, rulesSummary, and signed bms1 sessionToken with interactive MCP App UI.",
    inputSchema: {
      type: "object",
      properties: {
        dateIso: {
          type: "string",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
          description:
            "Optional YYYY-MM-DD date (defaults to today in Europe/Rome).",
        },
        mode: { type: "string", enum: ["standard", "weekend-4x4", "bluff"] },
        locale: { type: "string", enum: ["it", "en", "fr", "es"] },
      },
      additionalProperties: false,
    },
    outputSchema: TOOL_OUTPUT_SCHEMAS.beatai_play_daily,
    annotations: {
      title: "Play La Talpa (Daily Deduction)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    _meta: {
      ui: {
        visibility: ["model", "app"],
        resourceUri: DAILY_MOLE_UI_URI,
        entrypoints: [{ type: "global" }, { type: "thread" }],
      },
    },
  },
  {
    name: "beatai_play_trial",
    description:
      "Stateless read-only launcher for a 5-step Processo AI interrogation trial case (zero user data stored, no account linkage, zero DB writes). Use when a user wants a 60-second real-vs-AI-fake challenge. Inputs: optional caseId and locale ('it', 'en', 'fr', 'es'). Returns case metadata, zero-leak first step, score/streak counters, and signed bms1 sessionToken with interactive MCP App UI.",
    inputSchema: {
      type: "object",
      properties: {
        caseId: { type: "string", minLength: 1, maxLength: 16 },
        locale: { type: "string", enum: ["it", "en", "fr", "es"] },
      },
      additionalProperties: false,
    },
    outputSchema: TOOL_OUTPUT_SCHEMAS.beatai_play_trial,
    annotations: {
      title: "Play Processo (60s AI Interrogation)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    _meta: {
      ui: {
        visibility: ["model", "app"],
        resourceUri: WEEKLY_ARENA_UI_URI,
        entrypoints: [{ type: "thread" }],
      },
    },
  },
  {
    name: "beatai_play_weekly",
    description:
      "Stateless read-only launcher for all 7 weekly BeatAI Humans-vs-AI challenges (zero user data stored, no account linkage, zero DB writes). Use when a user chooses firewall-defense, circuit-path, ai-reasoning-error, word-grid, connections, sudoku, or sequence. Inputs: required game slug plus optional level ('base', 'intermediate', 'advanced') and locale. Returns spoiler-free public round data, stakePoints, timeLimitMs, and signed bms1 sessionToken.",
    inputSchema: {
      type: "object",
      properties: {
        game: {
          type: "string",
          enum: [
            "firewall-defense",
            "circuit-path",
            "ai-reasoning-error",
            "word-grid",
            "connections",
            "sudoku",
            "sequence",
          ],
        },
        level: { type: "string", enum: ["base", "intermediate", "advanced"] },
        locale: { type: "string", enum: ["it", "en", "fr", "es"] },
      },
      required: ["game"],
      additionalProperties: false,
    },
    outputSchema: TOOL_OUTPUT_SCHEMAS.beatai_play_weekly,
    annotations: {
      title: "Play Weekly BeatAI Challenge",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    _meta: {
      ui: {
        visibility: ["model", "app"],
        resourceUri: WEEKLY_ARENA_UI_URI,
        entrypoints: [{ type: "thread" }],
      },
    },
  },
  {
    name: "beatai_scoreboard",
    description:
      "Stateless read-only reader for the public Zero-PII BeatAI Humans vs AI scoreboard (zero user data stored, no account linkage, zero DB writes). Use when a user asks how Humans compare against AI this Season. Inputs: optional locale ('it', 'en', 'fr', 'es'). Returns weighted points, raw wins, per-game rows, AI model aggregates, and Season phase (falls back cleanly offline).",
    inputSchema: {
      type: "object",
      properties: {
        locale: { type: "string", enum: ["it", "en", "fr", "es"] },
      },
      additionalProperties: false,
    },
    outputSchema: TOOL_OUTPUT_SCHEMAS.beatai_scoreboard,
    annotations: {
      title: "BeatAI Humans vs AI Scoreboard",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    _meta: {
      ui: { visibility: ["model", "app"] },
    },
  },
  {
    name: "beatai_spar_move",
    description:
      "Stateless read-only move evaluator for Beat-Your-AI Sparring (zero user data stored, no account linkage, zero DB writes). Use after beatai_spar_start to submit each AI deduction strictly from revealed clues under 3-lives rules. Inputs: signed bms1 sessionToken plus cellIndex (0..15) and guess ('agent' or 'mole'). Returns outcome, livesRemaining, updated board, refreshed sessionToken, and accuracy-only sparringScorecard on completion.",
    inputSchema: {
      type: "object",
      properties: {
        sessionToken: { type: "string", minLength: 10 },
        cellIndex: { type: "integer", minimum: 0, maximum: 15 },
        guess: { type: "string", enum: ["agent", "mole"] },
        answer: { type: "string" },
        words: {
          type: "array",
          items: { type: "string" },
          minItems: 4,
          maxItems: 4,
        },
        stepIndex: { type: "integer", minimum: 0, maximum: 20 },
        choice: { type: "string" },
      },
      required: ["sessionToken"],
      additionalProperties: false,
    },
    outputSchema: TOOL_OUTPUT_SCHEMAS.beatai_spar_move,
    annotations: {
      title: "Submit Beat-Your-AI Sparring Move",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    _meta: {
      ui: { visibility: ["model", "app"] },
    },
  },
  {
    name: "beatai_spar_start",
    description:
      "Stateless read-only starter for a cold-start Beat-Your-AI Sparring run (zero user data stored, no account linkage, zero DB writes). Use when a human wants the AI to attempt the same La Talpa board head-to-head on deductive accuracy only. Inputs: optional signed bsc1 commitToken (or dateIso, mode, locale). Returns sparringId, initial public board, 3 lives, hasHumanBaseline flag, and signed bms1 sessionToken.",
    inputSchema: {
      type: "object",
      properties: {
        commitToken: {
          type: "string",
          minLength: 10,
          description: "Optional signed bsc1 human sparring commitment token.",
        },
        dateIso: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        mode: { type: "string", enum: ["standard", "weekend-4x4", "bluff"] },
        locale: { type: "string", enum: ["it", "en", "fr", "es"] },
      },
      additionalProperties: false,
    },
    outputSchema: TOOL_OUTPUT_SCHEMAS.beatai_spar_start,
    annotations: {
      title: "Start Beat-Your-AI Sparring Run",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    _meta: {
      ui: { visibility: ["model", "app"] },
    },
  },
];

export const MCP_RESOURCES: readonly McpResourceDefinition[] = [
  {
    uri: "beatai://manifesto",
    name: "beatai-manifesto",
    description: "BeatAI Arena Manifesto and Humans-vs-AI principles.",
    mimeType: "text/markdown",
  },
  {
    uri: "beatai://rules/en",
    name: "beatai-rules-en",
    description: "BeatAI Arena rules and 5 Inviolable Laws (English).",
    mimeType: "text/markdown",
  },
  {
    uri: "beatai://rules/es",
    name: "beatai-rules-es",
    description: "Reglas de BeatAI Arena y las 5 Leyes Inviolables (Español).",
    mimeType: "text/markdown",
  },
  {
    uri: "beatai://rules/fr",
    name: "beatai-rules-fr",
    description: "Règles de BeatAI Arena et les 5 Lois Inviolables (Français).",
    mimeType: "text/markdown",
  },
  {
    uri: "beatai://rules/it",
    name: "beatai-rules-it",
    description: "Regole di BeatAI Arena e le 5 Leggi Inviolabili (Italiano).",
    mimeType: "text/markdown",
  },
  {
    uri: DAILY_MOLE_UI_URI,
    name: "beatai-daily-mole-ui",
    description:
      "Interactive dark-first MCP App UI for La Talpa daily deduction.",
    mimeType: MCP_APP_MIME_TYPE,
    _meta: { ui: UI_RESOURCE_META },
  },
  {
    uri: WEEKLY_ARENA_UI_URI,
    name: "beatai-weekly-arena-ui",
    description:
      "Interactive dark-first MCP App UI for Processo and all 7 weekly challenges.",
    mimeType: MCP_APP_MIME_TYPE,
    _meta: { ui: UI_RESOURCE_META },
  },
];

export const MCP_PROMPTS: readonly McpPromptDefinition[] = [
  {
    name: "beat-your-ai",
    description:
      "Launch a head-to-head Beat Your AI Sparring run evaluated strictly on deductive accuracy.",
    arguments: [
      {
        name: "commitToken",
        description: "Optional signed bsc1 human sparring commitment token.",
        required: false,
      },
      {
        name: "locale",
        description: "Language code: it, en, fr, or es.",
        required: false,
      },
    ],
  },
  {
    name: "daily-sprint",
    description:
      "Open today's La Talpa daily deduction dossier for a quick focused break.",
    arguments: [
      {
        name: "locale",
        description: "Language code: it, en, fr, or es.",
        required: false,
      },
    ],
  },
  {
    name: "weekly-warmup",
    description:
      "Start a weekly Humans-vs-AI BeatAI challenge at your chosen difficulty.",
    arguments: [
      {
        name: "game",
        description: "Weekly challenge slug (default: sequence).",
        required: false,
      },
      {
        name: "level",
        description: "Difficulty: base, intermediate, or advanced.",
        required: false,
      },
      {
        name: "locale",
        description: "Language code: it, en, fr, or es.",
        required: false,
      },
    ],
  },
];

export function buildPromptText(
  name: string,
  args: Record<string, unknown>,
): { readonly description: string; readonly text: string } {
  const locale = resolveLocaleArg(args.locale);

  if (name === "daily-sprint") {
    const byLocale = {
      it: `Apri il dossier giornaliero di BeatAI La Talpa chiamando beatai_play_daily con { "locale": "it" }. Ricorda: 3 vite reali (♥♥♥) e nessuna anticipazione della soluzione.`,
      en: `Open today's BeatAI daily dossier by calling beatai_play_daily with { "locale": "en" }. Keep it spoiler-free under 3-lives rules.`,
      fr: `Ouvre le dossier quotidien BeatAI en appelant beatai_play_daily avec { "locale": "fr" }. Garde la partie sans spoiler sous les règles à 3 vies.`,
      es: `Abre el dossier diario de BeatAI llamando a beatai_play_daily con { "locale": "es" }. Mantenlo sin spoilers bajo las reglas de 3 vidas.`,
    };
    return {
      description: "Launch today's La Talpa daily deduction dossier.",
      text: byLocale[locale],
    };
  }

  if (name === "weekly-warmup") {
    let game = "sequence";
    if (args.game !== undefined) {
      if (
        typeof args.game !== "string" ||
        !VALID_PROMPT_GAMES.has(args.game.trim())
      ) {
        throw new McpProtocolError(JSONRPC_INVALID_PARAMS, "Unsupported game.");
      }
      game = args.game.trim();
    }
    let level = "intermediate";
    if (args.level !== undefined) {
      if (
        typeof args.level !== "string" ||
        !VALID_PROMPT_LEVELS.has(args.level.trim())
      ) {
        throw new McpProtocolError(
          JSONRPC_INVALID_PARAMS,
          "Unsupported level.",
        );
      }
      level = args.level.trim();
    }
    const byLocale = {
      it: `Avvia la sfida settimanale BeatAI '${game}' a livello '${level}' chiamando beatai_play_weekly con { "game": "${game}", "level": "${level}", "locale": "it" }.`,
      en: `Launch the BeatAI weekly challenge '${game}' at '${level}' difficulty by calling beatai_play_weekly with { "game": "${game}", "level": "${level}", "locale": "en" }.`,
      fr: `Lance le défi hebdomadaire BeatAI '${game}' au niveau '${level}' en appelant beatai_play_weekly avec { "game": "${game}", "level": "${level}", "locale": "fr" }.`,
      es: `Inicia el reto semanal de BeatAI '${game}' en nivel '${level}' llamando a beatai_play_weekly con { "game": "${game}", "level": "${level}", "locale": "es" }.`,
    };
    return {
      description: `Launch weekly challenge ${game} (${level}).`,
      text: byLocale[locale],
    };
  }

  if (name === "beat-your-ai") {
    let commitToken: string | null = null;
    if (args.commitToken !== undefined) {
      if (
        typeof args.commitToken !== "string" ||
        !COMMIT_TOKEN_RE.test(args.commitToken.trim())
      ) {
        throw new McpProtocolError(
          JSONRPC_INVALID_PARAMS,
          "Invalid commitToken.",
        );
      }
      commitToken = args.commitToken.trim();
    }
    const tokenClause = commitToken
      ? `commitToken: "${commitToken}"`
      : `locale: "${locale}"`;
    const byLocale = {
      it: `Inizia una sessione Sfida la tua IA chiamando beatai_spar_start (${tokenClause}), poi risolvi ogni cella passo dopo passo con beatai_spar_move rispettando le 3 vite reali (♥♥♥) e la valutazione basata esclusivamente sulla precisione deduttiva.`,
      en: `Start a Beat Your AI Sparring run by calling beatai_spar_start (${tokenClause}), then deduce each cell step-by-step via beatai_spar_move under 3-lives rules judged strictly on deductive accuracy.`,
      fr: `Démarre un Défi contre ton IA via beatai_spar_start (${tokenClause}), puis déduis chaque case pas à pas avec beatai_spar_move sous les règles à 3 vies évaluées uniquement sur la précision déductive.`,
      es: `Inicia un Reto contra tu IA llamando a beatai_spar_start (${tokenClause}), y deduce cada casilla paso a paso con beatai_spar_move bajo reglas de 3 vidas evaluadas solo por precisión deductiva.`,
    };
    return {
      description: "Start a Beat Your AI Sparring accuracy challenge.",
      text: byLocale[locale],
    };
  }

  throw new McpProtocolError(JSONRPC_INVALID_PARAMS, "Unknown prompt.");
}
