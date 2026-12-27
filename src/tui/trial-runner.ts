import {
  DEFAULT_TRIAL_CASE_ID,
  buildTrialShareText,
  evaluateTrialStep,
  getTrialCaseById,
  getVerdictProfile,
  revealTrialStep,
  toPublicTrialCase,
  toPublicTrialStep,
  validChoicesForRound,
  type TrialChoiceId,
  type TrialRoundResult,
  type TrialStepReveal,
  type TrialWager,
} from "../engines/trial/index.ts";
import type { Locale } from "../engines/types.ts";
import { fitBlock, headerBar, wrapWords, type Palette } from "./ansi.ts";
import { TUI_COPY } from "./i18n.ts";
import type { TuiRunner, TuiStepOutcome } from "./types.ts";

export function createTrialRunner(
  locale: Locale,
  caseId: string | undefined,
  palette: Palette,
): TuiRunner {
  const trialCase = getTrialCaseById(locale, caseId ?? DEFAULT_TRIAL_CASE_ID);
  const publicCase = toPublicTrialCase(trialCase);
  const copy = TUI_COPY[locale];

  const results: TrialRoundResult[] = [];
  const reveals: TrialStepReveal[] = [];
  let score = 0;
  let streak = 0;
  let hits = 0;
  let wager: TrialWager = 1;
  let status: "playing" | "won" | "lost" = "playing";

  function render(): string {
    const p = palette;
    const lines: string[] = [];
    lines.push(
      headerBar(
        `${copy.gameTitles.trial} · ${publicCase.code}`,
        `[${locale.toUpperCase()} · ${results.length}/${publicCase.totalSteps}]`,
        p,
      ),
    );
    lines.push(...wrapWords(publicCase.title, 78));
    lines.push(`${p.fgMuted}${publicCase.tagline}${p.reset}`);
    lines.push(
      `Score: ${p.cobalt}${score}${p.reset}  |  Streak: ${streak}  |  Hits: ${hits}/${results.length}`,
    );

    if (reveals.length > 0) {
      const lastRes = results[results.length - 1];
      const lastRev = reveals[reveals.length - 1];
      const mark = lastRes.correct
        ? `${p.emerald}OK${p.reset}`
        : `${p.coral}MISS${p.reset}`;
      lines.push("");
      lines.push(
        `${mark} Step ${lastRes.roundNumber}: ${lastRes.choiceId} (correct: ${lastRev.correctId}) [${lastRev.trapTag}]`,
      );
      lines.push(...wrapWords(lastRev.verdictLine, 78));
    }

    if (status === "playing") {
      const step = toPublicTrialStep(trialCase.rounds[results.length]);
      lines.push("");
      lines.push(
        `${p.cobalt}Step ${step.number}/${publicCase.totalSteps} [${step.domain}] (${step.kind})${p.reset}`,
      );
      if (step.kind === "inspect") {
        lines.push(...wrapWords(step.headline, 78));
        for (const line of step.lines) {
          lines.push(...wrapWords(`  ${line.id}: ${line.text}`, 76));
        }
        lines.push(
          `${p.fgMuted}${copy.commandsLabel}: L1 | L2 | L3 | board | quit${p.reset}`,
        );
      } else {
        lines.push(...wrapWords(step.claim, 78));
        if (step.kind === "boss-wager") {
          lines.push(
            `${p.amber}Boss Wager: ${wager}x (options: 1, 2, 3)${p.reset}`,
          );
          lines.push(
            `${p.fgMuted}${copy.commandsLabel}: R [1|2|3] | F [1|2|3] | wager <1|2|3> | board | quit${p.reset}`,
          );
        } else {
          lines.push(
            `${p.fgMuted}${copy.commandsLabel}: R | F | board | quit${p.reset}`,
          );
        }
      }
    } else {
      const profile = getVerdictProfile(hits, publicCase.totalSteps, locale);
      const badge =
        status === "won"
          ? `${p.emerald}${p.bold}${copy.wonLabel}${p.reset}`
          : `${p.coral}${p.bold}${copy.lostLabel}${p.reset}`;
      lines.push("");
      lines.push(`${badge} · ${profile.title}`);
      lines.push(
        buildTrialShareText(locale, trialCase, results, score, hits, 0, "TUI"),
      );
    }

    return fitBlock(lines);
  }

  function handleLine(rawLine: string): TuiStepOutcome {
    const trimmed = rawLine.trim();
    if (!trimmed) return { output: "", done: false };
    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();

    if (cmd === "quit" || cmd === "q" || cmd === "exit") {
      return { output: copy.quitMessage, done: true };
    }
    if (cmd === "board" || cmd === "b") {
      return { output: render(), done: status !== "playing" };
    }
    if (status !== "playing") {
      return { output: render(), done: true };
    }

    if (cmd === "wager" || cmd === "w") {
      const parsed = Number(parts[1]);
      if (parsed !== 1 && parsed !== 2 && parsed !== 3) {
        return { output: "Invalid wager. Expected 1, 2, or 3.", done: false };
      }
      wager = parsed;
      return { output: `Wager set to ${wager}x.`, done: false };
    }

    const round = trialCase.rounds[results.length];
    const valid = validChoicesForRound(round);
    const normalizedChoice = parts[0].toUpperCase() as TrialChoiceId;

    if (!valid.includes(normalizedChoice)) {
      return {
        output: `Invalid choice '${parts[0]}'. Expected: ${valid.join(", ")}.`,
        done: false,
      };
    }

    if (round.kind === "boss-wager" && parts[1] !== undefined) {
      const parsed = Number(parts[1]);
      if (parsed !== 1 && parsed !== 2 && parsed !== 3) {
        return { output: "Invalid wager. Expected 1, 2, or 3.", done: false };
      }
      wager = parsed;
    }

    const res = evaluateTrialStep(
      round,
      normalizedChoice,
      score,
      streak,
      wager,
      false,
    );
    const rev = revealTrialStep(round);
    results.push(res);
    reveals.push(rev);
    score = res.totalAfter;
    streak = res.streakAfter;
    if (res.correct) hits += 1;

    if (results.length >= trialCase.rounds.length) {
      status = hits >= 3 ? "won" : "lost";
    }

    return { output: render(), done: status !== "playing" };
  }

  return { render, handleLine };
}
