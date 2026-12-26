/**
 * BeatAI Arena Daily Deduction Sentinel CLI for *La Talpa / The Mole*.
 *
 * Enforces all 5 Inviolable Laws across a rolling 30+ day window:
 *   1. Multi-strategy playthroughs (3 strategies x every calendar day)
 *   2. Zero dead clues & multi-card Weekend/Bluff Hint Compass (`hintClueCells`)
 *   3. Strict 3-lives Game Over & Law #3 zero synthetic timer comparison
 *   4. 4-locale (IT / EN / FR / ES) grammar, plurality & elision matrix
 *   5. Repository copy fairness scan (`ZERO_PENALTY_RE` + `STALE_PLAYER_COPY_RE`)
 *
 * Usage:
 *   node scripts/audit-sentinel.ts
 *   node scripts/audit-sentinel.ts --rolling 30
 *   node scripts/audit-sentinel.ts --from 2026-12-26 --days 30
 *   node scripts/audit-sentinel.ts --start 2027-01-01 --days 90
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  auditDailySentinelRange,
  type SentinelAlert,
} from "../src/engines/daily-deduction/sentinel.ts";
import { romeDateIsoFor } from "../src/engines/season.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO_ROOT = path.resolve(__dirname, "..");

export const ZERO_PENALTY_RE =
  /nessuna vita persa|0 penalty|0 pénalité|0 penalización|blocked without losing a life/i;

export const STALE_PLAYER_COPY_RE =
  /agente IA alla cieca|Bot 1-Hop|IA Benchmark 1-Hop|1:33|benchmark IA alla cieca|blind AI duel|blind 1-hop/i;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const SKIP_COPY_REL_PATHS: ReadonlySet<string> = new Set([
  "src/engines/daily-deduction/sentinel.ts",
  "src/engines/daily-deduction/sentinel-linguistics.ts",
  "scripts/audit-sentinel.ts",
]);

const COPY_SCAN_DIRS = [
  "src",
  "scripts",
  "skills",
  "commands",
  "rules",
  "docs",
] as const;

const COPY_SCAN_ROOT_DOCS = [
  "README.md",
  "CONTRIBUTING.md",
  "SECURITY.md",
  "GEMINI.md",
] as const;

export function isValidIsoCalendarDate(raw: string): boolean {
  if (!ISO_DATE_RE.test(raw)) return false;
  const [y, m, d] = raw.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function walkCopyFiles(
  repoRoot: string,
  dir: string,
  out: string[] = [],
): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (
        entry.name === "node_modules" ||
        entry.name === ".git" ||
        entry.name === "dist"
      ) {
        continue;
      }
      walkCopyFiles(repoRoot, full, out);
    } else if (
      /\.(?:ts|md|txt|json|toml)$/.test(entry.name) &&
      !entry.name.endsWith(".test.ts")
    ) {
      const rel = path.relative(repoRoot, full).split(path.sep).join("/");
      if (!SKIP_COPY_REL_PATHS.has(rel)) {
        out.push(full);
      }
    }
  }
  return out;
}

/**
 * Scans repository source, docs, commands, skills, and rules for forbidden
 * zero-penalty or stale synthetic-timer phrases.
 */
export function auditRepoCopyFiles(
  repoRoot: string = DEFAULT_REPO_ROOT,
): string[] {
  const issues: string[] = [];
  const targets: string[] = [];

  for (const dirName of COPY_SCAN_DIRS) {
    walkCopyFiles(repoRoot, path.join(repoRoot, dirName), targets);
  }
  for (const docName of COPY_SCAN_ROOT_DOCS) {
    const full = path.join(repoRoot, docName);
    if (fs.existsSync(full)) targets.push(full);
  }

  for (const full of targets) {
    const rel = path.relative(repoRoot, full).split(path.sep).join("/");
    const content = fs.readFileSync(full, "utf8");
    const zeroPenaltyMatch = content.match(ZERO_PENALTY_RE);
    if (zeroPenaltyMatch) {
      issues.push(
        `${rel}: contains forbidden zero-penalty phrase "${zeroPenaltyMatch[0]}"`,
      );
    }
    const staleMatch = content.match(STALE_PLAYER_COPY_RE);
    if (staleMatch) {
      issues.push(
        `${rel}: contains forbidden stale player copy "${staleMatch[0]}"`,
      );
    }
  }

  return issues;
}

