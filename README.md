<p align="center">
  <img src="assets/logo.svg" alt="BeatAI Arena" width="88" height="88" />
</p>

<h1 align="center">BeatAI Arena</h1>

<p align="center">
  <em>Humans used to build the trap. Now AI does.</em>
</p>

<p align="center">
  <a href="https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=BeatAI%20Arena&connectorUrl=https%3A%2F%2Fbeat-ai.xyz%2Fapi%2Fmcp"><img src="https://img.shields.io/badge/Add_to-Claude-D97757?logo=claude&logoColor=white" alt="Add to Claude" /></a>
  <a href="https://glama.ai/mcp/connectors/io.github.manuelec/beatai-arena"><img src="https://glama.ai/mcp/connectors/io.github.manuelec/beatai-arena/badges/score.svg" alt="BeatAI Arena on Glama" /></a>
  <a href="https://vscode.dev/redirect?url=vscode%3Amcp%2Finstall%3F%257B%2522name%2522%253A%2522beatai-arena%2522%252C%2522type%2522%253A%2522http%2522%252C%2522url%2522%253A%2522https%3A%2F%2Fbeat-ai.xyz%2Fapi%2Fmcp%2522%257D"><img src="https://img.shields.io/badge/Install_in-VS_Code-007ACC?logo=visualstudiocode&logoColor=white" alt="Install in VS Code" /></a>
  <a href="https://cursor.com/install-mcp?name=beatai-arena&config=eyJ1cmwiOiJodHRwczovL2JlYXQtYWkueHl6L2FwaS9tY3AifQ%3D%3D"><img src="https://img.shields.io/badge/Install_in-Cursor_/_Grok_Build-18191D" alt="Install in Cursor / Grok Build" /></a>
</p>

<p align="center">
  Short, sharp logic and deduction games for the 5–10 minutes you spend waiting on a build, a test suite, or a coding agent.<br />
  Free, MIT-licensed, zero runtime dependencies, no accounts, no tracking.
</p>

---

