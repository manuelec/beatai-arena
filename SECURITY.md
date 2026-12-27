# Security Policy

## Supported Versions

Security fixes apply to `main` and the latest published release tag (`v0.x` or `v1.x`).

## Privacy & Zero-PII Model

- No accounts, emails, tracking cookies, telemetry, or third-party analytics.
- All game engines (`src/engines/`) and offline practice packs (`src/practice/`) run locally with zero network calls and zero API keys.
- Live requests to `https://beat-ai.xyz/api/arena/*` via `src/bridge/` are strictly read-only: public puzzle catalog, aggregate Zero-PII scoreboard, and read-only answer verification.
- Official ranked games stay web-only on `https://beat-ai.xyz/gioca/*`. This repository never writes to any ranked database and never needs or reads `SUPABASE_SECRET_KEY`.

## Anti-Spoiler & Transport Safeguards

- Public snapshots, catalog responses, practice projections, and MCP payloads strip private grading metadata (`solution`, `answer`, `answerHash`, `groupHash`, `verdictHash`, `flawedStepHash`, `flawedStepIndex`, `correctTrapChoice`, `referencePlacement`, unrevealed daily `identities` and `clues`, and unrevealed trial `isLie`, `verdictLine`, `trapTag`, `note`, `sourceTitle`, and `sourceUrl`).
- Interactive move, hint, and verification MCP tools declare `_meta.ui.visibility: ["app"]` so the host model does not see human moves or hidden board state.
- Stateless session tokens (`bms1`) and human commitment tokens (`bsc1`) use domain-separated `HMAC-SHA256`, constant-time verification (`crypto.timingSafeEqual`), strict field allowlists, and expiry bounds.
- Every live HTTP response received by `src/bridge/` passes a recursive zero-leak guard; unexpected solution fields cause the response to be discarded and trigger offline fallback.
- The local HTTP server (`beatai-arena --http`) validates `Origin` (DNS-rebinding protection), caps request bodies at 32 KiB, and applies an in-memory burst rate limit. Error messages never echo raw untrusted input.

## Supply Chain & Secret Hygiene

- Runtime dependencies stay empty (`"dependencies": {}`).
- `.env*` files (except empty templates) and private keys (`*.pem`, `*.key`) are gitignored and rejected by `npm run audit:hygiene`.
- `audit-hygiene.ts` scans source, scripts, tests, and config files for common secret patterns before merge.
- GitHub Actions workflows use pinned `@v7` actions, least-privilege `permissions: contents: read` by default, concurrency limits, and explicit timeouts.

## Reporting a Vulnerability

Please report security bugs, token-forgery flaws, or spoiler leaks privately via GitHub Security Advisories:

- https://github.com/manuelec/beatai-arena/security/advisories/new

Please include reproduction steps (a redacted JSON-RPC payload or `--stdin` transcript helps a lot). Do not open public issues for unpatched vulnerabilities. Maintainers aim to send an initial response within 72 hours.
