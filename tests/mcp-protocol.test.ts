import assert from "node:assert/strict";
import test from "node:test";
import { PLAY_GAMES } from "../src/engines/levels.ts";
import { SUPPORTED_LOCALES } from "../src/engines/types.ts";
import {
  DAILY_MOLE_UI_URI,
  JSONRPC_INVALID_PARAMS,
  JSONRPC_INVALID_REQUEST,
  JSONRPC_METHOD_NOT_FOUND,
  MCP_APP_MIME_TYPE,
  MCP_HEADER_MISMATCH_ERROR,
  MCP_MODERN_VERSION,
  MCP_PROMPTS,
  MCP_RESOURCES,
  MCP_TOOLS,
  MCP_UNSUPPORTED_PROTOCOL_ERROR,
  WEEKLY_ARENA_UI_URI,
  handleMcpJsonRpc,
  loadSanitizedWeeklyRound,
  startWeeklySession,
} from "../src/mcp/index.ts";
import { hasLeakedSecretFields } from "../src/practice/zero-leak.ts";

const TEST_SECRET = "test-mcp-protocol-secret-32-chars-min";
const OPTS = { secret: TEST_SECRET, offline: true, nowMs: 1_798_000_000_000 };

test("mcp-protocol: dual-era discovery, initialize, header/version guards, and notifications", async () => {
  const discover = await handleMcpJsonRpc(
    { jsonrpc: "2.0", id: 1, method: "server/discover" },
    { "mcp-protocol-version": MCP_MODERN_VERSION },
    OPTS,
  );
  assert.equal(discover.httpStatus, 200);
  assert.equal(
    (discover.body as { result: { protocolVersion: string } }).result
      .protocolVersion,
    MCP_MODERN_VERSION,
  );

  const legacyInit = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 2,
      method: "initialize",
      params: { protocolVersion: "2025-11-25" },
    },
    {},
    OPTS,
  );
  assert.equal(legacyInit.httpStatus, 200);
  assert.equal(
    (legacyInit.body as { result: { protocolVersion: string } }).result
      .protocolVersion,
    "2025-11-25",
  );

  // Unsupported version -> -32022
  const badVer = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 3,
      method: "initialize",
      params: { protocolVersion: "1999-01-01" },
    },
    {},
    OPTS,
  );
  assert.equal(badVer.httpStatus, 400);
  assert.equal(
    (badVer.body as { error: { code: number } }).error.code,
    MCP_UNSUPPORTED_PROTOCOL_ERROR,
  );

  // Mcp-Method mismatch -> -32020
  const badMethodHdr = await handleMcpJsonRpc(
    { jsonrpc: "2.0", id: 4, method: "tools/list" },
    { "mcp-method": "ping" },
    OPTS,
  );
  assert.equal(badMethodHdr.httpStatus, 400);
  assert.equal(
    (badMethodHdr.body as { error: { code: number } }).error.code,
    MCP_HEADER_MISMATCH_ERROR,
  );

  // Mcp-Name mismatch -> -32020
  const badNameHdr = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: { name: "beatai_catalog", arguments: {} },
    },
    { "mcp-name": "beatai_scoreboard" },
    OPTS,
  );
  assert.equal(badNameHdr.httpStatus, 400);
  assert.equal(
    (badNameHdr.body as { error: { code: number } }).error.code,
    MCP_HEADER_MISMATCH_ERROR,
  );

  // Notification -> 202 Accepted, null body
  const notif = await handleMcpJsonRpc(
    { jsonrpc: "2.0", method: "notifications/initialized" },
    {},
    OPTS,
  );
  assert.equal(notif.httpStatus, 202);
  assert.equal(notif.body, null);

  // Invalid request -> -32600, unknown method -> -32601
  const invalidReq = await handleMcpJsonRpc({ method: 123 }, {}, OPTS);
  assert.equal(
    (invalidReq.body as { error: { code: number } }).error.code,
    JSONRPC_INVALID_REQUEST,
  );
  const unknownMethod = await handleMcpJsonRpc(
    { jsonrpc: "2.0", id: 6, method: "nope/unknown" },
    { "mcp-protocol-version": MCP_MODERN_VERSION },
    OPTS,
  );
  assert.equal(unknownMethod.httpStatus, 404);
  assert.equal(
    (unknownMethod.body as { error: { code: number } }).error.code,
    JSONRPC_METHOD_NOT_FOUND,
  );
});

