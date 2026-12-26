<p align="center">
  <img src="assets/logo.svg" alt="BeatAI Arena" width="96" height="96" />
</p>

# BeatAI Arena

> _Humans used to build the trap. Now AI does._

Open-source, zero-dependency TypeScript engines, multilingual offline practice packs, and read-only [`beat-ai.xyz`](https://beat-ai.xyz) bridge for BeatAI's Humans-vs-AI cognitive challenges across Italian, English, French, and Spanish (`IT / EN / FR / ES`).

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
- **Read-Only Live Bridge (`src/bridge/`):**
  - Connects to `https://beat-ai.xyz/api/arena/catalog` and `/api/arena/verify` with zero-leak payload inspection, strict timeouts, and silent offline fallback.
- **Governance & Cross-Repo Parity (`scripts/`, `tests/`):**
  - `scripts/audit-hygiene.ts` enforces zero runtime deps, zero unused devDeps, zero orphans, `<= 900`-line `.ts` ceiling, runtime/IO purity, and zero leak/secret exposure.
  - `scripts/audit-sentinel.ts` runs the 30-day rolling multi-strategy + 3-lives + 4-locale linguistics + copy fairness audit.
  - `tests/parity-vectors.json` locks bit-exact _La Talpa_ parity across `2026-12-23`, `2026-12-26`, `2026-12-27`, and `2027-01-01` in all 4 locales.

## Local Development

Requires **Node.js >= 22.0.0**.

```bash
npm install
npm run format:check
npm run typecheck
npm run audit:hygiene
npm run audit:sentinel
npm test
```

## License

MIT — see [LICENSE](LICENSE). Security details in [SECURITY.md](SECURITY.md); contribution rules in [CONTRIBUTING.md](CONTRIBUTING.md).