Most of us wait on machines all day. Instead of doomscrolling between prompts or test runs, BeatAI Arena puts the games of [beat-ai.xyz](https://beat-ai.xyz) where you already work: inside your AI assistant, your editor, or a terminal pane.

Made by humans, for humans — in **Italian, English, French, and Spanish**.

## How it works

1. **Play a round without leaving your workflow.** Pick today's deduction dossier (_La Talpa / The Mole_), the 60-second AI interrogation (_Processo / The Trial_), or any of the 7 weekly games.
2. **Play blind, with real stakes.** Every game has a fair rule set: guesses cost lives, clues stay useful until the end, and answers never sit in the payload waiting to be peeked at.
3. **Dare your AI to try the same board.** When you finish a round of _La Talpa_, the server gives you a signed commitment token (`bsc1`). Hand it to your AI in a fresh session and compare accuracy and surviving lives — never clock speed, because comparing a human reading a board against a script makes no sense.

You can play completely offline with the bundled MIT engines and practice packs, or point any MCP client at the read-only remote endpoint (`https://beat-ai.xyz/api/mcp`) once it is deployed.

## Try it right now

Requires **Node.js >= 22.0.0**.

```bash
git clone https://github.com/manuelec/beatai-arena.git
cd beatai-arena
npm install
npm run build

# Today's daily deduction dossier (Mon–Fri 3×4, Sat 4×4, Sun Bluff)
node dist/play.mjs --game daily --locale en

# 60-second AI interrogation
node dist/play.mjs --game trial --locale it

# Offline practice packs & procedural weekly games
node dist/play.mjs --game connections --level intermediate --locale en --offline
node dist/play.mjs --game sudoku --level advanced
node dist/play.mjs --game firewall --level intermediate
```

Supported `--game` values: `daily`, `trial`, `sequence`, `connections`, `reasoning` (`ai-reasoning-error`), `circuit`, `sudoku`, `word-grid`, `firewall`.

Pass `--stdin` for line-by-line input (handy for scripts and tests), or set `NO_COLOR=1` if you prefer plain text. The terminal UI uses an `80×24` layout designed for side-by-side panes while something compiles next to it.

To run the MCP server locally over `stdio` or HTTP:

```bash
# stdio (for desktop clients and editors)
node dist/cli.mjs --stdio

# local Streamable HTTP server (Origin-checked, 32 KiB body cap)
node dist/cli.mjs --http --port 3333

# compare a finished human run (bsc1 token) against an AI run
node dist/cli.mjs score --help
```

## Connect an AI host or editor

All manifests live right in this repository so you can wire up whichever tool you already use.

| Host                       | Setup                                                                                                                                                                            |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Claude Code**            | `claude mcp add --transport http beatai-arena https://beat-ai.xyz/api/mcp` or install the plugin from `.claude-plugin/marketplace.json` (`/daily`, `/sprint`, `/spar`, `/score`) |
| **Claude Code (idle bar)** | Optional opt-in plugin `beatai-idle-mod` inside `.claude-plugin/marketplace.json` (`plugins/beatai-idle-mod/`). Never enabled by default.                                        |
| **Claude Web & Desktop**   | Add remote MCP connector `https://beat-ai.xyz/api/mcp`, or build a local `.mcpb` bundle with `node scripts/pack-mcpb.mjs` (`mcpb/manifest.json` v0.3).                           |
| **ChatGPT (MCP Apps)**     | Developer Mode -> New Connector -> `https://beat-ai.xyz/api/mcp`                                                                                                                 |
| **OpenAI Codex**           | Install `.codex-plugin/plugin.json` via `.agents/plugins/marketplace.json`, or run `codex mcp add beatai-arena --url https://beat-ai.xyz/api/mcp`                                |
| **Google Antigravity**     | Add `.antigravity-plugin/plugin.json` (uses `mcp_config.json` + anti-spoiler rules)                                                                                              |
| **Gemini CLI**             | `gemini extensions install https://github.com/manuelec/beatai-arena` (`gemini-extension.json` + `/daily`, `/sprint`, `/spar`, `/score`)                                          |
| **VS Code Copilot**        | `code --add-mcp '{"name":"beatai-arena","type":"http","url":"https://beat-ai.xyz/api/mcp"}'`                                                                                     |
| **Cursor**                 | Install `.cursor-plugin/plugin.json` or drop `.mcp.json` into your workspace                                                                                                     |
| **Grok Build**             | Point Streamable HTTP at `https://beat-ai.xyz/api/mcp` (or reuse `.cursor-plugin/plugin.json` / `.mcp.json`)                                                                     |
| **Goose**                  | `goose configure` -> Remote Extension (Streamable HTTP) -> `https://beat-ai.xyz/api/mcp`                                                                                         |
| **Official MCP Registry**  | Metadata ready in `server.json` (`io.github.manuelec/beatai-arena`)                                                                                                              |

> Note: the remote endpoint `https://beat-ai.xyz/api/mcp` is served by the companion BeatAI site backend. If it is offline or you have no internet, the local server (`dist/cli.mjs`) and terminal UI (`dist/play.mjs`) fall back cleanly to the bundled engines and practice packs.

## Five rules we don't bend

For every daily deduction game (_La Talpa / The Mole_ and whatever comes next), we enforce five rules in code and in CI:

1. **Every unforced guess costs a real life (`♥♥♥`).** No free radar clicks or unpenalized probes.
2. **No dead clues.** Every revealed clue (except the final cell) must constrain at least one hidden cell.
3. **No synthetic timers vs. human time.** Humans read and think; scripts loop. Scorecards compare accuracy and surviving lives only.
4. **No mode or archive switchers mid-game.** You can only switch modes or open past dossiers after the round ends.
5. **Continuous verification in 4 languages.** `npm run audit:sentinel` simulates a rolling 30-day calendar across multiple strategies, checks multi-card hints on weekend/bluff boards, and checks IT/EN/FR/ES copy and grammar.

## What's inside

- **`src/engines/`** — 6 pure, deterministic, zero-I/O TypeScript engines (MIT):
  - `daily-deduction/` — _La Talpa / The Mole_ (Mon–Fri 3×4, Saturday 4×4, Sunday Bluff with lying suspects), share card builder, and 30-day Sentinel.
  - `trial/` — _Processo / Midnight Interrogatorio_ (3 investigative dossiers × 4 locales, anti-spoiler public projections).
  - `firewall-defense/` — deterministic fixed-point tower-defense simulator and weekly generator.
  - `circuit-path/` — Hamiltonian path puzzle generator and solver.
  - `sudoku/` — 9×9 generator, unique-solution solver, and human-technique grader.
  - `word-grid/` — 4×4 word mesh solver and IT/EN/FR/ES dictionaries.
- **`src/practice/`** — 96 original MIT-licensed offline puzzles across 4 locales (36 _Sequences_, 36 _Connections_, 24 _Catch the Bluff_ reasoning dossiers). Zero overlap with live weekly puzzles on `beat-ai.xyz`.
- **`src/sparring/`** — domain-separated HMAC-SHA256 tokens (`bms1` session, `bsc1` human commitment) for blind "Beat Your AI" runs.
- **`src/mcp/`** — dual-transport MCP server (`stdio` and Streamable HTTP), 10 tools, and zero-CDN dark-first MCP Apps UIs.
- **`src/tui/`** — `beatai-play` terminal UI with TrueColor/256-color palette and plain ASCII fallback.
- **`scripts/`** — strict repo hygiene (`audit-hygiene.ts`), 30-day Sentinel (`audit-sentinel.ts`), manifest cross-checks (`audit-manifests.ts`), live read-only sync check (`audit-live-sync.ts`), bundler (`build.mjs`), and `.mcpb` packer (`pack-mcpb.mjs`).

## Why this repo is separate from beat-ai.xyz

This repository is the **open-source client, game engines, and plugin pack**. It never touches the production database, never holds secrets, and never submits ranked scores.

The website backend at [beat-ai.xyz](https://beat-ai.xyz) handles the weekly editorial pipeline, official ranked Season 1 leaderboards, and the remote `/api/mcp` and `/api/arena/*` read-only endpoints. Keeping them separate means anyone can inspect, fork, run, or package these games under MIT without exposing private infrastructure or weekly solutions.

## Run the checks yourself

```bash
npm run format:check
npm run typecheck
npm run build
npm run audit:hygiene
npm run audit:sentinel
npm run audit:manifests
npm test
```

## Contributing & Security

- Found a bug, a rough translation, or want to add an original practice puzzle? Read [CONTRIBUTING.md](CONTRIBUTING.md).
- Found a spoiler leak, token issue, or security bug? Please report it privately via [SECURITY.md](SECURITY.md) instead of opening a public issue.
- Community expectations live in [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE) — © 2026 BeatAI / manuelec. Privacy details in [PRIVACY.md](PRIVACY.md) and [beat-ai.xyz/en/privacy](https://beat-ai.xyz/en/privacy); terms in [beat-ai.xyz/en/termini](https://beat-ai.xyz/en/termini). PNG icon fallback for directories lives at `assets/icon-512.png`.
