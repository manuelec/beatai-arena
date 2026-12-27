const ANSI_CSI_RE = /\x1b\[[0-9;]*m/g;

export type Palette = {
  readonly enabled: boolean;
  readonly reset: string;
  readonly bold: string;
  readonly dim: string;
  readonly bgCanvas: string;
  readonly bgPanel: string;
  readonly bgWell: string;
  readonly fgPrimary: string;
  readonly fgMuted: string;
  readonly cobalt: string;
  readonly emerald: string;
  readonly amber: string;
  readonly coral: string;
};

export function createPalette(options: {
  readonly isTty: boolean;
  readonly noColor: boolean;
}): Palette {
  const enabled = options.isTty && !options.noColor;
  if (!enabled) {
    return {
      enabled: false,
      reset: "",
      bold: "",
      dim: "",
      bgCanvas: "",
      bgPanel: "",
      bgWell: "",
      fgPrimary: "",
      fgMuted: "",
      cobalt: "",
      emerald: "",
      amber: "",
      coral: "",
    };
  }
  return {
    enabled: true,
    reset: "\x1b[0m",
    bold: "\x1b[1m",
    dim: "\x1b[2m",
    bgCanvas: "\x1b[48;2;18;19;23m",
    bgPanel: "\x1b[48;2;24;25;29m",
    bgWell: "\x1b[48;2;14;15;18m",
    fgPrimary: "\x1b[38;2;244;244;246m",
    fgMuted: "\x1b[38;2;156;163;175m",
    cobalt: "\x1b[38;2;46;150;255m",
    emerald: "\x1b[38;2;52;211;153m",
    amber: "\x1b[38;2;251;191;36m",
    coral: "\x1b[38;2;251;113;133m",
  };
}

export function stripAnsi(text: string): string {
  return text.replace(ANSI_CSI_RE, "");
}

export function visibleLength(text: string): number {
  return stripAnsi(text).length;
}

/**
 * Truncates a single line so its visible width never exceeds `maxCols` (default 80),
 * preserving ANSI reset if truncated while colored.
 */
export function fitLine(text: string, maxCols = 80): string {
  if (visibleLength(text) <= maxCols) return text;
  const plain = stripAnsi(text);
  if (plain.startsWith("bsc1.")) return text;
  if (maxCols <= 3) return plain.slice(0, maxCols);
  return `${plain.slice(0, maxCols - 1)}…`;
}

export function fitBlock(lines: readonly string[], maxCols = 80): string {
  return lines.map((line) => fitLine(line, maxCols)).join("\n");
}

export function wrapWords(text: string, maxCols = 78): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const out: string[] = [];
  let current = "";
  for (const w of words) {
    if (!current) {
      current = w.length > maxCols ? w.slice(0, maxCols) : w;
      continue;
    }
    if (current.length + 1 + w.length <= maxCols) {
      current = `${current} ${w}`;
    } else {
      out.push(current);
      current = w.length > maxCols ? w.slice(0, maxCols) : w;
    }
  }
  if (current) out.push(current);
  return out;
}

export function headerBar(
  title: string,
  meta: string,
  p: Palette,
  maxCols = 80,
): string {
  const raw = `${p.cobalt}${p.bold}${title}${p.reset} ${p.fgMuted}${meta}${p.reset}`;
  const line = `${p.fgMuted}${"─".repeat(Math.min(maxCols, 78))}${p.reset}`;
  return `${fitLine(raw, maxCols)}\n${fitLine(line, maxCols)}`;
}
