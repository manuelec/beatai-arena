import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";

import {
  formatLiveSyncMarkdown,
  parseLiveSyncArgs,
  runLiveSyncAudit,
} from "../scripts/audit-live-sync.ts";
import { MCP_TOOLS } from "../src/mcp/manifest-catalog.ts";

function startMockLiveServer(overrides?: {
  omitLastTool?: boolean;
  oauthStatus?: number;
  badCatalogSchema?: boolean;
}): Promise<{
  server: http.Server;
  baseUrl: string;
}> {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");

    if (req.method === "GET" && url.pathname === "/api/arena/catalog") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          schemaVersion: overrides?.badCatalogSchema ? "0.9" : "1.0",
          locale: "en",
          weekly: new Array(7).fill({ slug: "sequence" }),
          trial: new Array(3).fill({ id: "t1" }),
          daily: { dateIso: "2026-12-26", mode: "weekend-4x4" },
        }),
      );
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/mcp/server-card") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          name: "xyz.beat-ai/arena",
          remotes: [
            { type: "streamable-http", url: "https://beat-ai.xyz/api/mcp" },
          ],
        }),
      );
      return;
    }

    if (
      req.method === "GET" &&
      url.pathname === "/.well-known/agent-card.json"
    ) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          name: "BeatAI Arena",
          supportedInterfaces: [{ protocolBinding: "JSONRPC" }],
        }),
      );
      return;
    }

    if (
      req.method === "GET" &&
      url.pathname === "/.well-known/ai-catalog.json"
    ) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          specVersion: "1.0",
          entries: [{ url: "https://beat-ai.xyz/api/mcp/server-card" }],
        }),
      );
      return;
    }

    if (
      req.method === "GET" &&
      url.pathname === "/.well-known/oauth-protected-resource"
    ) {
      res.writeHead(overrides?.oauthStatus ?? 404);
      res.end(overrides?.oauthStatus === 200 ? '{"ok":true}' : "Not Found");
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/mcp") {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
        id: number;
        method: string;
      };
      res.writeHead(200, { "Content-Type": "application/json" });
      if (body.method === "server/discover") {
        res.end(
          JSON.stringify({
            jsonrpc: "2.0",
            id: body.id,
            result: {
              protocolVersion: "2026-07-28",
              serverInfo: { name: "beatai-arena", version: "0.1.0" },
            },
          }),
        );
        return;
      }
      if (body.method === "tools/list") {
        const tools = overrides?.omitLastTool
          ? MCP_TOOLS.slice(0, -1)
          : MCP_TOOLS;
        res.end(
          JSON.stringify({
            jsonrpc: "2.0",
            id: body.id,
            result: { tools },
          }),
        );
        return;
      }
    }

    res.writeHead(404);
    res.end();
  });

  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        throw new Error("Unexpected server address");
      }
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

test("live-sync: parseLiveSyncArgs parses --base-url, --summary-file, --json, and BEATAI_LIVE_URL", () => {
  const fromEnv = parseLiveSyncArgs([], {
    BEATAI_LIVE_URL: "https://staging.beat-ai.xyz/",
  });
  assert.equal(fromEnv.baseUrl, "https://staging.beat-ai.xyz");
  assert.equal(fromEnv.json, false);

  const fromFlags = parseLiveSyncArgs(
    [
      "--base-url",
      "http://127.0.0.1:4321/",
      "--summary-file",
      "sum.md",
      "--json",
    ],
    {},
  );
  assert.equal(fromFlags.baseUrl, "http://127.0.0.1:4321");
  assert.equal(fromFlags.summaryFile, "sum.md");
  assert.equal(fromFlags.json, true);

  assert.throws(() => parseLiveSyncArgs(["--unknown"], {}));
});

test("live-sync: passes all 8 checks against a compliant local mock server", async () => {
  const { server, baseUrl } = await startMockLiveServer();
  try {
    const report = await runLiveSyncAudit({ baseUrl });
    assert.equal(report.ok, true, report.errors.join("; "));
    assert.equal(report.checks.length, 8);
    assert.equal(report.parityVectorsChecked, 16);
    assert.equal(report.errors.length, 0);
    const md = formatLiveSyncMarkdown(report);
    assert.match(md, /BeatAI Arena Live Sync Audit — PASS/);
    assert.match(md, /16\/16/);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("live-sync: fails on tool list mismatch or unexpected 200 on oauth-protected-resource", async () => {
  const { server, baseUrl } = await startMockLiveServer({
    omitLastTool: true,
    oauthStatus: 200,
    badCatalogSchema: true,
  });
  try {
    const report = await runLiveSyncAudit({ baseUrl });
    assert.equal(report.ok, false);
    assert.ok(report.errors.some((e) => e.includes("mcp-tools-list")));
    assert.ok(report.errors.some((e) => e.includes("oauth-404")));
    assert.ok(report.errors.some((e) => e.includes("arena-catalog")));
    const md = formatLiveSyncMarkdown(report);
    assert.match(md, /BeatAI Arena Live Sync Audit — FAIL/);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("live-sync: fails gracefully when server is unreachable", async () => {
  const report = await runLiveSyncAudit({
    baseUrl: "http://127.0.0.1:1",
    timeoutMs: 1_000,
  });
  assert.equal(report.ok, false);
  assert.ok(report.errors.length >= 7);
  // Local parity vectors still run and pass even if remote is unreachable
  const parityCheck = report.checks.find((c) => c.id === "parity-vectors");
  assert.equal(parityCheck?.ok, true);
});
