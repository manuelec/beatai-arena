import { verifyArenaAnswer } from "../bridge/client.ts";
import type { Locale, PuzzleLevel } from "../engines/types.ts";
import {
  getPracticeExplanation,
  getPublicPracticeRound,
  normalizeConnectionsWord,
  type PublicPracticeConnections,
  type PublicPracticeReasoning,
  type PublicPracticeSequence,
} from "../practice/index.ts";
import { fitBlock, headerBar, wrapWords, type Palette } from "./ansi.ts";
import { TUI_COPY } from "./i18n.ts";
import type { TuiRunner, TuiStepOutcome } from "./types.ts";

export function createSequenceRunner(
  locale: Locale,
  level: PuzzleLevel,
  offline: boolean,
  palette: Palette,
): TuiRunner {
  const round = getPublicPracticeRound({
    game: "sequence",
    locale,
    level,
    variant: 1,
  }) as PublicPracticeSequence | null;
  if (!round) {
    throw new Error(`Sequence round unavailable for ${locale}/${level}.`);
  }
  const copy = TUI_COPY[locale];
  let status: "playing" | "won" | "lost" = "playing";
  let lastFeedback: string | null = null;

  function render(): string {
    const p = palette;
    const lines: string[] = [];
    lines.push(
      headerBar(
        copy.gameTitles.sequence,
        `[${level} · ${locale.toUpperCase()} · ${round!.puzzleId}]`,
        p,
      ),
    );
    lines.push(...wrapWords(round!.prompt, 78));
    lines.push("");
    const seqItems =
      round!.items[round!.items.length - 1] === "?"
        ? round!.items
        : [...round!.items, "?"];
    lines.push(`${p.cobalt}[ ${seqItems.join("  |  ")} ]${p.reset}`);
    if (lastFeedback) {
      lines.push("");
      lines.push(lastFeedback);
    }
    if (status !== "playing") {
      const badge =
        status === "won"
          ? `${p.emerald}${p.bold}${copy.wonLabel}${p.reset}`
          : `${p.coral}${p.bold}${copy.lostLabel}${p.reset}`;
      lines.push(badge);
      const exp = getPracticeExplanation(round!.puzzleId);
      if (exp) {
        lines.push(`${p.fgMuted}${copy.explanationLabel}:${p.reset}`);
        lines.push(...wrapWords(exp.insight, 78));
      }
    } else {
      lines.push("");
      lines.push(
        `${p.fgMuted}${copy.commandsLabel}: answer <text> | board | quit${p.reset}`,
      );
    }
    return fitBlock(lines);
  }

  async function handleLine(rawLine: string): Promise<TuiStepOutcome> {
    const trimmed = rawLine.trim();
    if (!trimmed) return { output: "", done: false };
    const lower = trimmed.toLowerCase();
    if (lower === "quit" || lower === "q" || lower === "exit") {
      return { output: copy.quitMessage, done: true };
    }
    if (lower === "board" || lower === "b") {
      return { output: render(), done: status !== "playing" };
    }
    if (status !== "playing") {
      return { output: render(), done: true };
    }

    const answer = lower.startsWith("answer ")
      ? trimmed.slice("answer ".length).trim()
      : trimmed;
    if (!answer) {
      return { output: "Please provide a non-empty answer.", done: false };
    }

    const res = await verifyArenaAnswer(
      {
        game: "sequence",
        puzzleId: round!.puzzleId,
        level,
        locale,
        answer,
      },
      { offline },
    );
    if (!res.ok || res.game !== "sequence") {
      return {
        output: res.ok ? "Verification mismatch." : res.error,
        done: false,
      };
    }

    status = res.correct ? "won" : "lost";
    lastFeedback = res.correct
      ? `${palette.emerald}OK: ${answer}${palette.reset}`
      : `${palette.coral}MISS: ${answer}${palette.reset}`;
    return { output: render(), done: true };
  }

  return { render, handleLine };
}

