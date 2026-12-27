<p align="center">
  <img src="assets/logo.svg" alt="BeatAI Arena" width="96" height="96" />
</p>

# BeatAI Arena

> _Humans used to build the trap. Now AI does._

Open-source, zero-dependency TypeScript engines, multilingual offline practice packs, dark-first Terminal TUI (`beatai-play`), and universal MCP Apps server (`https://beat-ai.xyz/api/mcp`) for BeatAI's Humans-vs-AI cognitive challenges across **Italian, English, French, and Spanish (`IT / EN / FR / ES`)**.

---

## Install Across 12+ AI Platforms

| Platform                         | 1-Click / Quick Setup                                                                                                                                                   |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Claude Web & Desktop**         | Add Remote MCP connector `https://beat-ai.xyz/api/mcp`, or build `.mcpb` Desktop Bundle via `node scripts/pack-mcpb.mjs` (`mcpb/manifest.json` v0.3)                    |
| **Claude Code**                  | `claude mcp add --transport http beatai-arena https://beat-ai.xyz/api/mcp` or install plugin `.claude-plugin/marketplace.json` (`/daily`, `/sprint`, `/spar`, `/score`) |
| **Claude Code Idle Mod**         | Opt-in `beatai-idle-mod` from `.claude-plugin/marketplace.json` (`plugins/beatai-idle-mod/`) for the `AbovePrompt` sparring bar                                         |
| **ChatGPT (MCP Apps)**           | Developer Mode -> New Connector -> `https://beat-ai.xyz/api/mcp`                                                                                                        |
| **OpenAI Codex**                 | Install `.codex-plugin/plugin.json` via `.agents/plugins/marketplace.json` or `codex mcp add beatai-arena --url https://beat-ai.xyz/api/mcp`                            |
| **Google Antigravity**           | Add `.antigravity-plugin/plugin.json` (`mcp_config.json` + anti-spoiler rules)                                                                                          |
| **Gemini CLI**                   | `gemini extensions install https://github.com/manuelec/beatai-arena` (`gemini-extension.json` + `/daily`, `/sprint`, `/spar`, `/score`)                                 |
| **VS Code Copilot**              | `code --add-mcp '{"name":"beatai-arena","type":"http","url":"https://beat-ai.xyz/api/mcp"}'`                                                                            |
| **Cursor**                       | Install `.cursor-plugin/plugin.json` or add `.mcp.json` (`https://beat-ai.xyz/api/mcp`)                                                                                 |
| **Grok Build**                   | Import `.cursor-plugin/plugin.json` / `.mcp.json` Streamable HTTP endpoint `https://beat-ai.xyz/api/mcp`                                                                |
| **Goose**                        | `goose configure` -> Add Extension -> Remote Extension (Streamable HTTP) -> `https://beat-ai.xyz/api/mcp`                                                               |
| **Official MCP Registry**        | Published via `server.json` (`io.github.manuelec/beatai-arena`)                                                                                                         |
| **Terminal TUI (`beatai-play`)** | `npx beatai-play --game daily --locale en` (or `beatai-arena play --game trial`)                                                                                        |

---

## Terminal TUI (`beatai-play`)

Built with zero runtime dependencies (`"dependencies": {}`), dark-first TrueColor/256-color ANSI palette (`#121317`, `#2e96ff`, `#34d399`, `#fbbf24`, `#fb7185`), `NO_COLOR` / non-TTY ASCII fallback, and `80×24` split-pane layout:

```bash
# Play today's La Talpa daily deduction dossier (Mon–Fri 3×4, Sat 4×4, Sun Bluff)
npx beatai-play --game daily --locale en

# Play 60-second Processo AI interrogation
npx beatai-play --game trial --locale it

# Play any of the 7 weekly challenges (offline-capable)
npx beatai-play --game connections --level intermediate --locale en --offline
npx beatai-play --game sudoku --level advanced
npx beatai-play --game firewall --level intermediate
```

Supported `--game` values: `daily`, `trial`, `sequence`, `connections`, `reasoning` (`ai-reasoning-error`), `circuit`, `sudoku`, `word-grid`, `firewall`. Pass `--stdin` for deterministic line-based automation.

---

## What Is Included

- **6 Pure Deterministic MIT Engines (`src/engines/`):**
  - _La Talpa / The Mole_ (`daily-deduction/`) — bit-exact daily cascade deduction (`standard` 3×4, Saturday `weekend-4x4`, Sunday `bluff` lying moles) enforcing all 5 Inviolable Laws, with share-card builder and 30-day multi-strategy Sentinel.
  - _Circuit Path_ (`circuit-path/`) — Hamiltonian path solver, generator, and playable round engine.
  - _Sudoku 9×9_ (`sudoku/`) — human-technique grader, exact-solution solver, deterministic generator, and playable state engine.
  - _Word Mesh_ (`word-grid/`) — 4×4 Boggle-style solver, generator, and 4-locale dictionaries (`IT / EN / FR / ES`).
  - _Firewall Defense_ (`firewall-defense/`) — deterministic fixed-point tower-defense simulator, balance analyzer, and procedural weekly generator.
  - _The Trial / Midnight Interrogatorio_ (`trial/`) — 3 investigative dossiers × 4 locales with strict anti-spoiler public projections (`toPublicTrialStep`).
- **Curated MIT Offline Practice Packs (`src/practice/`):**
  - 96 original puzzles across 4 locales (36 _Sequences_, 36 _Connections_ boards, 24 _Catch the Bluff_ reasoning dossiers) with deterministic feasibility checks, anti-cluster board shuffling, and strict zero-leak public projections.
- **MCP Server & Zero-Dep TUI (`src/mcp/`, `src/tui/`):**
  - Dual-transport MCP server (`--stdio` and `--http`), 10 alphabetically sorted tools, dark-first MCP Apps UIs, `bsc1` sparring tokens, and `beatai-play` terminal TUI.
- **Governance & Cross-Repo Parity (`scripts/`, `tests/`):**
  - `scripts/audit-hygiene.ts` enforces zero runtime deps, zero unused devDeps, zero orphans, `<= 900`-line `.ts` ceiling, runtime/IO purity, and zero leak/secret exposure.
  - `scripts/audit-sentinel.ts` runs the 30-day rolling multi-strategy + 3-lives + 4-locale linguistics + copy fairness audit.
  - `scripts/audit-manifests.ts` validates all 12+ platform manifests and collision guards.

---

## Local Development

Requires **Node.js >= 22.0.0**.

```bash
npm install
npm run format:check
npm run typecheck
npm run build
npm run audit:hygiene
npm run audit:sentinel
npm run audit:manifests
npm test
```

## License

MIT — see [LICENSE](LICENSE). Security details in [SECURITY.md](SECURITY.md); contribution rules in [CONTRIBUTING.md](CONTRIBUTING.md).
