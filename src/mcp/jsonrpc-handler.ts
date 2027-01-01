import type { BridgeClientOptions } from "../bridge/types.ts";
import { resolveLocaleArg } from "../sparring/daily-render.ts";
import {
  MCP_APP_MIME_TYPE,
  UI_RESOURCE_META,
  readAppUiResource,
} from "./apps-ui.ts";
import {
  applyDailyHint,
  applyDailyMove,
  applySparringMove,
  applyWeeklyAction,
  buildArenaCatalog,
  buildArenaScoreboard,
  readMarkdownResource,
  startDailySession,
  startSparringSession,
  startTrialSession,
  startWeeklySession,
} from "./arena-service.ts";
import {
  MCP_PROMPTS,
  MCP_RESOURCES,
  MCP_TOOLS,
  buildPromptText,
} from "./manifest-catalog.ts";
import {
  JSONRPC_INTERNAL_ERROR,
  JSONRPC_INVALID_PARAMS,
  JSONRPC_INVALID_REQUEST,
  JSONRPC_METHOD_NOT_FOUND,
  MCP_DEFAULT_LEGACY_VERSION,
  MCP_HEADER_MISMATCH_ERROR,
  MCP_LEGACY_COMPAT_VERSIONS,
  MCP_MODERN_VERSION,
  MCP_SUPPORTED_VERSIONS,
  MCP_UI_EXTENSION_ID,
  MCP_UNSUPPORTED_PROTOCOL_ERROR,
  McpProtocolError,
  SERVER_INFO,
  type JsonRpcId,
  type JsonRpcResponse,
  type McpAcceptedVersion,
  type McpToolCallResult,
} from "./protocol-types.ts";

export { MCP_PROMPTS, MCP_RESOURCES, MCP_TOOLS };

const EXACT_ALLOWED_ORIGINS = new Set<string>([
  "https://beat-ai.xyz",
  "https://www.beat-ai.xyz",
  "https://claude.ai",
  "https://chatgpt.com",
  "https://chat.openai.com",
  "https://antigravity.google",
  "https://gemini.google.com",
]);

const BASE64_SENTINEL_RE = /^=\?base64\?([A-Za-z0-9+/]+={0,2})\?=$/;
const VSCODE_WEBVIEW_ORIGIN_RE = /^vscode-webview:\/\/[a-z0-9._-]+$/i;
const SUBDOMAIN_PREFIX_RE =
  /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/i;
const UTF8_FATAL_DECODER = new TextDecoder("utf-8", { fatal: true });

function hasInvalidHeaderChar(raw: string): boolean {
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (
      (code >= 0x00 && code <= 0x08) ||
      (code >= 0x0a && code <= 0x1f) ||
      code === 0x7f
    ) {
      return true;
    }
  }
  return false;
}

function hasValidSubdomainPrefix(hostname: string, suffix: string): boolean {
  if (!hostname.endsWith(suffix) || hostname.length <= suffix.length) {
    return false;
  }
  const prefix = hostname.slice(0, hostname.length - suffix.length);
  return SUBDOMAIN_PREFIX_RE.test(prefix);
}

const SERVER_INSTRUCTIONS =
  'Stateless zero-PII Humans-vs-AI logic & deduction games in IT/EN/FR/ES (no accounts, no data stored, zero DB writes). Start with beatai_catalog or launch directly: beatai_play_daily (La Talpa 3x4/4x4/Bluff, 3 lives), beatai_play_trial (60s Processo real-vs-AI-fake), beatai_play_weekly (7 games), or beatai_scoreboard (Season 1 standings). Interactive moves use app-only MCP Apps tools (visibility: ["app"]) to keep boards spoiler-free. For head-to-head Beat Your AI Sparring, call beatai_spar_start and beatai_spar_move strictly from revealed clues (scored on accuracy only, never timer speed).';

export function isAllowedOrigin(origin: string | null): boolean {
  if (origin === null || origin === "") return true;
  if (hasInvalidHeaderChar(origin)) return false;
  if (origin === "null") return true;
  if (EXACT_ALLOWED_ORIGINS.has(origin)) return true;

  if (origin.toLowerCase().startsWith("vscode-webview:")) {
    return VSCODE_WEBVIEW_ORIGIN_RE.test(origin);
  }

  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }

  if (
    parsed.username !== "" ||
    parsed.password !== "" ||
    parsed.pathname !== "/" ||
    parsed.search !== "" ||
    parsed.hash !== "" ||
    parsed.origin !== origin
  ) {
    return false;
  }

  if (
    parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
  ) {
    return true;
  }
  if (
    parsed.protocol === "https:" &&
    (hasValidSubdomainPrefix(parsed.hostname, ".claudemcpcontent.com") ||
      hasValidSubdomainPrefix(parsed.hostname, ".oaiusercontent.com"))
  ) {
    return true;
  }
  return false;
}