test("mcp-protocol: tools/list is alphabetically sorted with exact 10 tools and anti-spoiler visibility", async () => {
  const res = await handleMcpJsonRpc(
    { jsonrpc: "2.0", id: 10, method: "tools/list" },
    {},
    OPTS,
  );
  assert.equal(res.httpStatus, 200);
  const tools = (res.body as { result: { tools: typeof MCP_TOOLS } }).result
    .tools;
  assert.equal(tools.length, 10);
  const names = tools.map((t) => t.name);
  const sorted = [...names].sort((a, b) => a.localeCompare(b));
  assert.deepEqual(names, sorted);

  const appOnly = tools.filter(
    (t) =>
      t._meta.ui.visibility.length === 1 && t._meta.ui.visibility[0] === "app",
  );
  assert.deepEqual(
    appOnly.map((t) => t.name),
    [
      "beatai_app_daily_hint",
      "beatai_app_daily_move",
      "beatai_app_weekly_action",
    ],
  );
});

test("mcp-protocol: resources/read returns zero-CDN dark-first MCP App UIs, manifesto, and 4-locale rules", async () => {
  const listRes = await handleMcpJsonRpc(
    { jsonrpc: "2.0", id: 11, method: "resources/list" },
    {},
    OPTS,
  );
  const resources = (
    listRes.body as { result: { resources: typeof MCP_RESOURCES } }
  ).result.resources;
  assert.equal(resources.length, 7);

  for (const uiUri of [DAILY_MOLE_UI_URI, WEEKLY_ARENA_UI_URI]) {
    const readRes = await handleMcpJsonRpc(
      {
        jsonrpc: "2.0",
        id: 12,
        method: "resources/read",
        params: { uri: uiUri },
      },
      {},
      OPTS,
    );
    assert.equal(readRes.httpStatus, 200);
    const contents = (
      readRes.body as {
        result: {
          contents: {
            uri: string;
            mimeType: string;
            text: string;
            _meta: {
              ui: {
                csp: { connectDomains: string[]; resourceDomains: string[] };
              };
            };
          }[];
        };
      }
    ).result.contents;
    assert.equal(contents[0].mimeType, MCP_APP_MIME_TYPE);
    assert.deepEqual(contents[0]._meta.ui.csp.connectDomains, []);
    assert.deepEqual(contents[0]._meta.ui.csp.resourceDomains, []);
    const html = contents[0].text;
    assert.ok(html.includes("#121317"));
    assert.ok(html.includes("#2e96ff"));
    assert.ok(html.includes("ev.source!==window.parent"));
    assert.ok(html.includes("ui/initialize"));
    assert.ok(html.includes("ui/notifications/initialized"));
    assert.ok(html.includes("ResizeObserver"));
    assert.equal(
      /https?:\/\/cdn|fonts\.googleapis|<script[^>]+src=/i.test(html),
      false,
    );
    assert.equal(
      /\blocalStorage\b|\bsessionStorage\b|document\.cookie/.test(html),
      false,
    );
  }

  for (const uri of [
    "beatai://manifesto",
    "beatai://rules/it",
    "beatai://rules/en",
    "beatai://rules/fr",
    "beatai://rules/es",
  ]) {
    const mdRes = await handleMcpJsonRpc(
      {
        jsonrpc: "2.0",
        id: 13,
        method: "resources/read",
        params: { uri },
      },
      {},
      OPTS,
    );
    assert.equal(mdRes.httpStatus, 200);
  }

  const missing = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 14,
      method: "resources/read",
      params: { uri: "beatai://nope" },
    },
    {},
    OPTS,
  );
  assert.equal(
    (missing.body as { error: { code: number } }).error.code,
    JSONRPC_INVALID_PARAMS,
  );
});

