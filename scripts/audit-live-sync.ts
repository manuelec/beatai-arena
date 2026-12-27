/**
 * Live Endpoint & Engine Parity Sync Auditor for BeatAI Arena.
 *
 * Verifies that the live BeatAI deployment (`https://beat-ai.xyz` or `--base-url`)
 * matches the open-source BeatAI Arena MCP tool catalog, discovery cards,
 * unauthenticated OAuth-404 posture, and all 16 La Talpa parity vectors.
 *
 * Usage:
 *   npm run audit:live-sync
 *   node scripts/audit-live-sync.ts --base-url http://127.0.0.1:3000 --json
 *   node scripts/audit-live-sync.ts --summary-file "$GITHUB_STEP_SUMMARY"
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  formatClue,
  generateDailyPuzzle,
  verifyDailyPuzzle,
  type DailyLocale,
  type DailyMode,
} from "../src/engines/daily-deduction/index.ts";
import { MCP_TOOLS } from "../src/mcp/manifest-catalog.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO_ROOT = path.resolve(__dirname, "..");

export const DEFAULT_LIVE_URL = "https://beat-ai.xyz";

export type LiveSyncCheckResult = {
  readonly id: string;
  readonly method: "GET" | "POST" | "LOCAL";
  readonly target: string;
  readonly ok: boolean;
  readonly status: number | null;
  readonly detail: string;
};

export type LiveSyncAuditReport = {
  readonly ok: boolean;
  readonly baseUrl: string;
  readonly checkedAt: string;
  readonly durationMs: number;
  readonly checks: readonly LiveSyncCheckResult[];
  readonly parityVectorsChecked: number;
  readonly errors: readonly string[];
};

export type LiveSyncCliArgs = {
  readonly baseUrl: string;
  readonly summaryFile?: string;
  readonly json: boolean;
};

export type RunLiveSyncOptions = {
  readonly baseUrl?: string;
  readonly repoRoot?: string;
  readonly fetchFn?: typeof fetch;
  readonly timeoutMs?: number;
  readonly now?: () => Date;
};

type ParityVector = {
  readonly dateIso: string;
  readonly mode: DailyMode;
  readonly locale: DailyLocale;
  readonly seed: string;
  readonly issueCode: string;
  readonly gridWidth: number;
  readonly gridHeight: number;
  readonly truthRule: "always-true" | "mole-lies";
  readonly totalMoles: number;
  readonly identitiesSha256: string;
  readonly callsignsSha256: string;
  readonly clueSpecsSha256: string;
  readonly initialRevealed: readonly number[];
  readonly openingFocusCell: number;
  readonly clueCount: number;
  readonly deductionWaveCount: number;
  readonly synergyStepCount: number;
  readonly allClueStatementsSha256: string;
  readonly initialPublicClues: readonly {
    readonly cellIndex: number;
    readonly callsign: string;
    readonly identity: "agent" | "mole";
    readonly kind: string;
    readonly shortText: string;
    readonly fullText: string;
    readonly scopeLabel: string;
    readonly scopeCells: readonly number[];
  }[];
};

function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  const parsed = new URL(trimmed);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol in base URL: ${parsed.protocol}`);
  }
  return parsed.toString().replace(/\/+$/, "");
}

function sha256Json(value: unknown): string {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(value))
    .digest("hex");
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

export function parseLiveSyncArgs(
  argv: readonly string[],
  env: Record<string, string | undefined> = process.env,
): LiveSyncCliArgs {
  let baseUrl = env.BEATAI_LIVE_URL?.trim() || DEFAULT_LIVE_URL;
  let summaryFile: string | undefined;
  let json = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--base-url") {
      const val = argv[i + 1];
      if (!val || val.startsWith("--")) {
        throw new Error("Missing value after --base-url.");
      }
      baseUrl = val;
      i += 1;
    } else if (arg === "--summary-file") {
      const val = argv[i + 1];
      if (!val || val.startsWith("--")) {
        throw new Error("Missing value after --summary-file.");
      }
      summaryFile = val;
      i += 1;
    } else if (arg === "--json") {
      json = true;
    } else {
      throw new Error(`Unknown argument "${arg}".`);
    }
  }

  return {
    baseUrl: normalizeBaseUrl(baseUrl),
    summaryFile,
    json,
  };
}

async function fetchJsonEndpoint(
  fetchFn: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<{ status: number; json: unknown; rawText: string }> {
  const res = await fetchFn(url, {
    ...init,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const rawText = await res.text();
  let json: unknown = null;
  if (rawText.trim().length > 0) {
    try {
      json = JSON.parse(rawText) as unknown;
    } catch {
      json = null;
    }
  }
  return { status: res.status, json, rawText };
}

export function verifyLocalParityVectors(repoRoot: string): {
  ok: boolean;
  count: number;
  detail: string;
} {
  const vectorsPath = path.join(repoRoot, "tests", "parity-vectors.json");
  if (!fs.existsSync(vectorsPath)) {
    return {
      ok: false,
      count: 0,
      detail: `Missing parity-vectors.json at ${vectorsPath}`,
    };
  }

  const parsed = JSON.parse(fs.readFileSync(vectorsPath, "utf8")) as {
    schemaVersion?: string;
    vectors?: ParityVector[];
  };
  const vectors = parsed.vectors ?? [];
  if (parsed.schemaVersion !== "1.0" || vectors.length !== 16) {
    return {
      ok: false,
      count: vectors.length,
      detail: `Expected 16 parity vectors (schemaVersion 1.0), found ${vectors.length}`,
    };
  }

  for (const vec of vectors) {
    const puzzle = generateDailyPuzzle(vec.dateIso, vec.mode);
    const verification = verifyDailyPuzzle(puzzle);
    if (!verification.valid) {
      return {
        ok: false,
        count: vectors.length,
        detail: `Invalid puzzle for ${vec.dateIso}/${vec.mode}`,
      };
    }
    const moleCount = puzzle.identities.filter((id) => id === "mole").length;
    if (
      puzzle.seedKey !== vec.seed ||
      puzzle.issueCode !== vec.issueCode ||
      puzzle.cols !== vec.gridWidth ||
      puzzle.rows !== vec.gridHeight ||
      puzzle.truthRule !== vec.truthRule ||
      moleCount !== vec.totalMoles ||
      sha256Json(puzzle.identities) !== vec.identitiesSha256 ||
      sha256Json(puzzle.callsigns) !== vec.callsignsSha256 ||
      sha256Json(puzzle.clues) !== vec.clueSpecsSha256 ||
      JSON.stringify(puzzle.initialRevealed) !==
        JSON.stringify(vec.initialRevealed) ||
      puzzle.openingFocusCell !== vec.openingFocusCell ||
      puzzle.clues.length !== vec.clueCount ||
      puzzle.deductionWaves.length !== vec.deductionWaveCount ||
      puzzle.synergyStepCount !== vec.synergyStepCount
    ) {
      return {
        ok: false,
        count: vectors.length,
        detail: `Structural parity mismatch on ${vec.dateIso}/${vec.mode}/${vec.locale}`,
      };
    }

    const formatted = puzzle.clues.map((clue) =>
      formatClue(clue, puzzle.cols, puzzle.rows, vec.locale, puzzle.callsigns),
    );
    if (sha256Json(formatted) !== vec.allClueStatementsSha256) {
      return {
        ok: false,
        count: vectors.length,
        detail: `Clue statements hash mismatch on ${vec.dateIso}/${vec.mode}/${vec.locale}`,
      };
    }

    const publicClues = puzzle.initialRevealed.map((cellIndex) => ({
      cellIndex,
      callsign: puzzle.callsigns[cellIndex],
      identity: puzzle.identities[cellIndex],
      kind: puzzle.clues[cellIndex].kind,
      shortText: formatted[cellIndex].shortText,
      fullText: formatted[cellIndex].fullText,
      scopeLabel: formatted[cellIndex].scopeLabel,
      scopeCells: [...formatted[cellIndex].scopeCells],
    }));
    if (
      JSON.stringify(publicClues) !== JSON.stringify(vec.initialPublicClues)
    ) {
      return {
        ok: false,
        count: vectors.length,
        detail: `Initial public clues mismatch on ${vec.dateIso}/${vec.mode}/${vec.locale}`,
      };
    }
  }

  return {
    ok: true,
    count: vectors.length,
    detail: "16/16 parity vectors verified bit-for-bit",
  };
}

export async function runLiveSyncAudit(
  options: RunLiveSyncOptions = {},
): Promise<LiveSyncAuditReport> {
  const nowFn = options.now ?? (() => new Date());
  const started = nowFn();
  const baseUrl = normalizeBaseUrl(options.baseUrl ?? DEFAULT_LIVE_URL);
  const repoRoot = options.repoRoot ?? DEFAULT_REPO_ROOT;
  const fetchFn = options.fetchFn ?? globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? 15_000;

  const checks: LiveSyncCheckResult[] = [];
  const errors: string[] = [];

  const record = (check: LiveSyncCheckResult) => {
    checks.push(check);
    if (!check.ok) {
      errors.push(
        `[${check.id}] ${check.method} ${check.target}: ${check.detail}`,
      );
    }
  };

  // 1. GET /api/arena/catalog?locale=en
  try {
    const { status, json } = await fetchJsonEndpoint(
      fetchFn,
      `${baseUrl}/api/arena/catalog?locale=en`,
      { method: "GET" },
      timeoutMs,
    );
    const valid =
      status === 200 &&
      isRecord(json) &&
      json.schemaVersion === "1.0" &&
      Array.isArray(json.weekly) &&
      json.weekly.length === 7 &&
      Array.isArray(json.trial) &&
      json.trial.length >= 3 &&
      isRecord(json.daily) &&
      typeof json.daily.dateIso === "string" &&
      json.daily.dateIso.length > 0;
    record({
      id: "arena-catalog",
      method: "GET",
      target: "/api/arena/catalog?locale=en",
      ok: valid,
      status,
      detail: valid
        ? "schemaVersion=1.0, 7 weekly, >=3 trial, daily.dateIso present"
        : `Unexpected status=${status} or catalog schema mismatch`,
    });
  } catch (err) {
    record({
      id: "arena-catalog",
      method: "GET",
      target: "/api/arena/catalog?locale=en",
      ok: false,
      status: null,
      detail: err instanceof Error ? err.message : String(err),
    });
  }

  // 2. GET /api/mcp/server-card
  try {
    const { status, json } = await fetchJsonEndpoint(
      fetchFn,
      `${baseUrl}/api/mcp/server-card`,
      { method: "GET" },
      timeoutMs,
    );
    const remotes =
      isRecord(json) && Array.isArray(json.remotes) ? json.remotes : [];
    const firstRemote = isRecord(remotes[0]) ? remotes[0] : null;
    const valid =
      status === 200 &&
      isRecord(json) &&
      json.name === "xyz.beat-ai/arena" &&
      firstRemote?.url === "https://beat-ai.xyz/api/mcp";
    record({
      id: "mcp-server-card",
      method: "GET",
      target: "/api/mcp/server-card",
      ok: valid,
      status,
      detail: valid
        ? "name=xyz.beat-ai/arena, remotes[0].url=https://beat-ai.xyz/api/mcp"
        : `Unexpected status=${status} or server-card mismatch`,
    });
  } catch (err) {
    record({
      id: "mcp-server-card",
      method: "GET",
      target: "/api/mcp/server-card",
      ok: false,
      status: null,
      detail: err instanceof Error ? err.message : String(err),
    });
  }

  // 3. GET /.well-known/agent-card.json
  try {
    const { status, json } = await fetchJsonEndpoint(
      fetchFn,
      `${baseUrl}/.well-known/agent-card.json`,
      { method: "GET" },
      timeoutMs,
    );
    const interfaces =
      isRecord(json) && Array.isArray(json.supportedInterfaces)
        ? json.supportedInterfaces
        : [];
    const firstIf = isRecord(interfaces[0]) ? interfaces[0] : null;
    const valid =
      status === 200 &&
      isRecord(json) &&
      json.name === "BeatAI Arena" &&
      firstIf?.protocolBinding === "JSONRPC";
    record({
      id: "agent-card",
      method: "GET",
      target: "/.well-known/agent-card.json",
      ok: valid,
      status,
      detail: valid
        ? "name=BeatAI Arena, supportedInterfaces[0].protocolBinding=JSONRPC"
        : `Unexpected status=${status} or agent-card mismatch`,
    });
  } catch (err) {
    record({
      id: "agent-card",
      method: "GET",
      target: "/.well-known/agent-card.json",
      ok: false,
      status: null,
      detail: err instanceof Error ? err.message : String(err),
    });
  }

  // 4. GET /.well-known/ai-catalog.json
  try {
    const { status, json } = await fetchJsonEndpoint(
      fetchFn,
      `${baseUrl}/.well-known/ai-catalog.json`,
      { method: "GET" },
      timeoutMs,
    );
    const entries =
      isRecord(json) && Array.isArray(json.entries) ? json.entries : [];
    const firstEntry = isRecord(entries[0]) ? entries[0] : null;
    const valid =
      status === 200 &&
      isRecord(json) &&
      json.specVersion === "1.0" &&
      firstEntry?.url === "https://beat-ai.xyz/api/mcp/server-card";
    record({
      id: "ai-catalog",
      method: "GET",
      target: "/.well-known/ai-catalog.json",
      ok: valid,
      status,
      detail: valid
        ? "specVersion=1.0, entries[0].url=https://beat-ai.xyz/api/mcp/server-card"
        : `Unexpected status=${status} or ai-catalog mismatch`,
    });
  } catch (err) {
    record({
      id: "ai-catalog",
      method: "GET",
      target: "/.well-known/ai-catalog.json",
      ok: false,
      status: null,
      detail: err instanceof Error ? err.message : String(err),
    });
  }

  const mcpHeaders = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    "MCP-Protocol-Version": "2026-07-28",
  };

  // 5. POST /api/mcp (server/discover)
  try {
    const { status, json } = await fetchJsonEndpoint(
      fetchFn,
      `${baseUrl}/api/mcp`,
      {
        method: "POST",
        headers: mcpHeaders,
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "server/discover",
          params: {},
        }),
      },
      timeoutMs,
    );
    const result = isRecord(json) && isRecord(json.result) ? json.result : null;
    const serverInfo =
      result && isRecord(result.serverInfo) ? result.serverInfo : null;
    const valid =
      status === 200 &&
      result?.protocolVersion === "2026-07-28" &&
      serverInfo?.name === "beatai-arena";
    record({
      id: "mcp-discover",
      method: "POST",
      target: "/api/mcp (server/discover)",
      ok: valid,
      status,
      detail: valid
        ? "protocolVersion=2026-07-28, serverInfo.name=beatai-arena"
        : `Unexpected status=${status} or server/discover mismatch`,
    });
  } catch (err) {
    record({
      id: "mcp-discover",
      method: "POST",
      target: "/api/mcp (server/discover)",
      ok: false,
      status: null,
      detail: err instanceof Error ? err.message : String(err),
    });
  }

  // 6. POST /api/mcp (tools/list)
  try {
    const { status, json } = await fetchJsonEndpoint(
      fetchFn,
      `${baseUrl}/api/mcp`,
      {
        method: "POST",
        headers: mcpHeaders,
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 2,
          method: "tools/list",
          params: {},
        }),
      },
      timeoutMs,
    );
    const result = isRecord(json) && isRecord(json.result) ? json.result : null;
    const tools = result && Array.isArray(result.tools) ? result.tools : [];
    const liveNames = tools.map((t) =>
      isRecord(t) ? String(t.name ?? "") : "",
    );
    const expectedNames = MCP_TOOLS.map((t) => t.name);
    const exactMatch =
      status === 200 &&
      liveNames.length === 10 &&
      liveNames.length === expectedNames.length &&
      liveNames.every((name, idx) => name === expectedNames[idx]);
    record({
      id: "mcp-tools-list",
      method: "POST",
      target: "/api/mcp (tools/list)",
      ok: exactMatch,
      status,
      detail: exactMatch
        ? "Exact 10-tool parity with src/mcp/manifest-catalog.ts"
        : `Tool parity mismatch (status=${status}, liveCount=${liveNames.length}, expectedCount=${expectedNames.length})`,
    });
  } catch (err) {
    record({
      id: "mcp-tools-list",
      method: "POST",
      target: "/api/mcp (tools/list)",
      ok: false,
      status: null,
      detail: err instanceof Error ? err.message : String(err),
    });
  }

  // 7. GET /.well-known/oauth-protected-resource -> 404
  try {
    const res = await fetchFn(
      `${baseUrl}/.well-known/oauth-protected-resource`,
      {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(timeoutMs),
      },
    );
    const valid = res.status === 404;
    record({
      id: "oauth-404",
      method: "GET",
      target: "/.well-known/oauth-protected-resource",
      ok: valid,
      status: res.status,
      detail: valid
        ? "HTTP 404 (unauthenticated public MCP confirmed)"
        : `Expected HTTP 404, got HTTP ${res.status}`,
    });
  } catch (err) {
    record({
      id: "oauth-404",
      method: "GET",
      target: "/.well-known/oauth-protected-resource",
      ok: false,
      status: null,
      detail: err instanceof Error ? err.message : String(err),
    });
  }

  // 8. Local parity-vectors.json integrity against src/engines/daily-deduction/index.ts
  const parity = verifyLocalParityVectors(repoRoot);
  record({
    id: "parity-vectors",
    method: "LOCAL",
    target: "tests/parity-vectors.json",
    ok: parity.ok,
    status: null,
    detail: parity.detail,
  });

  const finished = nowFn();
  return {
    ok: errors.length === 0,
    baseUrl,
    checkedAt: finished.toISOString(),
    durationMs: Math.max(0, finished.getTime() - started.getTime()),
    checks,
    parityVectorsChecked: parity.count,
    errors,
  };
}

export function formatLiveSyncMarkdown(report: LiveSyncAuditReport): string {
  const lines = [
    `## BeatAI Arena Live Sync Audit — ${report.ok ? "PASS" : "FAIL"}`,
    "",
    `- **Base URL**: \`${report.baseUrl}\``,
    `- **Parity vectors**: \`${report.parityVectorsChecked}/16\``,
    `- **Duration**: \`${report.durationMs}ms\` (\`${report.checkedAt}\`)`,
    "",
    "| Check | Method | Target | Status | Detail |",
    "| --- | --- | --- | --- | --- |",
  ];
  for (const c of report.checks) {
    lines.push(
      `| \`${c.id}\` | \`${c.method}\` | \`${c.target}\` | **${c.ok ? "PASS" : "FAIL"}** | ${c.detail} |`,
    );
  }
  if (report.errors.length > 0) {
    lines.push("", "### Failures", "");
    for (const err of report.errors) {
      lines.push(`- ${err}`);
    }
  }
  return lines.join("\n");
}

async function main(): Promise<void> {
  try {
    const cli = parseLiveSyncArgs(process.argv.slice(2));
    const report = await runLiveSyncAudit({ baseUrl: cli.baseUrl });
    const markdown = formatLiveSyncMarkdown(report);

    const summaryTargets = new Set<string>();
    if (cli.summaryFile) summaryTargets.add(path.resolve(cli.summaryFile));
    const ghSummary = process.env.GITHUB_STEP_SUMMARY?.trim();
    if (ghSummary) summaryTargets.add(path.resolve(ghSummary));
    for (const target of summaryTargets) {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.appendFileSync(target, `${markdown}\n`, "utf8");
    }

    if (cli.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(markdown);
    }

    if (!report.ok) {
      process.exitCode = 1;
    }
  } catch (err) {
    console.error(
      `[audit-live-sync] ERROR: ${err instanceof Error ? err.message : String(err)}`,
    );
    process.exitCode = 1;
  }
}

const isDirectRun =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  await main();
}