export function createConnectionsRunner(
  locale: Locale,
  level: PuzzleLevel,
  offline: boolean,
  palette: Palette,
): TuiRunner {
  const round = getPublicPracticeRound({
    game: "connections",
    locale,
    level,
    variant: 1,
  }) as PublicPracticeConnections | null;
  if (!round) {
    throw new Error(`Connections round unavailable for ${locale}/${level}.`);
  }
  const copy = TUI_COPY[locale];
  const solvedGroups: { category: string; words: string[] }[] = [];
  const triedHistory = new Set<string>();
  let mistakes = 0;
  let status: "playing" | "won" | "lost" = "playing";
  let lastFeedback: string | null = null;

  function remainingWords(): string[] {
    const solvedSet = new Set(
      solvedGroups.flatMap((g) =>
        g.words.map((w) => normalizeConnectionsWord(w)),
      ),
    );
    return round!.words.filter(
      (w) => !solvedSet.has(normalizeConnectionsWord(w)),
    );
  }

  function render(): string {
    const p = palette;
    const lines: string[] = [];
    lines.push(
      headerBar(
        copy.gameTitles.connections,
        `[${level} · ${locale.toUpperCase()} · Mistakes ${mistakes}/${round!.maxMistakes}]`,
        p,
      ),
    );
    for (const grp of solvedGroups) {
      lines.push(
        `${p.emerald}[${grp.category}] ${grp.words.join(", ")}${p.reset}`,
      );
    }
    const rem = remainingWords();
    for (let i = 0; i < rem.length; i += 4) {
      const slice = rem.slice(i, i + 4);
      lines.push(slice.map((w) => `${p.bgWell}[${w}]${p.reset}`).join(" "));
    }
    if (lastFeedback) {
      lines.push("");
      lines.push(lastFeedback);
    }
    if (status !== "playing") {
      const badge =
        status === "won"
          ? `${p.emerald}${p.bold}${copy.wonLabel}${p.reset}`
          : `${p.coral}${p.bold}${copy.lostLabel}${p.reset}`;
      lines.push(badge);
      const exp = getPracticeExplanation(round!.puzzleId);
      if (exp) {
        lines.push(`${p.fgMuted}${copy.explanationLabel}:${p.reset}`);
        lines.push(...wrapWords(exp.insight, 78));
      }
    } else {
      lines.push("");
      lines.push(
        `${p.fgMuted}${copy.commandsLabel}: guess <w1, w2, w3, w4> | board | quit${p.reset}`,
      );
    }
    return fitBlock(lines);
  }

  function parseWordsArg(trimmed: string): string[] | null {
    const lower = trimmed.toLowerCase();
    let rest = trimmed;
    if (lower.startsWith("guess ")) {
      rest = trimmed.slice("guess ".length).trim();
    } else if (lower.startsWith("words ")) {
      rest = trimmed.slice("words ".length).trim();
    }
    if (rest.includes(",")) {
      const parts = rest
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      return parts.length === 4 ? parts : null;
    }
    const parts = rest.split(/\s+/).filter(Boolean);
    return parts.length === 4 ? parts : null;
  }

  async function handleLine(rawLine: string): Promise<TuiStepOutcome> {
    const trimmed = rawLine.trim();
    if (!trimmed) return { output: "", done: false };
    const lower = trimmed.toLowerCase();
    if (lower === "quit" || lower === "q" || lower === "exit") {
      return { output: copy.quitMessage, done: true };
    }
    if (lower === "board" || lower === "b") {
      return { output: render(), done: status !== "playing" };
    }
    if (status !== "playing") {
      return { output: render(), done: true };
    }

    const words = parseWordsArg(trimmed);
    if (!words) {
      return {
        output: "Provide exactly 4 words (e.g. guess w1, w2, w3, w4).",
        done: false,
      };
    }

    const remSet = new Set(
      remainingWords().map((w) => normalizeConnectionsWord(w)),
    );
    const norm = words.map((w) => normalizeConnectionsWord(w));
    if (new Set(norm).size !== 4 || norm.some((w) => !remSet.has(w))) {
      return {
        output:
          "Selected words must be 4 distinct unsolved words on the board.",
        done: false,
      };
    }

    const guessKey = [...norm].sort().join("|");
    if (triedHistory.has(guessKey)) {
      return { output: "Already tried that 4-word combination.", done: false };
    }

    const res = await verifyArenaAnswer(
      {
        game: "connections",
        puzzleId: round!.puzzleId,
        level,
        locale,
        words,
      },
      { offline },
    );
    if (!res.ok || res.game !== "connections") {
      return {
        output: res.ok ? "Verification mismatch." : res.error,
        done: false,
      };
    }

    triedHistory.add(guessKey);
    if (res.matched && res.groupLabel) {
      solvedGroups.push({ category: res.groupLabel, words });
      lastFeedback = `${palette.emerald}Matched: ${res.groupLabel}${palette.reset}`;
    } else {
      mistakes += 1;
      lastFeedback = res.almost
        ? `${palette.amber}One away! (${mistakes}/${round!.maxMistakes})${palette.reset}`
        : `${palette.coral}Not a group (${mistakes}/${round!.maxMistakes})${palette.reset}`;
    }

    if (solvedGroups.length >= 4) status = "won";
    else if (mistakes >= round!.maxMistakes) status = "lost";

    return { output: render(), done: status !== "playing" };
  }

  return { render, handleLine };
}

