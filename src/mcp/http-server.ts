import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import {
  createBurstRateLimiter,
  extractRateLimitHint,
  type BurstRateLimiter,
} from "../sparring/session-token.ts";
import { buildServerCard } from "./arena-service.ts";
import {
  buildMcpCorsHeaders,
  handleMcpJsonRpc,
  isAllowedOrigin,
  type McpHandlerOptions,
} from "./jsonrpc-handler.ts";
import {
  JSONRPC_INVALID_REQUEST,
  JSONRPC_PARSE_ERROR,
  MAX_MCP_BODY_BYTES,
  MCP_RATE_LIMIT_ERROR,
  SERVER_INFO,
} from "./protocol-types.ts";

export type McpHttpServerOptions = McpHandlerOptions & {
  readonly host?: string;
  readonly port?: number;
  readonly rateLimiter?: BurstRateLimiter;
};

export type McpHttpServerHandle = {
  readonly server: Server;
  readonly host: string;
  readonly port: number;
  readonly url: string;
  close(): Promise<void>;
};

const UTF8_FATAL_DECODER = new TextDecoder("utf-8", { fatal: true });

function sendJson(
  res: ServerResponse,
  status: number,
  payload: unknown,
  headers: Record<string, string> = {},
): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...headers,
  });
  res.end(body);
}

async function readBodyWithByteLimit(
  req: IncomingMessage,
  maxBytes: number,
): Promise<
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly reason: "too-large" | "invalid-utf8" }
> {
  const rawLength = req.headers["content-length"];
  if (typeof rawLength === "string") {
    const parsedLength = Number(rawLength);
    if (Number.isFinite(parsedLength) && parsedLength > maxBytes) {
      req.resume();
      return { ok: false, reason: "too-large" };
    }
  }

  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    const finish = (
      result:
        | { readonly ok: true; readonly text: string }
        | { readonly ok: false; readonly reason: "too-large" | "invalid-utf8" },
    ): void => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    req.on("data", (chunk: Buffer | string) => {
      if (settled) return;
      const buf =
        typeof chunk === "string" ? Buffer.from(chunk, "utf8") : chunk;
      totalBytes += buf.byteLength;
      if (totalBytes > maxBytes) {
        req.destroy();
        finish({ ok: false, reason: "too-large" });
        return;
      }
      chunks.push(buf);
    });

    req.on("end", () => {
      if (settled) return;
      const merged = Buffer.concat(chunks, totalBytes);
      try {
        const text = UTF8_FATAL_DECODER.decode(merged);
        finish({ ok: true, text });
      } catch {
        finish({ ok: false, reason: "invalid-utf8" });
      }
    });

    req.on("error", () => {
      finish({ ok: false, reason: "invalid-utf8" });
    });
  });
}

