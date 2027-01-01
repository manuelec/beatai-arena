---
name: beatai-arena
description: Play BeatAI Humans-vs-AI logic & deduction challenges (La Talpa, Processo, and 7 weekly games) in IT/EN/FR/ES via MCP Apps or terminal TUI.
license: MIT
compatibility: Node.js >= 22 or Streamable HTTP MCP client (https://beat-ai.xyz/api/mcp)
metadata:
  author: BeatAI
  homepage: https://beat-ai.xyz
  version: "0.1.1"
---

# BeatAI Arena Skill

Use this skill when the user wants to play BeatAI's Humans-vs-AI cognitive challenges, check the live Season scoreboard, or run a Beat-Your-AI sparring match.

## MCP Server & CLI

- **Remote Streamable HTTP:** `https://beat-ai.xyz/api/mcp`
- **Local stdio (from repo checkout after `npm run build`):** `node dist/cli.mjs --stdio`
- **Terminal TUI (`beatai-play`, after `npm run build`):** `node dist/play.mjs --game daily --locale en`

## Core Workflows

1. **Daily Dossier (_La Talpa_):** Call `beatai_play_daily` (`it | en | fr | es`). Human plays first in the MCP App surface and receives a signed `bsc1` commitment token.
2. **Beat-Your-AI Sparring:** Call `beatai_spar_start` with the human's `bsc1` token, then deduce strictly from revealed clues under 3-lives rules (`♥♥♥`).
3. **Weekly Challenges & _Processo_:** Call `beatai_play_weekly` or `beatai_play_trial`.
4. **Live Scoreboard:** Call `beatai_scoreboard` to inspect Season weighted points and raw wins.
