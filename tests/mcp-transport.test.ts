import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { PassThrough } from "node:stream";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  JSONRPC_INVALID_REQUEST,
  JSONRPC_PARSE_ERROR,
  MAX_MCP_BODY_BYTES,
  startMcpHttpServer,
  startMcpStdioServer,
} from "../src/mcp/index.ts";
import { signSparringCommit } from "../src/sparring/index.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const DIST_CLI = path.join(REPO_ROOT, "dist", "cli.mjs");

test("mcp-transport stdio: handles newline-delimited JSON-RPC, notifications, parse error, and 32 KiB limit", async () => {
  const input = new PassThrough();
  const output = new PassThrough();
  const errorOutput = new PassThrough();

  const outLines: string[] = [];
  let errText = "";
  let outBuf = "";
  output.on("data", (chunk: Buffer | string) => {
    outBuf += chunk.toString();
    let idx = outBuf.indexOf("\n");
    while (idx !== -1) {
      outLines.push(outBuf.slice(0, idx));
      outBuf = outBuf.slice(idx + 1);
      idx = outBuf.indexOf("\n");
    }
  });
  errorOutput.on("data", (chunk: Buffer | string) => {
    errText += chunk.toString();
  });

  const handle = startMcpStdioServer({
    input,
    output,
    errorOutput,
    offline: true,
    secret: "stdio-test-secret-32-chars-minimum",
  });

  input.write('{"jsonrpc":"2.0","id":1,"method":"ping"}\n');
  input.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
  input.write("{bad json\n");
  input.write(`${"a".repeat(MAX_MCP_BODY_BYTES + 10)}\n`);
  input.end();

  await handle.closed;
  assert.equal(errText, "");
  assert.equal(outLines.length, 3);
  assert.deepEqual(JSON.parse(outLines[0]), {
    jsonrpc: "2.0",
    id: 1,
    result: {},
  });
  assert.equal(JSON.parse(outLines[1]).error.code, JSONRPC_PARSE_ERROR);
  assert.equal(JSON.parse(outLines[2]).error.code, JSONRPC_INVALID_REQUEST);
});