test("mcp-protocol: prompts/list, prompts/get, and zero-leak weekly/trial/catalog calls across 4 locales", async () => {
  const promptsRes = await handleMcpJsonRpc(
    { jsonrpc: "2.0", id: 20, method: "prompts/list" },
    {},
    OPTS,
  );
  assert.equal(
    (promptsRes.body as { result: { prompts: typeof MCP_PROMPTS } }).result
      .prompts.length,
    3,
  );

  for (const name of ["beat-your-ai", "daily-sprint", "weekly-warmup"]) {
    for (const locale of SUPPORTED_LOCALES) {
      const p = await handleMcpJsonRpc(
        {
          jsonrpc: "2.0",
          id: 21,
          method: "prompts/get",
          params: { name, arguments: { locale } },
        },
        {},
        OPTS,
      );
      assert.equal(p.httpStatus, 200);
    }
  }

  for (const locale of SUPPORTED_LOCALES) {
    const cat = await handleMcpJsonRpc(
      {
        jsonrpc: "2.0",
        id: 22,
        method: "tools/call",
        params: { name: "beatai_catalog", arguments: { locale } },
      },
      {},
      OPTS,
    );
    assert.equal(hasLeakedSecretFields(cat.body), false);

    const trial = await handleMcpJsonRpc(
      {
        jsonrpc: "2.0",
        id: 23,
        method: "tools/call",
        params: { name: "beatai_play_trial", arguments: { locale } },
      },
      {},
      OPTS,
    );
    assert.equal(hasLeakedSecretFields(trial.body), false);

    for (const game of PLAY_GAMES) {
      const weekly = await handleMcpJsonRpc(
        {
          jsonrpc: "2.0",
          id: 24,
          method: "tools/call",
          params: {
            name: "beatai_play_weekly",
            arguments: { game, level: "intermediate", locale },
          },
        },
        {},
        OPTS,
      );
      assert.equal(weekly.httpStatus, 200);
      assert.equal(hasLeakedSecretFields(weekly.body), false);
    }
  }

  // Test interactive weekly action on sequence (offline practice fallback)
  const seqStart = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 25,
      method: "tools/call",
      params: {
        name: "beatai_play_weekly",
        arguments: { game: "sequence", level: "base", locale: "en" },
      },
    },
    {},
    OPTS,
  );
  const seqToken = (
    seqStart.body as { result: { structuredContent: { sessionToken: string } } }
  ).result.structuredContent.sessionToken;
  const seqAct = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 26,
      method: "tools/call",
      params: {
        name: "beatai_app_weekly_action",
        arguments: {
          sessionToken: seqToken,
          action: "submit_sequence",
          payload: { answer: "0" },
        },
      },
    },
    {},
    OPTS,
  );
  assert.equal(seqAct.httpStatus, 200);
  assert.equal(hasLeakedSecretFields(seqAct.body), false);
});

function expectJsonRpcError(body: unknown): {
  readonly code: number;
  readonly message: string;
} {
  const err = (
    body as { error?: { readonly code: number; readonly message: string } }
  )?.error;
  assert.ok(err, "Expected JSON-RPC error response");
  return err;
}

