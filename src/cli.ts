import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { DEFAULT_LOCALE, type Locale } from "./engines/types.ts";
import { buildArenaScoreboard } from "./mcp/arena-service.ts";
import { startMcpHttpServer } from "./mcp/http-server.ts";
import { SERVER_INFO } from "./mcp/protocol-types.ts";
import { startMcpStdioServer } from "./mcp/stdio.ts";
import {
  formatSparringPrompt,
  parseLocaleValue,
} from "./sparring/daily-render.ts";
import { verifySparringCommit } from "./sparring/session-token.ts";
import { runPlayTui } from "./tui/index.ts";

export type CliIo = {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
};

const DEFAULT_IO: CliIo = {
  stdout: (text) => process.stdout.write(text),
  stderr: (text) => process.stderr.write(text),
};

const HELP_TEXT = `beatai-arena v${SERVER_INFO.version} — BeatAI Humans-vs-AI Arena & MCP Server

Usage:
  beatai-arena [mcp | --stdio]              Start MCP JSON-RPC 2.0 server over stdin/stdout (default)
  beatai-arena --http [--port N] [--host H] Start local Streamable HTTP MCP server (default host 127.0.0.1, port 3333)
  beatai-arena score [--locale it|en|fr|es] [--offline]
                                            Print Humans vs AI weighted Season scoreboard
  beatai-arena spar [--commit <bsc1...>] [--locale it|en|fr|es]
                                            Verify a sparring commit token or print sparring instructions
  beatai-arena play [options]               Interactive Dark-First Terminal TUI (9 games)
  beatai-arena --version                    Print version
  beatai-arena --help                       Show this help message
`;

function takeFlagValue(
  args: readonly string[],
  index: number,
  flagName: string,
): { readonly value: string; readonly nextIndex: number } {
  const arg = args[index];
  const eqIdx = arg.indexOf("=");
  if (eqIdx !== -1) {
    const val = arg.slice(eqIdx + 1);
    if (!val) throw new Error(`Missing value for ${flagName}`);
    return { value: val, nextIndex: index };
  }
  const next = args[index + 1];
  if (next === undefined || next.startsWith("--")) {
    throw new Error(`Missing value for ${flagName}`);
  }
  return { value: next, nextIndex: index + 1 };
}

function parseLocaleFlag(raw: string): Locale {
  const parsed = parseLocaleValue(raw);
  if (!parsed) {
    throw new Error(
      `Unsupported locale '${raw}'. Expected one of: it, en, fr, es.`,
    );
  }
  return parsed;
}

