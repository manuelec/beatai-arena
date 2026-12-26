# Security Policy

## Supported Versions

Security fixes apply to the `main` branch and the latest published `v0.x` or `v1.x` release tag.

## Privacy and Zero-PII Model

- BeatAI Arena requires no accounts, emails, tracking cookies, or third-party analytics.
- All deterministic game engines (`src/engines/`) and offline practice packs (`src/practice/`) execute locally with zero network calls and zero API keys.
- Live requests to `https://beat-ai.xyz/api/arena/*` through `src/bridge/` are strictly read-only: public puzzle catalog, Zero-PII aggregate scoreboard, and read-only answer verification.
- Official ranked Season 1 attempts stay web-only on `https://beat-ai.xyz/gioca/*`. This repository never writes to the ranked database and never reads or requires `SUPABASE_SECRET_KEY`.

## Anti-Spoiler Isolation and Zero-Leak Guarantees

- Public board snapshots, catalog responses, practice projections, and MCP payloads strip all private solution and grading metadata (`solution`, `answer`, `answerHash`, `groupHash`, `verdictHash`, `flawedStepHash`, `flawedStepIndex`, `correctTrapChoice`, `referencePlacement`, unrevealed daily `identities` and `clues`, and unrevealed trial `isLie`, `verdictLine`, `trapTag`, `note`, `sourceTitle`, and `sourceUrl`).
- Interactive move, hint, and verification MCP tools declare `_meta.ui.visibility: ["app"]` so the host language model cannot inspect human moves or unrevealed state.
- Stateless session (`bms1`) and Head-to-Head Sparring commitment (`bsc1`) tokens are signed with domain-separated `HMAC-SHA256`, verified in constant time via `crypto.timingSafeEqual`, and bounded by expiry timestamps.
- Every live HTTP response received by `src/bridge/` passes a recursive zero-leak guard before reaching callers; any response containing forbidden solution fields is discarded and triggers silent offline fallback.

## Supply Chain and Secret Hygiene

- Runtime dependencies are locked to empty (`"dependencies": {}`).
- `.env*` files (outside empty templates) and private key files (`*.pem`, `*.key`) are gitignored and rejected by `npm run audit:hygiene`.
- Secret literal patterns are scanned automatically across source, script, test, and configuration files.

## Reporting a Vulnerability

Report security bugs, token-forgery flaws, or spoiler leaks privately via GitHub Security Advisories:

- https://github.com/manuelec/beatai-arena/security/advisories/new

Please do not open public issues for unpatched vulnerabilities. Maintainers target an initial response within 72 hours.