test("mcp-protocol: never echoes untrusted XSS payloads in error messages", async () => {
  const xss = "<script>alert(1)</script>";

  const badMethod = await handleMcpJsonRpc(
    { jsonrpc: "2.0", id: 9001, method: xss },
    {},
    OPTS,
  );
  assert.equal(expectJsonRpcError(badMethod.body).message, "Method not found.");
  assert.equal(JSON.stringify(badMethod.body).includes(xss), false);

  const badTool = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 9002,
      method: "tools/call",
      params: { name: xss, arguments: {} },
    },
    {},
    OPTS,
  );
  assert.equal(expectJsonRpcError(badTool.body).message, "Unknown tool.");
  assert.equal(JSON.stringify(badTool.body).includes(xss), false);

  const badRes = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 9003,
      method: "resources/read",
      params: { uri: `beatai://${xss}` },
    },
    {},
    OPTS,
  );
  assert.equal(expectJsonRpcError(badRes.body).message, "Resource not found.");
  assert.equal(JSON.stringify(badRes.body).includes(xss), false);

  const badPrompt = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 9004,
      method: "prompts/get",
      params: { name: xss },
    },
    {},
    OPTS,
  );
  assert.equal(expectJsonRpcError(badPrompt.body).message, "Unknown prompt.");
  assert.equal(JSON.stringify(badPrompt.body).includes(xss), false);

  const badMcpMethod = await handleMcpJsonRpc(
    { jsonrpc: "2.0", id: 9005, method: "ping" },
    { "mcp-method": xss },
    OPTS,
  );
  assert.equal(
    expectJsonRpcError(badMcpMethod.body).message,
    "Header mismatch: Mcp-Method does not match body method.",
  );
  assert.equal(JSON.stringify(badMcpMethod.body).includes(xss), false);

  const badMcpName = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 9006,
      method: "tools/call",
      params: { name: "beatai_catalog", arguments: {} },
    },
    { "mcp-name": xss },
    OPTS,
  );
  assert.equal(
    expectJsonRpcError(badMcpName.body).message,
    "Header mismatch: Mcp-Name does not match body target.",
  );
  assert.equal(JSON.stringify(badMcpName.body).includes(xss), false);
});

test("mcp-protocol: validates prompts/get arguments and rejects unknown trial caseId", async () => {
  const badGame = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 9010,
      method: "prompts/get",
      params: {
        name: "weekly-warmup",
        arguments: { game: "bad<script>", level: "intermediate" },
      },
    },
    {},
    OPTS,
  );
  assert.equal(expectJsonRpcError(badGame.body).code, JSONRPC_INVALID_PARAMS);
  assert.equal(expectJsonRpcError(badGame.body).message, "Unsupported game.");

  const badLevel = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 9011,
      method: "prompts/get",
      params: {
        name: "weekly-warmup",
        arguments: { game: "sudoku", level: "impossible" },
      },
    },
    {},
    OPTS,
  );
  assert.equal(expectJsonRpcError(badLevel.body).code, JSONRPC_INVALID_PARAMS);
  assert.equal(expectJsonRpcError(badLevel.body).message, "Unsupported level.");

  const badToken = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 9012,
      method: "prompts/get",
      params: {
        name: "beat-your-ai",
        arguments: { commitToken: "<script>alert(1)</script>" },
      },
    },
    {},
    OPTS,
  );
  assert.equal(expectJsonRpcError(badToken.body).code, JSONRPC_INVALID_PARAMS);
  assert.equal(
    expectJsonRpcError(badToken.body).message,
    "Invalid commitToken.",
  );

  const goodToken = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 9013,
      method: "prompts/get",
      params: {
        name: "beat-your-ai",
        arguments: { commitToken: "bsc1.payload_123.sig-456", locale: "en" },
      },
    },
    {},
    OPTS,
  );
  assert.equal(goodToken.httpStatus, 200);
  assert.equal("error" in (goodToken.body ?? {}), false);

  const invalidTrial = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 9021,
      method: "tools/call",
      params: {
        name: "beatai_play_trial",
        arguments: { caseId: "999", locale: "it" },
      },
    },
    {},
    OPTS,
  );
  assert.equal(
    expectJsonRpcError(invalidTrial.body).code,
    JSONRPC_INVALID_PARAMS,
  );
  assert.equal(
    expectJsonRpcError(invalidTrial.body).message,
    "Unknown trial caseId.",
  );
});

