import { StringDecoder } from "node:string_decoder";
import { handleMcpJsonRpc, type McpHandlerOptions } from "./jsonrpc-handler.ts";
import {
  JSONRPC_INVALID_REQUEST,
  JSONRPC_PARSE_ERROR,
  MAX_MCP_BODY_BYTES,
} from "./protocol-types.ts";

export type StdioServerOptions = McpHandlerOptions & {
  readonly input?: NodeJS.ReadableStream;
  readonly output?: NodeJS.WritableStream;
  readonly errorOutput?: NodeJS.WritableStream;
};

export type StdioServerHandle = {
  readonly closed: Promise<void>;
  close(): void;
};

/**
 * Starts a newline-delimited JSON-RPC 2.0 MCP server over `stdin`/`stdout`.
 * Never writes diagnostic logs to `stdout`.
 */
export function startMcpStdioServer(
  options?: StdioServerOptions,
): StdioServerHandle {
  const input = options?.input ?? process.stdin;
  const output = options?.output ?? process.stdout;
  const errorOutput = options?.errorOutput ?? process.stderr;

  const decoder = new StringDecoder("utf8");
  let buffer = "";
  let discardingOversizedLine = false;
  let queue: Promise<void> = Promise.resolve();
  let isClosed = false;

  let resolveClosed!: () => void;
  const closed = new Promise<void>((resolve) => {
    resolveClosed = resolve;
  });

  function writeJsonLine(payload: unknown): void {
    if (isClosed) return;
    output.write(`${JSON.stringify(payload)}\n`);
  }

  async function processLine(rawLine: string): Promise<void> {
    const trimmed = rawLine.trim();
    if (trimmed.length === 0) return;

    if (Buffer.byteLength(trimmed, "utf8") > MAX_MCP_BODY_BYTES) {
      writeJsonLine({
        jsonrpc: "2.0",
        id: null,
        error: {
          code: JSONRPC_INVALID_REQUEST,
          message: "Request exceeds 32 KiB limit",
        },
      });
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      writeJsonLine({
        jsonrpc: "2.0",
        id: null,
        error: {
          code: JSONRPC_PARSE_ERROR,
          message: "Parse error",
        },
      });
      return;
    }

    const res = await handleMcpJsonRpc(parsed, {}, options);
    if (res.body !== null) {
      writeJsonLine(res.body);
    }
  }

  function enqueueLine(line: string): void {
    queue = queue.then(() =>
      processLine(line).catch((err) => {
        const msg = err instanceof Error ? err.message : String(err);
        errorOutput.write(`[beatai-arena mcp stdio] ${msg}\n`);
      }),
    );
  }

  function emitBodyLimitError(): void {
    queue = queue.then(() => {
      writeJsonLine({
        jsonrpc: "2.0",
        id: null,
        error: {
          code: JSONRPC_INVALID_REQUEST,
          message: "Request exceeds 32 KiB limit",
        },
      });
    });
  }

  function appendDecoded(text: string): void {
    let remaining = text;
    while (remaining.length > 0) {
      const newlineIdx = remaining.indexOf("\n");
      if (newlineIdx === -1) {
        if (discardingOversizedLine) {
          return;
        }
        buffer += remaining;
        if (Buffer.byteLength(buffer, "utf8") > MAX_MCP_BODY_BYTES) {
          buffer = "";
          discardingOversizedLine = true;
          emitBodyLimitError();
        }
        return;
      }

      const segment = remaining.slice(0, newlineIdx);
      remaining = remaining.slice(newlineIdx + 1);

      if (discardingOversizedLine) {
        discardingOversizedLine = false;
        buffer = "";
        continue;
      }

      const fullLine = buffer + segment;
      buffer = "";
      if (Buffer.byteLength(fullLine, "utf8") > MAX_MCP_BODY_BYTES) {
        emitBodyLimitError();
      } else {
        enqueueLine(fullLine);
      }
    }
  }

  function onData(chunk: Buffer | string): void {
    if (isClosed) return;
    const decoded = typeof chunk === "string" ? chunk : decoder.write(chunk);
    appendDecoded(decoded);
  }

  function finalize(): void {
    if (isClosed) return;
    const flushed = decoder.end();
    if (flushed.length > 0) {
      appendDecoded(flushed);
    }
    if (!discardingOversizedLine && buffer.trim().length > 0) {
      const remaining = buffer;
      buffer = "";
      enqueueLine(remaining);
    } else {
      buffer = "";
    }
    void queue.finally(() => {
      isClosed = true;
      input.off("data", onData);
      input.off("end", onEnd);
      input.off("error", onError);
      resolveClosed();
    });
  }

  function onEnd(): void {
    finalize();
  }

  function onError(err: Error): void {
    errorOutput.write(
      `[beatai-arena mcp stdio] stream error: ${err.message}\n`,
    );
    finalize();
  }

  input.on("data", onData);
  input.on("end", onEnd);
  input.on("error", onError);
  if ("resume" in input && typeof input.resume === "function") {
    input.resume();
  }

  return {
    closed,
    close(): void {
      finalize();
    },
  };
}