test("mcp-transport --http: enforces Origin guard, 32 KiB cap, GET 405, DELETE 200, OPTIONS 204, server-card & health", async () => {
  const srv = await startMcpHttpServer({
    host: "127.0.0.1",
    port: 0,
    offline: true,
    secret: "http-test-secret-32-chars-minimum",
  });

  try {
    const health = await fetch(`${srv.url}/health`);
    assert.equal(health.status, 200);
    assert.equal(((await health.json()) as { ok: boolean }).ok, true);

    const card = await fetch(`${srv.url}/api/mcp/server-card`);
    assert.equal(card.status, 200);
    assert.ok(
      card.headers
        .get("content-type")
        ?.includes("application/mcp-server-card+json"),
    );

    const getRes = await fetch(`${srv.url}/api/mcp`);
    assert.equal(getRes.status, 405);
    assert.equal(getRes.headers.get("allow"), "POST, DELETE, OPTIONS");

    const delRes = await fetch(`${srv.url}/api/mcp`, { method: "DELETE" });
    assert.equal(delRes.status, 200);

    const optRes = await fetch(`${srv.url}/api/mcp`, {
      method: "OPTIONS",
      headers: { Origin: "https://claude.ai" },
    });
    assert.equal(optRes.status, 204);
    assert.equal(
      optRes.headers.get("access-control-allow-origin"),
      "https://claude.ai",
    );

    // DNS rebinding guard: untrusted origin -> 403
    const evilRes = await fetch(`${srv.url}/api/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://evil.example",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }),
    });
    assert.equal(evilRes.status, 403);

    // > 32 KiB -> 413
    const hugeBody = JSON.stringify({
      jsonrpc: "2.0",
      id: 2,
      method: "ping",
      params: { pad: "x".repeat(MAX_MCP_BODY_BYTES + 100) },
    });
    const hugeRes = await fetch(`${srv.url}/api/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: hugeBody,
    });
    assert.equal(hugeRes.status, 413);

    // Valid POST JSON-RPC call
    const okRes = await fetch(`${srv.url}/api/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:3000",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: "beatai_catalog", arguments: { locale: "en" } },
      }),
    });
    assert.equal(okRes.status, 200);
    const okJson = (await okRes.json()) as {
      result: { structuredContent: { locale: string } };
    };
    assert.equal(okJson.result.structuredContent.locale, "en");
  } finally {
    await srv.close();
  }
});

test("dist/cli.mjs: executes CLI commands (--version, --help, score, spar, play) and stdio subprocess cleanly", async () => {
  const ver = spawnSync(process.execPath, [DIST_CLI, "--version"], {
    encoding: "utf8",
  });
  assert.equal(ver.status, 0);
  assert.match(ver.stdout.trim(), /^beatai-arena \d+\.\d+\.\d+$/);

  const help = spawnSync(process.execPath, [DIST_CLI, "--help"], {
    encoding: "utf8",
  });
  assert.equal(help.status, 0);
  assert.ok(help.stdout.includes("beatai-arena"));

  const score = spawnSync(
    process.execPath,
    [DIST_CLI, "score", "--offline", "--locale", "it"],
    { encoding: "utf8" },
  );
  assert.equal(score.status, 0);
  assert.ok(score.stdout.includes("BeatAI Arena Scoreboard"));

  const playTui = spawnSync(process.execPath, [DIST_CLI, "play", "--stdin"], {
    input: "quit\n",
    encoding: "utf8",
  });
  assert.equal(playTui.status, 0);
  assert.ok(playTui.stdout.includes("La Talpa"));

  const secret = "cli-spar-test-secret-32-chars-long";
  const commit = signSparringCommit(
    {
      v: 1,
      k: "daily",
      d: "2026-12-26",
      m: "standard",
      loc: "en",
      st: "won",
      lv: 3,
      hi: 0,
      ua: 0,
      iat: Date.now(),
    },
    { secret },
  );
  const sparOk = spawnSync(
    process.execPath,
    [DIST_CLI, "spar", "--commit", commit],
    {
      encoding: "utf8",
      env: { ...process.env, BEATAI_MCP_SECRET: secret },
    },
  );
  assert.equal(sparOk.status, 0);
  assert.ok(sparOk.stdout.includes("beatai_spar_start"));

  const sparBad = spawnSync(
    process.execPath,
    [DIST_CLI, "spar", "--commit", "bsc1.invalid.sig"],
    { encoding: "utf8" },
  );
  assert.equal(sparBad.status, 1);

  // Real stdio subprocess: zero stray logs on stdout
  const stdioResult = await new Promise<{
    code: number | null;
    stdout: string;
    stderr: string;
  }>((resolve, reject) => {
    const child = spawn(process.execPath, [DIST_CLI, "--stdio"], {
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d: Buffer) => {
      stdout += d.toString("utf8");
    });
    child.stderr.on("data", (d: Buffer) => {
      stderr += d.toString("utf8");
    });
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr }));
    child.stdin.write('{"jsonrpc":"2.0","id":99,"method":"server/discover"}\n');
    child.stdin.end();
  });
  assert.equal(stdioResult.code, 0);
  assert.equal(stdioResult.stderr, "");
  const lines = stdioResult.stdout.trim().split("\n");
  assert.equal(lines.length, 1);
  assert.equal(
    (JSON.parse(lines[0]) as { result: { serverInfo: { name: string } } })
      .result.serverInfo.name,
    "beatai-arena",
  );
});

test("mcp-transport --http: returns 400 Invalid Request on malformed request-target and brackets IPv6 host", async () => {
  const srv = await startMcpHttpServer({
    host: "127.0.0.1",
    port: 0,
    offline: true,
    secret: "http-malformed-url-secret-32-chars",
  });

  try {
    const rawResponse = await new Promise<string>((resolve, reject) => {
      const socket = net.connect(srv.port, "127.0.0.1", () => {
        socket.write("GET http://[::1 HTTP/1.0\r\nHost: 127.0.0.1\r\n\r\n");
      });
      let data = "";
      socket.on("data", (chunk) => {
        data += chunk.toString("utf8");
      });
      socket.on("end", () => resolve(data));
      socket.on("error", reject);
    });

    assert.match(rawResponse, /^HTTP\/1\.1 400 Bad Request/);
    const bodyPart = rawResponse.split("\r\n\r\n")[1] ?? "";
    const parsed = JSON.parse(bodyPart) as {
      error: { code: number; message: string };
    };
    assert.equal(parsed.error.code, JSONRPC_INVALID_REQUEST);

    // Server must remain alive after malformed URL
    const health = await fetch(`${srv.url}/health`);
    assert.equal(health.status, 200);
  } finally {
    await srv.close();
  }

  // IPv6 loopback host bracketing
  const srv6 = await startMcpHttpServer({
    host: "::1",
    port: 0,
    offline: true,
    secret: "http-ipv6-host-test-secret-32-chars",
  });
  try {
    assert.match(srv6.url, /^http:\/\/\[::1\]:\d+$/);
    const cardRes = await fetch(`${srv6.url}/api/mcp/server-card`);
    assert.equal(cardRes.status, 200);
    const card = (await cardRes.json()) as {
      remotes?: Array<{ url?: string }>;
    };
    assert.match(
      card.remotes?.[0]?.url ?? "",
      /^http:\/\/\[::1\]:\d+\/api\/mcp$/,
    );
  } finally {
    await srv6.close();
  }
});

test("mcp-transport stdio: preserves split multi-byte UTF-8 and caps pre-newline oversized stream", async () => {
  const input = new PassThrough();
  const output = new PassThrough();
  const errorOutput = new PassThrough();

  const outLines: string[] = [];
  let outBuf = "";
  output.on("data", (chunk: Buffer | string) => {
    outBuf += chunk.toString();
    let idx = outBuf.indexOf("\n");
    while (idx !== -1) {
      outLines.push(outBuf.slice(0, idx));
      outBuf = outBuf.slice(idx + 1);
      idx = outBuf.indexOf("\n");
    }
  });

  const handle = startMcpStdioServer({
    input,
    output,
    errorOutput,
    offline: true,
    secret: "stdio-utf8-split-test-secret-32-chars",
  });

  // 1. Start a French ai-reasoning-error intermediate session (correctTrapChoice contains "durées" with "é")
  input.write(
    `${JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: "beatai_play_weekly",
        arguments: {
          game: "ai-reasoning-error",
          level: "intermediate",
          locale: "fr",
        },
      },
    })}\n`,
  );

  // Wait for first response
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(outLines.length, 1);
  const startContent = (
    JSON.parse(outLines[0]) as {
      result: {
        structuredContent: {
          sessionToken: string;
          round: { trapChoices: string[] };
        };
      };
    }
  ).result.structuredContent;
  const token = startContent.sessionToken;
  const correctChoice = startContent.round.trapChoices.find((c) =>
    c.includes("durées"),
  );
  assert.ok(correctChoice);

  // 2. Split "é" (0xC3 0xA9) in "durées" across two Buffer chunks
  const actionLine = `${JSON.stringify({
    jsonrpc: "2.0",
    id: 2,
    method: "tools/call",
    params: {
      name: "beatai_app_weekly_action",
      arguments: {
        sessionToken: token,
        action: "submit_reasoning",
        payload: { stepIndex: 3, choice: correctChoice },
      },
    },
  })}\n`;
  const fullBuf = Buffer.from(actionLine, "utf8");
  const eAcuteIdx = fullBuf.indexOf(Buffer.from([0xc3, 0xa9]));
  assert.ok(eAcuteIdx !== -1);
  input.write(fullBuf.subarray(0, eAcuteIdx + 1));
  input.write(fullBuf.subarray(eAcuteIdx + 1));

  // 3. Stream > 32 KiB without newline in chunks, then newline, then valid ping
  const chunk20k = Buffer.alloc(20 * 1024, "a");
  input.write(chunk20k);
  input.write(chunk20k);
  input.write("\n");
  input.write('{"jsonrpc":"2.0","id":3,"method":"ping"}\n');
  input.end();

  await handle.closed;
  assert.equal(outLines.length, 4);

  const actionRes = JSON.parse(outLines[1]) as {
    result: { structuredContent: { ok: boolean; status: string } };
  };
  assert.equal(actionRes.result.structuredContent.ok, true);
  assert.equal(actionRes.result.structuredContent.status, "won");

  const limitRes = JSON.parse(outLines[2]) as {
    error: { code: number; message: string };
  };
  assert.equal(limitRes.error.code, JSONRPC_INVALID_REQUEST);
  assert.equal(limitRes.error.message, "Request exceeds 32 KiB limit");

  assert.deepEqual(JSON.parse(outLines[3]), {
    jsonrpc: "2.0",
    id: 3,
    result: {},
  });
});