test("mcp-protocol: beatai_app_weekly_action rejects XSS payloads without echoing raw action", async () => {
  const xssPayload = "<img src=x onerror=alert(1)>";

  const trialStart = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 9030,
      method: "tools/call",
      params: { name: "beatai_play_trial", arguments: { locale: "it" } },
    },
    {},
    OPTS,
  );
  assert.equal(trialStart.httpStatus, 200);
  const trialToken = (
    trialStart.body as {
      result: { structuredContent: { sessionToken: string } };
    }
  ).result.structuredContent.sessionToken;

  const trialAction = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 9031,
      method: "tools/call",
      params: {
        name: "beatai_app_weekly_action",
        arguments: {
          sessionToken: trialToken,
          action: xssPayload,
          payload: {},
        },
      },
    },
    {},
    OPTS,
  );
  assert.equal(
    (trialAction.body as { error: { code: number; message: string } }).error
      .code,
    JSONRPC_INVALID_PARAMS,
  );
  assert.equal(JSON.stringify(trialAction.body).includes(xssPayload), false);

  const seqStart = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 9032,
      method: "tools/call",
      params: {
        name: "beatai_play_weekly",
        arguments: { game: "sequence", level: "intermediate", locale: "it" },
      },
    },
    {},
    OPTS,
  );
  assert.equal(seqStart.httpStatus, 200);
  const seqToken = (
    seqStart.body as {
      result: { structuredContent: { sessionToken: string } };
    }
  ).result.structuredContent.sessionToken;

  const seqAction = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 9033,
      method: "tools/call",
      params: {
        name: "beatai_app_weekly_action",
        arguments: {
          sessionToken: seqToken,
          action: xssPayload,
          payload: {},
        },
      },
    },
    {},
    OPTS,
  );
  assert.equal(
    (seqAction.body as { error: { code: number; message: string } }).error.code,
    JSONRPC_INVALID_PARAMS,
  );
  assert.equal(JSON.stringify(seqAction.body).includes(xssPayload), false);
});

test("mcp-protocol: beatai_app_weekly_action supports sudoku action 'submit' with { row, col, value } and rejects cheat_win", async () => {
  const sdkStart = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 9040,
      method: "tools/call",
      params: {
        name: "beatai_play_weekly",
        arguments: { game: "sudoku", level: "base", locale: "it" },
      },
    },
    {},
    OPTS,
  );
  assert.equal(sdkStart.httpStatus, 200);
  const startSc = (
    sdkStart.body as {
      result: {
        structuredContent: {
          sessionToken: string;
          round: { givens: number[][] };
        };
      };
    }
  ).result.structuredContent;
  const givens = startSc.round.givens;
  let emptyR = -1;
  let emptyC = -1;
  for (let r = 0; r < 9 && emptyR < 0; r += 1) {
    for (let c = 0; c < 9; c += 1) {
      if (givens[r][c] === 0) {
        emptyR = r;
        emptyC = c;
        break;
      }
    }
  }
  assert.ok(emptyR >= 0 && emptyC >= 0);

  const submitCell = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 9041,
      method: "tools/call",
      params: {
        name: "beatai_app_weekly_action",
        arguments: {
          sessionToken: startSc.sessionToken,
          action: "submit",
          payload: { row: emptyR, col: emptyC, value: 1 },
        },
      },
    },
    {},
    OPTS,
  );
  assert.equal(submitCell.httpStatus, 200);
  const cellSc = (
    submitCell.body as {
      result: {
        structuredContent: {
          ok: boolean;
          status: string;
          state: { cells: number[][] };
        };
      };
    }
  ).result.structuredContent;
  assert.equal(cellSc.ok, true);
  assert.equal(cellSc.status, "playing");
  assert.equal(cellSc.state.cells[emptyR][emptyC], 1);

  const cheatWin = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 9042,
      method: "tools/call",
      params: {
        name: "beatai_app_weekly_action",
        arguments: {
          sessionToken: startSc.sessionToken,
          action: "cheat_win",
          payload: {},
        },
      },
    },
    {},
    OPTS,
  );
  assert.equal(expectJsonRpcError(cheatWin.body).code, JSONRPC_INVALID_PARAMS);
});

