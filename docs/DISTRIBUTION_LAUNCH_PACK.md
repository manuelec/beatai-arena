# BeatAI Arena — Distribution Launch Pack

Turnkey, zero-cost submission packets for distributing **BeatAI Arena** (`https://beat-ai.xyz/api/mcp`) across every major AI assistant, IDE, MCP directory, and developer community.

> **Core Invariants (Non-Negotiable):**
>
> - **100% Free & Unauthenticated:** `https://beat-ai.xyz/api/mcp` requires zero OAuth, zero API keys, and zero user accounts (`/.well-known/oauth-protected-resource` intentionally returns `404`).
> - **Zero-PII & Anti-Spoiler:** Public projections never expose `solution`, `identities`, `isLie`, or brute-forceable hashes.
> - **Web-Only Ranked Scoreboard:** MCP / CLI / TUI sessions are read-only and unranked; official Humans-vs-AI ranked matches (`Medium` / `Hard`) run exclusively on `https://beat-ai.xyz/gioca/*`.

---

## 1. Official MCP Registry (`io.github.manuelec/beatai-arena`)

- **Manifest:** [`server.json`](../server.json) (`$schema: https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json`)
- **Server Name:** `io.github.manuelec/beatai-arena`
- **Remote Transport:** `streamable-http` -> `https://beat-ai.xyz/api/mcp`
- **Discovery Card:** `https://beat-ai.xyz/api/mcp/server-card` (`xyz.beat-ai/arena`)
- **Authentication:** GitHub OIDC (`permissions: id-token: write`) automated in [`.github/workflows/release.yml`](../.github/workflows/release.yml) on `v*` tag push:

```bash
# Automated in .github/workflows/release.yml on git tag v*
mcp-publisher login github-oidc
mcp-publisher publish
```

---

## 2. Anthropic Claude Directory / Connectors & Claude Code Marketplace

### A. Claude Web & Desktop (Remote Connector & `.mcpb`)

- **Connector URL:** `https://beat-ai.xyz/api/mcp`
- **Auth Type:** None (Public unauthenticated Streamable HTTP MCP + `ui://` MCP Apps)
- **Desktop Bundle (`.mcpb`):** Built via `node scripts/pack-mcpb.mjs` (`mcpb/manifest.json` v0.3) and attached to every GitHub Release (`dist/beatai-arena.mcpb`).
- **Directory Listing Copy:**
  - **Name:** `BeatAI Arena`
  - **Tagline:** `Humans used to build the trap. Now AI does.`
  - **Description:** `Play 7 weekly Humans-vs-AI logic & tactics challenges, the daily La Talpa cascade-deduction dossier (3-lives pure deduction), and 60-second Processo AI interrogations natively inside Claude with dark-first MCP Apps UIs — or challenge your AI in Beat-Your-AI Sparring.`
  - **Category:** `Games & Puzzles` / `Developer Productivity`
  - **Languages:** `IT / EN / FR / ES`
  - **Privacy / Terms:** `https://beat-ai.xyz/en/privacy` · `https://beat-ai.xyz/en/termini`

### B. Claude Code Plugin Marketplace

- **Manifest:** [`.claude-plugin/marketplace.json`](../.claude-plugin/marketplace.json)
- **Plugins Included:**
  1. `beatai-arena` — Remote MCP + `/daily`, `/sprint`, `/spar`, `/score` slash commands + `beatai-arena` skill.
  2. `beatai-idle-mod` (`plugins/beatai-idle-mod/`) — Opt-in `AbovePrompt` sparring status bar while coding.
- **Install Command:**
  ```bash
  claude mcp add --transport http beatai-arena https://beat-ai.xyz/api/mcp
  ```

---

## 3. OpenAI ChatGPT MCP Apps & OpenAI Codex Plugin

### A. ChatGPT Developer Mode / MCP Apps Connector

- **MCP Endpoint:** `https://beat-ai.xyz/api/mcp`
- **Protocol Support:** `2026-07-28` and `2025-11-25` (`ui://` interactive dark-first HTML resources with strict CSP, zero external CDNs).
- **Tool Visibility:** `beatai_catalog`, `beatai_play_daily`, `beatai_play_weekly`, `beatai_play_trial`, `beatai_scoreboard`, `beatai_spar_start`, `beatai_spar_move` (`["model", "app"]`); `beatai_app_*` mutators restricted to `["app"]` only.
- **Setup Path:** `Settings -> Connectors -> Developer Mode -> New Connector -> https://beat-ai.xyz/api/mcp`.

### B. OpenAI Codex Plugin

- **Manifest:** [`.codex-plugin/plugin.json`](../.codex-plugin/plugin.json) + [`.agents/plugins/marketplace.json`](../.agents/plugins/marketplace.json)
- **CLI Quick Add:**
  ```bash
  codex mcp add beatai-arena --url https://beat-ai.xyz/api/mcp
  ```

