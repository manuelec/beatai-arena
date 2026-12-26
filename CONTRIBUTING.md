# Contributing to BeatAI Arena

Thank you for helping build BeatAI Arena. Keep the project free, MIT-licensed, Zero-PII, and consistent across all four supported languages (`IT / EN / FR / ES`).

## Writing and Code Style

- Write concrete, direct documentation and UI copy.
- Use English for code identifiers, file names, comments, and commit messages; explain _why_ in comments rather than restating _what_.
- Keep user-facing strings natural and grammatically accurate in Italian, English, French, and Spanish.

## The 5 Inviolable Laws of Daily Games

Every daily deduction engine (_La Talpa / The Mole_ and future daily formats) must uphold these five rules without exception:

1. **Every unforced guess or wrong deduction costs a real cover (`3 lives / ♥♥♥`):** No free radar or unpenalized probe moves. While a round is open, a wrong or premature move must never reveal the suspect's true identity.
2. **No dead clues on already-solved regions:** Every revealed clue (except the final cell closing the board) must constrain at least one hidden cell, enforced both at generation time and during runtime verification.
3. **No synthetic timers compared against human time:** Never compare simulated solver timings against human reading and interaction time. Outcomes and Head-to-Head Sparring scorecards measure deductive accuracy and surviving covers only.
4. **No mode or archive switchers mid-game:** Mode pickers, practice switches, and archive selectors remain unavailable while a round is active (`status === "playing"`).
5. **30-day rolling multi-strategy Sentinel, Weekend multi-card Hints, and 4-locale grammar checks:** Any change affecting daily generation, play state, hints, or copy must pass `npm run audit:sentinel` (`--rolling 30`), highlight every cooperating clue card (`hintClueCells`) on Saturday 4×4 and Sunday Bluff synergy steps, and pass all four locale grammar checks.

## Zero-Dependency and Hygiene Discipline

- Keep `"dependencies": {}` in `package.json`. Do not add runtime npm dependencies.
- Keep every non-test `.ts` module under `src/` and `scripts/` at or below **900 lines** after Prettier formatting. Split larger modules along clean acyclic seams.
- Leave zero unused `devDependencies`, zero orphan `.ts` files, zero unregistered `*.test.ts` files, and zero orphan assets in `assets/`.
- Keep `src/` free of React, Next.js, DOM globals (`window`, `document`, `localStorage`), and Supabase imports.
- Keep `src/engines/` deterministic with zero filesystem or network I/O, and preserve bit-exact _La Talpa_ parity against `tests/parity-vectors.json`.

## Anti-Leak Policy for MIT Practice Packs

- Offline practice puzzles under `src/practice/` (_Sequences_, _Connections_, _Catch the Bluff_) must be 100% original MIT-licensed content with zero overlap against `beat-ai.xyz`'s live weekly puzzles.
- Never copy private weekly solutions or embed client-side brute-forceable hashes (`answerHash`, `groupHash`, `verdictHash`, `flawedStepHash`).
- Always return sanitized `toPublic*` projections to external callers, MCP tools, and terminal interfaces, withholding post-game insights until a round terminates.

## Local Verification Gate

Run all five checks before opening a pull request:

```bash
npm run format:check
npm run typecheck
npm run audit:hygiene
npm run audit:sentinel
npm test
```