export function createReasoningRunner(
  locale: Locale,
  level: PuzzleLevel,
  offline: boolean,
  palette: Palette,
): TuiRunner {
  if (level === "base") {
    throw new Error(
      "ai-reasoning-error is only available at 'intermediate' or 'advanced' level.",
    );
  }
  const round = getPublicPracticeRound({
    game: "ai-reasoning-error",
    locale,
    level,
    variant: 1,
  }) as PublicPracticeReasoning | null;
  if (!round) {
    throw new Error(`Reasoning round unavailable for ${locale}/${level}.`);
  }
  const copy = TUI_COPY[locale];
  let attempts = 0;
  let status: "playing" | "won" | "lost" = "playing";
  let lastFeedback: string | null = null;

  function render(): string {
    const p = palette;
    const lines: string[] = [];
    lines.push(
      headerBar(
        copy.gameTitles.reasoning,
        `[${level} · ${locale.toUpperCase()} · Attempts ${attempts}/${round!.maxAttempts}]`,
        p,
      ),
    );
    lines.push(`${p.bold}${round!.title}${p.reset}`);
    lines.push(...wrapWords(round!.scenario, 78));
    lines.push("");
    for (const step of round!.steps) {
      lines.push(...wrapWords(`Step ${step.index}: ${step.text}`, 78));
    }
    lines.push("");
    lines.push(...wrapWords(`AI Conclusion: ${round!.aiConclusion}`, 78));
    lines.push("");
    round!.trapChoices.forEach((choice, idx) => {
      lines.push(`  [${idx + 1}] ${choice}`);
    });
    if (lastFeedback) {
      lines.push("");
      lines.push(lastFeedback);
    }
    if (status !== "playing") {
      const badge =
        status === "won"
          ? `${p.emerald}${p.bold}${copy.wonLabel}${p.reset}`
          : `${p.coral}${p.bold}${copy.lostLabel}${p.reset}`;
      lines.push(badge);
      const exp = getPracticeExplanation(round!.puzzleId);
      if (exp) {
        lines.push(`${p.fgMuted}${copy.explanationLabel}:${p.reset}`);
        lines.push(...wrapWords(exp.insight, 78));
      }
    } else {
      lines.push("");
      lines.push(
        `${p.fgMuted}${copy.commandsLabel}: step <idx> <1..4|choice> | board | quit${p.reset}`,
      );
    }
    return fitBlock(lines);
  }

  async function handleLine(rawLine: string): Promise<TuiStepOutcome> {
    const trimmed = rawLine.trim();
    if (!trimmed) return { output: "", done: false };
    const lower = trimmed.toLowerCase();
    if (lower === "quit" || lower === "q" || lower === "exit") {
      return { output: copy.quitMessage, done: true };
    }
    if (lower === "board" || lower === "b") {
      return { output: render(), done: status !== "playing" };
    }
    if (status !== "playing") {
      return { output: render(), done: true };
    }

    const body = lower.startsWith("step ")
      ? trimmed.slice("step ".length).trim()
      : trimmed;
    const match = /^(-?\d+)\s+(.+)$/.exec(body);
    if (!match) {
      return {
        output: "Usage: step <stepIndex> <1..4|trapChoice>",
        done: false,
      };
    }

    const stepIndex = Number(match[1]);
    const validSteps = round!.steps.map((s) => s.index);
    if (!Number.isInteger(stepIndex) || !validSteps.includes(stepIndex)) {
      return {
        output: `Invalid stepIndex '${match[1]}'. Expected one of: ${validSteps.join(", ")}.`,
        done: false,
      };
    }

    const rawChoice = match[2].trim();
    let choice = rawChoice;
    const asNum = Number(rawChoice);
    if (Number.isInteger(asNum) && asNum >= 1 && asNum <= 4) {
      choice = round!.trapChoices[asNum - 1];
    }

    const res = await verifyArenaAnswer(
      {
        game: "ai-reasoning-error",
        puzzleId: round!.puzzleId,
        level,
        locale,
        stepIndex,
        choice,
      },
      { offline },
    );
    if (!res.ok || res.game !== "ai-reasoning-error") {
      return {
        output: res.ok ? "Verification mismatch." : res.error,
        done: false,
      };
    }

    attempts += 1;
    if (res.correct) {
      status = "won";
      lastFeedback = `${palette.emerald}Unmasked flawed step ${stepIndex}!${palette.reset}`;
    } else if (attempts >= round!.maxAttempts) {
      status = "lost";
      lastFeedback = `${palette.coral}No attempts remaining.${palette.reset}`;
    } else {
      lastFeedback = res.stepIsFlawed
        ? `${palette.amber}Right step, wrong trap diagnosis.${palette.reset}`
        : `${palette.coral}Step ${stepIndex} is valid. Try again.${palette.reset}`;
    }
    return { output: render(), done: status !== "playing" };
  }

  return { render, handleLine };
}