test("mcp-protocol: beatai_app_weekly_action rejects non-object payload with -32602", async () => {
  for (const game of ["circuit-path", "firewall-defense"] as const) {
    const startRes = await handleMcpJsonRpc(
      {
        jsonrpc: "2.0",
        id: 9050,
        method: "tools/call",
        params: {
          name: "beatai_play_weekly",
          arguments: { game, level: "base", locale: "it" },
        },
      },
      {},
      OPTS,
    );
    assert.equal(startRes.httpStatus, 200);
    const token = (
      startRes.body as {
        result: { structuredContent: { sessionToken: string } };
      }
    ).result.structuredContent.sessionToken;

    for (const badPayload of ["bad", null, [], 123, undefined]) {
      const actionRes = await handleMcpJsonRpc(
        {
          jsonrpc: "2.0",
          id: 9051,
          method: "tools/call",
          params: {
            name: "beatai_app_weekly_action",
            arguments: {
              sessionToken: token,
              action: "submit",
              ...(badPayload !== undefined ? { payload: badPayload } : {}),
            },
          },
        },
        {},
        OPTS,
      );
      const err = expectJsonRpcError(actionRes.body);
      assert.equal(err.code, JSONRPC_INVALID_PARAMS);
      assert.equal(err.message, "payload must be a JSON object.");
    }
  }
});

test("mcp-protocol: rejects ai-reasoning-error at level 'base' upfront with -32602", async () => {
  assert.throws(
    () => loadSanitizedWeeklyRound("ai-reasoning-error", "base", "it"),
    (err: unknown) =>
      err instanceof Error &&
      "code" in err &&
      (err as { code: number }).code === JSONRPC_INVALID_PARAMS,
  );

  assert.throws(
    () =>
      startWeeklySession(
        { game: "ai-reasoning-error", level: "base", locale: "it" },
        OPTS,
      ),
    (err: unknown) =>
      err instanceof Error &&
      "code" in err &&
      (err as { code: number }).code === JSONRPC_INVALID_PARAMS,
  );

  const res = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 9060,
      method: "tools/call",
      params: {
        name: "beatai_play_weekly",
        arguments: { game: "ai-reasoning-error", level: "base", locale: "it" },
      },
    },
    {},
    OPTS,
  );
  const err = expectJsonRpcError(res.body);
  assert.equal(err.code, JSONRPC_INVALID_PARAMS);
});

test("mcp-protocol: supports legacy 2024-11-05 initialize, SEP-973 icons, outputSchema, and scanner-clean descriptions", async () => {
  const init2024 = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 9070,
      method: "initialize",
      params: { protocolVersion: "2024-11-05" },
    },
    {},
    OPTS,
  );
  assert.equal(init2024.httpStatus, 200);
  assert.equal(init2024.headers["Mcp-Protocol-Version"], "2024-11-05");
  assert.ok(init2024.body && "result" in init2024.body);
  const initRes = init2024.body.result as {
    protocolVersion: string;
    serverInfo: { icons: readonly unknown[]; version: string };
  };
  assert.equal(initRes.protocolVersion, "2024-11-05");
  assert.equal(initRes.serverInfo.version, "0.1.1");
  assert.ok(initRes.serverInfo.icons.length >= 4);

  const list2024 = await handleMcpJsonRpc(
    { jsonrpc: "2.0", id: 9071, method: "tools/list", params: {} },
    { "mcp-protocol-version": "2024-11-05" },
    OPTS,
  );
  assert.equal(list2024.httpStatus, 200);
  assert.ok(list2024.body && "result" in list2024.body);
  assert.equal("ttlMs" in (list2024.body.result as object), false);

  const legacyDiscover = await handleMcpJsonRpc(
    { jsonrpc: "2.0", id: 9072, method: "server/discover", params: {} },
    { "mcp-protocol-version": "2024-11-05" },
    OPTS,
  );
  assert.equal(legacyDiscover.httpStatus, 400);
  assert.equal(expectJsonRpcError(legacyDiscover.body).code, -32022);

  for (const tool of MCP_TOOLS) {
    assert.ok(tool.description.startsWith("Stateless read-only "));
    assert.equal(/\boverrides?\b/i.test(tool.description), false);
    assert.equal(/\bpass\b/i.test(tool.description), false);
    assert.ok(tool.outputSchema && tool.outputSchema.type === "object");
  }
});