export async function runCli(
  argv: readonly string[],
  io: CliIo = DEFAULT_IO,
): Promise<number> {
  if (argv.includes("--version") || argv.includes("-v")) {
    io.stdout(`${SERVER_INFO.name} ${SERVER_INFO.version}\n`);
    return 0;
  }

  if (argv.includes("--help") || argv.includes("-h")) {
    io.stdout(HELP_TEXT);
    return 0;
  }

  const first = argv[0];

  if (
    first === undefined ||
    first === "mcp" ||
    first === "--stdio" ||
    first === "stdio"
  ) {
    if (argv.length > 1) {
      io.stderr(
        `Unexpected arguments for stdio MCP mode: ${argv.slice(1).join(" ")}\n`,
      );
      return 1;
    }
    const handle = startMcpStdioServer();
    const onSignal = (): void => {
      handle.close();
    };
    process.once("SIGINT", onSignal);
    process.once("SIGTERM", onSignal);
    await handle.closed;
    process.off("SIGINT", onSignal);
    process.off("SIGTERM", onSignal);
    return 0;
  }

  if (first === "--http") {
    let host = "127.0.0.1";
    let port = 3333;
    try {
      for (let i = 1; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg === "--host" || arg.startsWith("--host=")) {
          const res = takeFlagValue(argv, i, "--host");
          host = res.value;
          i = res.nextIndex;
        } else if (arg === "--port" || arg.startsWith("--port=")) {
          const res = takeFlagValue(argv, i, "--port");
          const parsedPort = Number(res.value);
          if (
            !Number.isInteger(parsedPort) ||
            parsedPort < 0 ||
            parsedPort > 65535
          ) {
            throw new Error(`Invalid port '${res.value}'. Expected 0..65535.`);
          }
          port = parsedPort;
          i = res.nextIndex;
        } else {
          throw new Error(`Unknown option '${arg}' for --http.`);
        }
      }
    } catch (err) {
      io.stderr(`${err instanceof Error ? err.message : String(err)}\n`);
      return 1;
    }

    const server = await startMcpHttpServer({ host, port });
    io.stderr(
      `BeatAI Arena MCP HTTP server listening on ${server.url}/api/mcp\n`,
    );
    await new Promise<void>((resolve) => {
      const shutdown = (): void => {
        void server.close().finally(resolve);
      };
      process.once("SIGINT", shutdown);
      process.once("SIGTERM", shutdown);
    });
    return 0;
  }

  if (first === "score") {
    let locale: Locale = DEFAULT_LOCALE;
    let offline = false;
    try {
      for (let i = 1; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg === "--offline") {
          offline = true;
        } else if (arg === "--locale" || arg.startsWith("--locale=")) {
          const res = takeFlagValue(argv, i, "--locale");
          locale = parseLocaleFlag(res.value);
          i = res.nextIndex;
        } else {
          throw new Error(`Unknown option '${arg}' for score.`);
        }
      }
    } catch (err) {
      io.stderr(`${err instanceof Error ? err.message : String(err)}\n`);
      return 1;
    }

    const board = await buildArenaScoreboard(locale, { offline });
    const lines = [
      `BeatAI Arena Scoreboard (${board.season.badgeCode}, ${board.source})`,
      `Humans: ${board.totals.humanPoints} pt (${board.totals.humanWins} wins) vs AI: ${board.totals.aiPoints} pt (${board.totals.aiWins} wins)`,
      `Attempts: ${board.totals.attempts}`,
      `Web: ${board.webUrl}`,
    ];
    io.stdout(`${lines.join("\n")}\n`);
    return 0;
  }

  if (first === "spar") {
    let locale: Locale = DEFAULT_LOCALE;
    let commitToken: string | null = null;
    try {
      for (let i = 1; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg === "--commit" || arg.startsWith("--commit=")) {
          const res = takeFlagValue(argv, i, "--commit");
          commitToken = res.value;
          i = res.nextIndex;
        } else if (arg === "--locale" || arg.startsWith("--locale=")) {
          const res = takeFlagValue(argv, i, "--locale");
          locale = parseLocaleFlag(res.value);
          i = res.nextIndex;
        } else {
          throw new Error(`Unknown option '${arg}' for spar.`);
        }
      }
    } catch (err) {
      io.stderr(`${err instanceof Error ? err.message : String(err)}\n`);
      return 1;
    }

    if (commitToken !== null) {
      const verified = verifySparringCommit(commitToken);
      if (!verified.ok) {
        io.stderr(
          `Invalid or expired sparring commit token (${verified.reason}).\n`,
        );
        return 1;
      }
      io.stdout(
        `${formatSparringPrompt(verified.payload, commitToken, verified.payload.loc)}\n`,
      );
      return 0;
    }

    io.stdout(`${formatSparringPrompt(null, null, locale)}\n`);
    return 0;
  }

  if (first === "play") {
    return runPlayTui(argv.slice(1), io);
  }

  io.stderr(
    `Unknown command '${first}'. Run 'beatai-arena --help' for usage.\n`,
  );
  return 1;
}

function isMainEntrypoint(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    const resolved = fs.realpathSync(path.resolve(entry));
    return import.meta.url === pathToFileURL(resolved).href;
  } catch {
    return false;
  }
}

if (isMainEntrypoint()) {
  runCli(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code;
    })
    .catch((err) => {
      process.stderr.write(
        `${err instanceof Error ? err.message : String(err)}\n`,
      );
      process.exitCode = 1;
    });
}