export type ParsedSentinelCliArgs = {
  readonly startDateIso: string;
  readonly days: number;
};

/**
 * Parses CLI flags (`--rolling <N>`, `--from <YYYY-MM-DD>`, `--start <YYYY-MM-DD>`,
 * `--days <N>`), throwing an Error on malformed dates or invalid day counts.
 */
export function parseCliArgs(
  argv: readonly string[],
  now: Date = new Date(),
): ParsedSentinelCliArgs {
  let startDateIso = romeDateIsoFor(now);
  let days = 30;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--rolling") {
      const val = argv[i + 1];
      const parsed = Number(val);
      if (!val || !Number.isInteger(parsed) || parsed < 1) {
        throw new Error(
          `Invalid --rolling value "${val ?? ""}" (expected positive integer).`,
        );
      }
      startDateIso = romeDateIsoFor(now);
      days = parsed;
      i += 1;
    } else if (arg === "--from" || arg === "--start") {
      const val = argv[i + 1];
      if (!val || !isValidIsoCalendarDate(val)) {
        throw new Error(
          `Invalid ${arg} date "${val ?? ""}" (expected real YYYY-MM-DD date).`,
        );
      }
      startDateIso = val;
      i += 1;
    } else if (arg === "--days") {
      const val = argv[i + 1];
      const parsed = Number(val);
      if (!val || !Number.isInteger(parsed) || parsed < 1) {
        throw new Error(
          `Invalid --days value "${val ?? ""}" (expected positive integer).`,
        );
      }
      days = parsed;
      i += 1;
    } else {
      throw new Error(`Unknown CLI argument "${arg}".`);
    }
  }

  return { startDateIso, days };
}

function formatAlertLine(alert: SentinelAlert): string {
  const loc = [
    alert.dateIso,
    alert.mode,
    alert.strategy ? `strategy=${alert.strategy}` : null,
    alert.moveStep !== undefined ? `step=${alert.moveStep}` : null,
    alert.locale ? `locale=${alert.locale}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return `[${alert.code}] (${loc}) ${alert.message}`;
}

export function runCli(
  argv: readonly string[] = process.argv.slice(2),
  repoRoot: string = DEFAULT_REPO_ROOT,
): number {
  let parsed: ParsedSentinelCliArgs;
  try {
    parsed = parseCliArgs(argv);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`BeatAI Arena Sentinel CLI error: ${message}`);
    return 1;
  }

  const startMs = performance.now();
  const summary = auditDailySentinelRange({
    startDateIso: parsed.startDateIso,
    days: parsed.days,
  });
  const repoCopyIssues = auditRepoCopyFiles(repoRoot);
  const elapsedMs = Math.round(performance.now() - startMs);

  console.log(
    [
      `BeatAI Arena Daily Deduction Sentinel (${summary.startDateIso} .. ${summary.endDateIso})`,
      `  Days audited:            ${summary.daysAudited} (standard=${summary.modeCounts.standard}, weekend-4x4=${summary.modeCounts["weekend-4x4"]}, bluff=${summary.modeCounts.bluff})`,
      `  Playthroughs simulated:  ${summary.playthroughsSimulated} (${summary.puzzlesAudited} puzzles × 3 strategies)`,
      `  3-Lives Game Over runs:  ${summary.gameOverSimulations * 2}`,
      `  Clue statements checked: ${summary.clueStatementsChecked} (+ 16-kind × 4-locale matrix)`,
      `  Elapsed:                 ${elapsedMs}ms`,
    ].join("\n"),
  );

  if (summary.alerts.length === 0 && repoCopyIssues.length === 0) {
    console.log("  Result: PASS (0 alerts)");
    return 0;
  }

  console.error(
    `  Result: FAIL (${summary.alerts.length} sentinel alerts, ${repoCopyIssues.length} repo copy issues)`,
  );
  for (const alert of summary.alerts.slice(0, 25)) {
    console.error(`  ! ${formatAlertLine(alert)}`);
  }
  if (summary.alerts.length > 25) {
    console.error(`  ... and ${summary.alerts.length - 25} more alerts.`);
  }
  for (const issue of repoCopyIssues) {
    console.error(`  ! [REPO_COPY_ANOMALY] ${issue}`);
  }
  return 1;
}

const isDirectRun =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  process.exitCode = runCli();
}