function headerToString(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function formatHttpHost(host: string): string {
  if (host.includes(":") && !host.startsWith("[") && !host.endsWith("]")) {
    return `[${host}]`;
  }
  return host;
}

export async function startMcpHttpServer(
  options?: McpHttpServerOptions,
): Promise<McpHttpServerHandle> {
  const host = options?.host ?? "127.0.0.1";
  const requestedPort = options?.port ?? 3333;
  const rateLimiter =
    options?.rateLimiter ??
    createBurstRateLimiter({
      windowMs: 10_000,
      maxRequests: 60,
      maxBuckets: 1_024,
    });

  const urlHost = formatHttpHost(host);

  const server = createServer(async (req, res) => {
    const method = (req.method ?? "GET").toUpperCase();
    let requestUrl: URL;
    try {
      requestUrl = new URL(
        req.url ?? "/",
        `http://${urlHost}:${requestedPort}`,
      );
    } catch {
      sendJson(res, 400, {
        jsonrpc: "2.0",
        id: null,
        error: { code: JSONRPC_INVALID_REQUEST, message: "Invalid Request" },
      });
      return;
    }
    const pathname = requestUrl.pathname;

    if (pathname === "/health") {
      if (method !== "GET") {
        sendJson(res, 405, { error: "Method Not Allowed" }, { Allow: "GET" });
        return;
      }
      sendJson(res, 200, {
        ok: true,
        name: SERVER_INFO.name,
        version: SERVER_INFO.version,
      });
      return;
    }

    if (pathname === "/api/mcp/server-card") {
      if (method === "OPTIONS") {
        res.writeHead(204, {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Accept",
        });
        res.end();
        return;
      }
      if (method !== "GET") {
        sendJson(
          res,
          405,
          { error: "Method Not Allowed" },
          { Allow: "GET, OPTIONS" },
        );
        return;
      }
      const addr = server.address();
      const activePort =
        addr && typeof addr === "object" ? addr.port : requestedPort;
      const card = buildServerCard(`http://${urlHost}:${activePort}/api/mcp`);
      res.writeHead(200, {
        "Content-Type": "application/mcp-server-card+json; charset=utf-8",
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
        Link: '<https://beat-ai.xyz/llms.txt>; rel="describedby"',
        "Access-Control-Allow-Origin": "*",
      });
      res.end(JSON.stringify(card));
      return;
    }

    if (pathname !== "/api/mcp") {
      sendJson(res, 404, { error: "Not found" });
      return;
    }

    const origin = headerToString(req.headers.origin) ?? null;
    if (!isAllowedOrigin(origin)) {
      sendJson(res, 403, {
        jsonrpc: "2.0",
        id: null,
        error: { code: JSONRPC_INVALID_REQUEST, message: "Forbidden origin" },
      });
      return;
    }

    const corsHeaders = buildMcpCorsHeaders(origin);

    if (method === "OPTIONS") {
      res.writeHead(204, corsHeaders);
      res.end();
      return;
    }

    if (method === "GET") {
      sendJson(
        res,
        405,
        {
          jsonrpc: "2.0",
          id: null,
          error: {
            code: JSONRPC_INVALID_REQUEST,
            message:
              "Stateless Streamable HTTP endpoint: use POST for JSON-RPC requests (GET SSE stream is disabled).",
          },
        },
        {
          ...corsHeaders,
          Allow: "POST, DELETE, OPTIONS",
        },
      );
      return;
    }

    if (method === "DELETE") {
      sendJson(res, 200, { ok: true }, corsHeaders);
      return;
    }

    if (method !== "POST") {
      sendJson(
        res,
        405,
        { error: "Method Not Allowed" },
        { ...corsHeaders, Allow: "POST, DELETE, OPTIONS" },
      );
      return;
    }

    const burst = rateLimiter.check(extractRateLimitHint(req.headers));
    if (!burst.allowed) {
      sendJson(
        res,
        429,
        {
          jsonrpc: "2.0",
          id: null,
          error: {
            code: MCP_RATE_LIMIT_ERROR,
            message: "Rate limit exceeded. Retry shortly.",
            data: { retryAfterSeconds: burst.retryAfterSeconds },
          },
        },
        {
          ...corsHeaders,
          "Retry-After": String(burst.retryAfterSeconds),
        },
      );
      return;
    }

    const contentType = headerToString(req.headers["content-type"]);
    if (contentType !== undefined) {
      const mediaType = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
      if (mediaType.length > 0 && mediaType !== "application/json") {
        sendJson(
          res,
          415,
          {
            jsonrpc: "2.0",
            id: null,
            error: {
              code: JSONRPC_INVALID_REQUEST,
              message: "Unsupported Content-Type: expected application/json",
            },
          },
          corsHeaders,
        );
        return;
      }
    }

    const read = await readBodyWithByteLimit(req, MAX_MCP_BODY_BYTES);
    if (!read.ok) {
      if (read.reason === "too-large") {
        sendJson(
          res,
          413,
          {
            jsonrpc: "2.0",
            id: null,
            error: {
              code: JSONRPC_INVALID_REQUEST,
              message: "Request body exceeds 32 KiB limit",
            },
          },
          corsHeaders,
        );
        return;
      }
      sendJson(
        res,
        400,
        {
          jsonrpc: "2.0",
          id: null,
          error: { code: JSONRPC_PARSE_ERROR, message: "Parse error" },
        },
        corsHeaders,
      );
      return;
    }

    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(read.text);
    } catch {
      sendJson(
        res,
        400,
        {
          jsonrpc: "2.0",
          id: null,
          error: { code: JSONRPC_PARSE_ERROR, message: "Parse error" },
        },
        corsHeaders,
      );
      return;
    }

    const headerMap: Record<string, string | undefined> = {
      "mcp-protocol-version": headerToString(
        req.headers["mcp-protocol-version"],
      ),
      "mcp-method": headerToString(req.headers["mcp-method"]),
      "mcp-name": headerToString(req.headers["mcp-name"]),
    };

    const result = await handleMcpJsonRpc(parsedBody, headerMap, options);
    const responseHeaders: Record<string, string> = {
      ...corsHeaders,
      ...result.headers,
    };

    if (result.body === null) {
      res.writeHead(result.httpStatus, responseHeaders);
      res.end();
      return;
    }

    sendJson(res, result.httpStatus, result.body, responseHeaders);
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(requestedPort, host, () => {
      server.off("error", reject);
      resolve();
    });
  });

  const addr = server.address();
  const actualPort =
    addr && typeof addr === "object" ? addr.port : requestedPort;

  return {
    server,
    host,
    port: actualPort,
    url: `http://${urlHost}:${actualPort}`,
    close(): Promise<void> {
      return new Promise((resolve, reject) => {
        server.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
    },
  };
}
