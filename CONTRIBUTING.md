# Contributing to BeatAI Arena

Thanks for stopping by and helping out. BeatAI Arena is free, MIT-licensed, collects zero personal data, and ships in four languages (`IT / EN / FR / ES`).

## A quick note on writing ("from humans to humans")

We care a lot about how the project reads. Whether you are writing a puzzle clue, a README tweak, a translation, or a pull request description:

- Write the way a thoughtful person explains something to a friend who codes.
- Skip filler, buzzwords, and padded AI boilerplate. If a sentence sounds like a press release, cut it in half.
- Use English for code identifiers, file names, comments, and commit messages. Explain _why_ in comments when it isn't obvious; don't narrate _what_ the next line does.
- For player-facing text, make sure all four locales (`IT / EN / FR / ES`) sound natural — not like literal word-for-word translations.

## Good first contributions

- Translation polish or typo fixes in `src/practice/`, `src/engines/`, or `src/tui/i18n.ts`
- New original MIT-licensed practice puzzles in `src/practice/` (must pass feasibility and anti-cluster checks)
- Compatibility updates for MCP hosts, editors, or plugin manifests (remember to run `npm run audit:manifests`)
- Bug reports with a minimal reproduction (especially `--stdin` transcripts for `beatai-play`)

## The 5 rules of daily games

Every daily deduction engine (_La Talpa / The Mole_ and any future daily format) must keep all five rules intact:

1. **Every unforced guess costs a real life (`♥♥♥`).** No free radar or unpenalized probes. While a round is open, a wrong move never reveals a suspect's true identity.
2. **No dead clues.** Every revealed clue (except the final cell closing the board) must constrain at least one hidden cell, checked both at generation time and at runtime.
3. **No synthetic timers compared against human time.** Scorecards compare deductive accuracy and surviving lives only.
4. **No mode or archive switchers mid-game.** Mode pickers, practice switches, and archive selectors stay closed while `status === "playing"`.
5. **30-day rolling Sentinel, multi-card hints, and 4-locale checks.** Changes to daily generation, state, hints, or copy must pass `npm run audit:sentinel`, highlight all cooperating clue cards (`hintClueCells`) on Saturday 4×4 and Sunday Bluff synergy steps, and pass grammar checks in all four locales.

## Repo hygiene & zero-dependency rule

- Keep `"dependencies": {}` in `package.json`. No runtime npm dependencies.
- Keep non-test `.ts` modules under `src/` and `scripts/` at or below **900 lines** after Prettier formatting.
- Leave zero unused `devDependencies`, zero orphan `.ts` files, zero unregistered `*.test.ts` files, and zero orphan files in `assets/`.
- Keep `src/` free of React, Next.js, browser DOM globals (`window`, `document`, `localStorage`), and database imports.
- Keep `src/engines/` deterministic with zero filesystem or network I/O, and preserve bit-exact _La Talpa_ parity against `tests/parity-vectors.json`.

## Anti-leak policy for practice packs

- Everything under `src/practice/` must be 100% original MIT-licensed content with zero overlap against live weekly puzzles on `beat-ai.xyz`.
- Never copy private weekly solutions or add client-side brute-forceable hashes (`answerHash`, `groupHash`, `verdictHash`, `flawedStepHash`).
- External callers, MCP tools, and terminal output must always go through sanitized `toPublic*` projections. Hold post-game notes and explanations until the round finishes.

## Before you open a PR

Run the same checks CI runs:

```bash
npm run format:check
npm run typecheck
npm run build
npm run audit:hygiene
npm run audit:sentinel
npm run audit:manifests
npm test
```

If you are touching anything that talks to `https://beat-ai.xyz`, you can also run `npm run audit:live-sync` (strictly read-only).

## Security issues

Please don't report vulnerabilities, token flaws, or spoiler leaks in public issues. See [SECURITY.md](SECURITY.md).