---

## 4. Google Antigravity Plugin

- **Manifest:** [`.antigravity-plugin/plugin.json`](../.antigravity-plugin/plugin.json)
- **MCP Config:** [`.antigravity-plugin/mcp_config.json`](../.antigravity-plugin/mcp_config.json)
- **Anti-Spoiler Rules:** [`.antigravity-plugin/rules/beatai-anti-spoiler.md`](../.antigravity-plugin/rules/beatai-anti-spoiler.md)
- **Capabilities:** Exposes all 10 MCP tools (`beatai_*`), 3 interactive prompts (`daily-sprint`, `weekly-warmup`, `beat-your-ai`), and 4-locale rules resources (`beatai://rules/{it,en,fr,es}`).

---

## 5. Gemini CLI Extension

- **Manifest:** [`gemini-extension.json`](../gemini-extension.json)
- **Context File:** [`GEMINI.md`](../GEMINI.md)
- **Commands:** `commands/daily.toml`, `commands/sprint.toml`, `commands/spar.toml`, `commands/score.toml`
- **Install Command:**
  ```bash
  gemini extensions install https://github.com/manuelec/beatai-arena
  ```

---

## 6. Cursor / Grok Build / VS Code / Goose

- **Cursor & Grok Build:** [`.cursor-plugin/plugin.json`](../.cursor-plugin/plugin.json) + [`.mcp.json`](../.mcp.json) (`https://beat-ai.xyz/api/mcp`)
- **VS Code Copilot:**
  ```bash
  code --add-mcp '{"name":"beatai-arena","type":"http","url":"https://beat-ai.xyz/api/mcp"}'
  ```
- **Goose:** `goose configure` -> `Add Extension` -> `Remote Extension (Streamable HTTP)` -> `https://beat-ai.xyz/api/mcp`

---

## 7. MCP Directories (Glama, mcp.so, `awesome-mcp-servers` PR Template)

### A. Glama & mcp.so Metadata

- **Server URL:** `https://beat-ai.xyz/api/mcp`
- **Server Card:** `https://beat-ai.xyz/api/mcp/server-card`
- **AI Catalog:** `https://beat-ai.xyz/.well-known/ai-catalog.json`
- **Agent Card (A2A):** `https://beat-ai.xyz/.well-known/agent-card.json`
- **Repository:** `https://github.com/manuelec/beatai-arena`
- **License:** `MIT`

### B. `awesome-mcp-servers` Pull Request Template

```markdown
- [manuelec/beatai-arena](https://github.com/manuelec/beatai-arena) - Play 7 weekly Humans-vs-AI logic & tactics challenges, the daily _La Talpa_ cascade-deduction dossier, and _Processo_ AI interrogations natively via Streamable HTTP MCP (`https://beat-ai.xyz/api/mcp`) with dark-first MCP Apps UIs and a zero-dependency Terminal TUI (`IT / EN / FR / ES`).
```

---

## 8. Season 1 Launch (`2027-01-01`) — Show HN Packet

- **Target Date:** `2027-01-01` (Season 1 `ROUND 01` launch)
- **Title:** `Show HN: BeatAI Arena – Play Humans-vs-AI logic games inside Claude, ChatGPT, Codex, or your terminal (MIT, MCP Apps)`
- **URL:** `https://github.com/manuelec/beatai-arena`
- **First Comment (Draft):**
  > Humans used to build the trap. Now AI does.
  >
  > We built BeatAI (https://beat-ai.xyz) as a weekly Humans-vs-AI logic & tactics arena and open Zero-PII longitudinal benchmark in IT/EN/FR/ES. Today marks Season 1 (Round 01), and we're open-sourcing the zero-dependency TypeScript engines, offline practice packs, terminal TUI (`node dist/play.mjs`), and universal MCP Apps server (`https://beat-ai.xyz/api/mcp`).
  >
  > Highlights for engineers:
  >
  > - Zero runtime `dependencies` (`package.json` has `{}`).
  > - Streamable HTTP MCP (`2026-07-28` + `2025-11-25`) with `ui://` MCP Apps interactive dark-first UIs and zero OAuth friction.
  > - Pure deterministic engines verified against 16 cross-repo golden SHA-256 parity vectors and a 30-day rolling Sentinel audit.
  > - Beat-Your-AI Sparring (`bsc1` HMAC commitment tokens) judged strictly on deductive accuracy under 3-lives rules.
  > - Official ranked matches stay web-only (`https://beat-ai.xyz/gioca`) to keep the public Season 1 Humans-vs-AI scoreboard fair.
  >
  > Feedback on the MCP Apps UX, TUI, and puzzle engines is very welcome!
