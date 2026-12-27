import type { DailyMode } from "../engines/daily-deduction/types.ts";
import type { Locale, PuzzleLevel } from "../engines/types.ts";

export type TuiGame =
  | "daily"
  | "trial"
  | "sequence"
  | "connections"
  | "reasoning"
  | "circuit"
  | "sudoku"
  | "word-grid"
  | "firewall";

export type TuiIo = {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
  readonly stdin?: NodeJS.ReadableStream;
  readonly isTty?: boolean;
  readonly noColor?: boolean;
};

export type TuiOptions = {
  readonly game: TuiGame;
  readonly level: PuzzleLevel;
  readonly locale: Locale;
  readonly dateIso: string;
  readonly mode: DailyMode;
  readonly caseId?: string;
  readonly offline: boolean;
  readonly stdinMode: boolean;
  readonly help: boolean;
};

export type TuiStepOutcome = {
  readonly output: string;
  readonly done: boolean;
};

export interface TuiRunner {
  render(): string;
  handleLine(line: string): Promise<TuiStepOutcome> | TuiStepOutcome;
}