export function buildMcpCorsHeaders(
  origin: string | null,
): Record<string, string> {
  const allowOrigin =
    origin && origin !== "null" && isAllowedOrigin(origin) ? origin : "*";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Mcp-Method, Mcp-Name",
    "Access-Control-Expose-Headers": "Mcp-Session-Id, Mcp-Protocol-Version",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function decodeMcpHeaderValue(
  raw: string,
): { readonly ok: true; readonly value: string } | { readonly ok: false } {
  if (hasInvalidHeaderChar(raw)) return { ok: false };
  if (raw.startsWith("=?base64?") || raw.endsWith("?=")) {
    const match = BASE64_SENTINEL_RE.exec(raw);
    if (!match) return { ok: false };
    const b64 = match[1];
    if (b64.length % 4 !== 0) return { ok: false };
    const buf = Buffer.from(b64, "base64");
    if (buf.toString("base64") !== b64) {
      return { ok: false };
    }
    let decoded: string;
    try {
      decoded = UTF8_FATAL_DECODER.decode(buf);
    } catch {
      return { ok: false };
    }
    if (hasInvalidHeaderChar(decoded)) {
      return { ok: false };
    }
    return { ok: true, value: decoded };
  }
  return { ok: true, value: raw };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isLegacyCompatVersion(version: string): boolean {
  return (MCP_LEGACY_COMPAT_VERSIONS as readonly string[]).includes(version);
}

function isAcceptedVersion(version: string): version is McpAcceptedVersion {
  return version === MCP_MODERN_VERSION || isLegacyCompatVersion(version);
}

function extractSafeId(body: unknown): JsonRpcId {
  if (!isRecord(body)) return null;
  const id = body.id;
  if (typeof id === "string" || typeof id === "number" || id === null) {
    return id;
  }
  return null;
}

function formatToolResult(res: {
  structuredContent: Record<string, unknown>;
  text: string;
}): McpToolCallResult {
  return {
    content: [{ type: "text", text: res.text }],
    structuredContent: res.structuredContent,
    isError: false,
  };
}

export type McpHandlerOptions = BridgeClientOptions & {
  readonly secret?: string;
  readonly nowMs?: number;
};

export type McpDispatchResult = {
  readonly httpStatus: number;
  readonly body: JsonRpcResponse | null;
  readonly headers: Record<string, string>;
};

function makeErrorResponse(
  id: JsonRpcId,
  code: number,
  message: string,
  httpStatus: number,
  protocolVersion: string,
  data?: unknown,
): McpDispatchResult {
  return {
    httpStatus,
    body: {
      jsonrpc: "2.0",
      id,
      error: {
        code,
        message,
        ...(data !== undefined ? { data } : {}),
      },
    },
    headers: {
      "Mcp-Protocol-Version": protocolVersion,
      "Cache-Control": "no-store",
    },
  };
}

export async function handleMcpJsonRpc(
  rawBody: unknown,
  rawHeaders: Record<string, string | undefined>,
  options?: McpHandlerOptions,
): Promise<McpDispatchResult> {
  const headers: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(rawHeaders)) {
    headers[k.toLowerCase()] = v;
  }

  if (
    !isRecord(rawBody) ||
    rawBody.jsonrpc !== "2.0" ||
    typeof rawBody.method !== "string" ||
    rawBody.method.length === 0 ||
    ("id" in rawBody &&
      rawBody.id !== undefined &&
      rawBody.id !== null &&
      typeof rawBody.id !== "string" &&
      typeof rawBody.id !== "number")
  ) {
    return makeErrorResponse(
      extractSafeId(rawBody),
      JSONRPC_INVALID_REQUEST,
      "Invalid Request",
      400,
      MCP_DEFAULT_LEGACY_VERSION,
    );
  }

  const method = rawBody.method;
  const isNotification = !("id" in rawBody) || rawBody.id === undefined;
  const id: JsonRpcId = isNotification ? null : (rawBody.id as JsonRpcId);
  const params = isRecord(rawBody.params) ? rawBody.params : {};
  const meta = isRecord(params._meta) ? params._meta : {};

  const headerVersionRaw = headers["mcp-protocol-version"];
  if (
    headerVersionRaw !== undefined &&
    hasInvalidHeaderChar(headerVersionRaw)
  ) {
    return makeErrorResponse(
      id,
      MCP_HEADER_MISMATCH_ERROR,
      "Invalid characters in MCP-Protocol-Version header.",
      400,
      MCP_DEFAULT_LEGACY_VERSION,
    );
  }
  const headerVersion = headerVersionRaw?.trim();
  const metaVersion =
    typeof meta["io.modelcontextprotocol/protocolVersion"] === "string"
      ? (meta["io.modelcontextprotocol/protocolVersion"] as string)
      : undefined;
  const initVersion =
    method === "initialize" && typeof params.protocolVersion === "string"
      ? params.protocolVersion
      : undefined;

  if (initVersion !== undefined && !isAcceptedVersion(initVersion)) {
    return makeErrorResponse(
      id,
      MCP_UNSUPPORTED_PROTOCOL_ERROR,
      "Unsupported protocol version",
      400,
      MCP_MODERN_VERSION,
      {
        supported: [...MCP_SUPPORTED_VERSIONS],
        requested: initVersion,
      },
    );
  }

  if (
    headerVersion !== undefined &&
    metaVersion !== undefined &&
    headerVersion !== metaVersion
  ) {
    return makeErrorResponse(
      id,
      MCP_HEADER_MISMATCH_ERROR,
      "Header mismatch: MCP-Protocol-Version does not match params._meta protocolVersion.",
      400,
      MCP_DEFAULT_LEGACY_VERSION,
    );
  }

  if (
    initVersion !== undefined &&
    headerVersion !== undefined &&
    headerVersion !== initVersion
  ) {
    return makeErrorResponse(
      id,
      MCP_HEADER_MISMATCH_ERROR,
      "Header mismatch: MCP-Protocol-Version does not match initialize params.protocolVersion.",
      400,
      MCP_DEFAULT_LEGACY_VERSION,
    );
  }

  if (
    initVersion !== undefined &&
    metaVersion !== undefined &&
    metaVersion !== initVersion
  ) {
    return makeErrorResponse(
      id,
      MCP_HEADER_MISMATCH_ERROR,
      "Header mismatch: params._meta protocolVersion does not match initialize params.protocolVersion.",
      400,
      MCP_DEFAULT_LEGACY_VERSION,
    );
  }

  const requestedVersion = initVersion ?? headerVersion ?? metaVersion;
  if (requestedVersion !== undefined && !isAcceptedVersion(requestedVersion)) {
    return makeErrorResponse(
      id,
      MCP_UNSUPPORTED_PROTOCOL_ERROR,
      "Unsupported protocol version",
      400,
      MCP_MODERN_VERSION,
      {
        supported: [...MCP_SUPPORTED_VERSIONS],
        requested: requestedVersion,
      },
    );
  }

  if (
    method === "server/discover" &&
    ((headerVersion !== undefined && isLegacyCompatVersion(headerVersion)) ||
      (metaVersion !== undefined && isLegacyCompatVersion(metaVersion)))
  ) {
    return makeErrorResponse(
      id,
      MCP_UNSUPPORTED_PROTOCOL_ERROR,
      "Method 'server/discover' requires modern protocol version '2026-07-28'.",
      400,
      MCP_MODERN_VERSION,
      { supported: [...MCP_SUPPORTED_VERSIONS] },
    );
  }

  const isModern =
    requestedVersion === MCP_MODERN_VERSION || method === "server/discover";
  const isLegacy2024 = requestedVersion === "2024-11-05";
  const negotiatedVersion: McpAcceptedVersion =
    requestedVersion ??
    (isModern ? MCP_MODERN_VERSION : MCP_DEFAULT_LEGACY_VERSION);

  const rawMcpMethod = headers["mcp-method"];
  if (rawMcpMethod !== undefined) {
    if (hasInvalidHeaderChar(rawMcpMethod) || rawMcpMethod !== method) {
      return makeErrorResponse(
        id,
        MCP_HEADER_MISMATCH_ERROR,
        "Header mismatch: Mcp-Method does not match body method.",
        400,
        negotiatedVersion,
      );
    }
  }

  const rawMcpName = headers["mcp-name"];
  if (rawMcpName !== undefined) {
    const decoded = decodeMcpHeaderValue(rawMcpName);
    if (!decoded.ok) {
      return makeErrorResponse(
        id,
        MCP_HEADER_MISMATCH_ERROR,
        "Invalid Mcp-Name header encoding.",
        400,
        negotiatedVersion,
      );
    }
    const expectedName =
      method === "tools/call" || method === "prompts/get"
        ? typeof params.name === "string"
          ? params.name
          : null
        : method === "resources/read"
          ? typeof params.uri === "string"
            ? params.uri
            : null
          : null;
    if (expectedName === null || decoded.value !== expectedName) {
      return makeErrorResponse(
        id,
        MCP_HEADER_MISMATCH_ERROR,
        "Header mismatch: Mcp-Name does not match body target.",
        400,
        negotiatedVersion,
      );
    }
  }

  if (isNotification) {
    return {
      httpStatus: 202,
      body: null,
      headers: {
        "Mcp-Protocol-Version": negotiatedVersion,
        "Cache-Control": "no-store",
      },
    };
  }

  const capabilities = {
    tools: {},
    resources: {},
    prompts: {},
    extensions: {
      [MCP_UI_EXTENSION_ID]: {
        mimeTypes: [MCP_APP_MIME_TYPE],
      },
    },
  };

  try {
    let result: unknown;

    switch (method) {
      case "server/discover": {
        result = {
          protocolVersion: MCP_MODERN_VERSION,
          supportedVersions: [...MCP_SUPPORTED_VERSIONS],
          serverInfo: SERVER_INFO,
          capabilities,
          instructions: SERVER_INSTRUCTIONS,
          ttlMs: 300_000,
          cacheScope: "public",
          _meta: {
            "io.modelcontextprotocol/serverInfo": SERVER_INFO,
          },
        };
        break;
      }

      case "initialize": {
        result = {
          protocolVersion: negotiatedVersion,
          serverInfo: SERVER_INFO,
          capabilities,
          instructions: SERVER_INSTRUCTIONS,
        };
        break;
      }

      case "ping": {
        result = {};
        break;
      }

      case "tools/list": {
        result = isLegacy2024
          ? { tools: MCP_TOOLS }
          : {
              tools: MCP_TOOLS,
              ttlMs: 300_000,
              cacheScope: "public",
            };
        break;
      }

      case "tools/call": {
        if (typeof params.name !== "string" || params.name.length === 0) {
          throw new McpProtocolError(
            JSONRPC_INVALID_PARAMS,
            "tools/call requires a non-empty string params.name.",
          );
        }
        const toolArgs = isRecord(params.arguments) ? params.arguments : {};
        result = await dispatchToolCall(params.name, toolArgs, options);
        break;
      }

      case "resources/list": {
        result = isLegacy2024
          ? { resources: MCP_RESOURCES }
          : {
              resources: MCP_RESOURCES,
              ttlMs: 3_600_000,
              cacheScope: "public",
            };
        break;
      }

      case "resources/read": {
        if (typeof params.uri !== "string" || params.uri.length === 0) {
          throw new McpProtocolError(
            JSONRPC_INVALID_PARAMS,
            "resources/read requires a string params.uri.",
          );
        }
        const uiHtml = readAppUiResource(params.uri);
        if (uiHtml !== null) {
          result = isLegacy2024
            ? {
                contents: [
                  {
                    uri: params.uri,
                    mimeType: MCP_APP_MIME_TYPE,
                    text: uiHtml,
                    _meta: { ui: UI_RESOURCE_META },
                  },
                ],
              }
            : {
                contents: [
                  {
                    uri: params.uri,
                    mimeType: MCP_APP_MIME_TYPE,
                    text: uiHtml,
                    _meta: { ui: UI_RESOURCE_META },
                  },
                ],
                ttlMs: 3_600_000,
                cacheScope: "public",
              };
          break;
        }
        const markdown = readMarkdownResource(params.uri);
        if (markdown !== null) {
          result = isLegacy2024
            ? {
                contents: [
                  {
                    uri: params.uri,
                    mimeType: "text/markdown",
                    text: markdown,
                  },
                ],
              }
            : {
                contents: [
                  {
                    uri: params.uri,
                    mimeType: "text/markdown",
                    text: markdown,
                  },
                ],
                ttlMs: 3_600_000,
                cacheScope: "public",
              };
          break;
        }
        throw new McpProtocolError(
          JSONRPC_INVALID_PARAMS,
          "Resource not found.",
        );
      }

      case "prompts/list": {
        result = isLegacy2024
          ? { prompts: MCP_PROMPTS }
          : {
              prompts: MCP_PROMPTS,
              ttlMs: 300_000,
              cacheScope: "public",
            };
        break;
      }

      case "prompts/get": {
        if (typeof params.name !== "string" || params.name.length === 0) {
          throw new McpProtocolError(
            JSONRPC_INVALID_PARAMS,
            "prompts/get requires a string params.name.",
          );
        }
        const promptArgs = isRecord(params.arguments) ? params.arguments : {};
        const prompt = buildPromptText(params.name, promptArgs);
        result = {
          description: prompt.description,
          messages: [
            {
              role: "user",
              content: { type: "text", text: prompt.text },
            },
          ],
        };
        break;
      }

      default: {
        return makeErrorResponse(
          id,
          JSONRPC_METHOD_NOT_FOUND,
          "Method not found.",
          isModern ? 404 : 200,
          negotiatedVersion,
        );
      }
    }

    return {
      httpStatus: 200,
      body: {
        jsonrpc: "2.0",
        id,
        result,
      },
      headers: {
        "Mcp-Protocol-Version": negotiatedVersion,
        "Cache-Control": "no-store",
      },
    };
  } catch (error) {
    if (error instanceof McpProtocolError) {
      return makeErrorResponse(
        id,
        error.code,
        error.message,
        error.httpStatus,
        negotiatedVersion,
        error.data,
      );
    }
    return makeErrorResponse(
      id,
      JSONRPC_INTERNAL_ERROR,
      "Internal server error",
      200,
      negotiatedVersion,
    );
  }
}

async function dispatchToolCall(
  name: string,
  args: Record<string, unknown>,
  options?: McpHandlerOptions,
): Promise<McpToolCallResult> {
  switch (name) {
    case "beatai_catalog": {
      const locale = resolveLocaleArg(args.locale);
      const catalog = await buildArenaCatalog(locale, options);
      const text = [
        `BeatAI Arena (${catalog.locale}) · ${catalog.romeDateIso} · ${catalog.season.badgeCode}`,
        `Daily: ${catalog.daily.title} ${catalog.daily.issueCode} (${catalog.daily.mode})`,
        `Weekly: ${catalog.weekly.map((w) => w.game).join(", ")}`,
        `Trial: ${catalog.trial.map((c) => c.id).join(", ")}`,
        `Web: ${catalog.webUrl}`,
      ].join("\n");
      return formatToolResult({
        structuredContent: catalog as unknown as Record<string, unknown>,
        text,
      });
    }

    case "beatai_scoreboard": {
      const locale = resolveLocaleArg(args.locale);
      const board = await buildArenaScoreboard(locale, options);
      const text = [
        `BeatAI Scoreboard (${board.season.badgeCode}, ${board.source})`,
        `Humans: ${board.totals.humanPoints} pt (${board.totals.humanWins} wins) vs AI: ${board.totals.aiPoints} pt (${board.totals.aiWins} wins)`,
        `Web: ${board.webUrl}`,
      ].join("\n");
      return formatToolResult({
        structuredContent: board as unknown as Record<string, unknown>,
        text,
      });
    }

    case "beatai_play_daily":
      return formatToolResult(startDailySession(args, options));

    case "beatai_app_daily_move":
      return formatToolResult(applyDailyMove(args, options));

    case "beatai_app_daily_hint":
      return formatToolResult(applyDailyHint(args, options));

    case "beatai_play_trial":
      return formatToolResult(startTrialSession(args, options));

    case "beatai_play_weekly":
      return formatToolResult(startWeeklySession(args, options));

    case "beatai_app_weekly_action":
      return formatToolResult(await applyWeeklyAction(args, options));

    case "beatai_spar_start":
      return formatToolResult(startSparringSession(args, options));

    case "beatai_spar_move":
      return formatToolResult(applySparringMove(args, options));

    default:
      throw new McpProtocolError(JSONRPC_INVALID_PARAMS, "Unknown tool.");
  }
}
