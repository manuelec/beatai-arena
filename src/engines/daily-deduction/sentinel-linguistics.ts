import { formatClue } from "./clue-format.ts";
import { CALLSIGN_POOL } from "./generator.ts";
import type { ClueSpec, DailyLocale } from "./types.ts";
import { DAILY_UI_COPY } from "./ui-copy.ts";

export const SENTINEL_LOCALES: readonly DailyLocale[] = [
  "it",
  "en",
  "fr",
  "es",
];

const CASE_SENSITIVE_STALE_TOKEN_RE = /\b(IA|AI)\b/;
const CASE_INSENSITIVE_STALE_TOKEN_RE =
  /\b(Umano|Umani|Human|Humans|Humain|Humains|Humano|Humanos|Bot 1-Hop|1-Hop|comprese strettamente)\b/i;
const RAW_MATH_OPERATOR_RE = /[><=≠]/;
const UNREPLACED_TEMPLATE_RE = /[{}]|\b(undefined|NaN|null)\b/;

const LOCALE_AGREEMENT_PATTERNS: Readonly<
  Record<
    DailyLocale,
    readonly { readonly pattern: RegExp; readonly reason: string }[]
  >
> = {
  it: [
    {
      pattern: /\b1\s+(Talpe|Agenti)\b/i,
      reason: "Italian singular '1' paired with plural noun",
    },
    {
      pattern: /\b(?:0|[2-9]|1[0-6])\s+(Talpa|Agente)\b/i,
      reason: "Italian 0/plural count paired with singular noun",
    },
    {
      pattern:
        /\b(un\s+Talpa|una\s+Agente|un'Agente|nessun\s+Talpa|nessuna\s+Agente|entrambi\s+Talpe|entrambe\s+Agenti|tutti\s+Talpe|tutte\s+Agenti|stessi\s+Talpe|stesse\s+Agenti|Talpe\s+vicini|Agenti\s+vicine)\b/i,
      reason: "Italian gender/number agreement mismatch",
    },
  ],
  en: [
    {
      pattern: /\b1\s+(Moles|Agents)\b/i,
      reason: "English singular '1' paired with plural noun",
    },
    {
      pattern: /\b(?:0|[2-9]|1[0-6])\s+(Mole|Agent)\b(?![\s-]*total)/i,
      reason: "English 0/plural count paired with singular noun",
    },
    {
      pattern: /\b(a\s+Agent|an\s+Mole|1\s+are\b|(?:[2-9]|1[0-6])\s+is\b)/i,
      reason: "English article or verb agreement mismatch",
    },
  ],
  fr: [
    {
      pattern: /\b[01]\s+(Taupes|Agents)\b/i,
      reason: "French 0/1 count paired with plural noun",
    },
    {
      pattern: /\b(?:[2-9]|1[0-6])\s+(Taupe|Agent)\b/i,
      reason: "French plural count paired with singular noun",
    },
    {
      pattern:
        /\b(un\s+Taupe|une\s+Agent|aucun\s+Taupe|aucune\s+Agent|tous\s+Taupes|toutes\s+Agents|de\s+Agents)\b/i,
      reason:
        "French gender agreement or missing elision ('de Agents' -> \"d'Agents\")",
    },
  ],
  es: [
    {
      pattern: /\b1\s+(Topos|Agentes)\b/i,
      reason: "Spanish singular '1' paired with plural noun",
    },
    {
      pattern: /\b(?:0|[2-9]|1[0-6])\s+(Topo|Agente)\b/i,
      reason: "Spanish 0/plural count paired with singular noun",
    },
    {
      pattern:
        /\b(una\s+Topo|una\s+Agente|ninguna\s+Topo|ninguna\s+Agente|ambas\s+Topos|ambas\s+Agentes|todas\s+Topos|todas\s+Agentes|mismas\s+Topos|mismas\s+Agentes)\b/i,
      reason: "Spanish gender/number agreement mismatch",
    },
  ],
};

/**
 * Checks a single formatted suspect statement (`shortText`, `fullText`, `scopeLabel`)
 * for stale terminology, math-operator leaks, unreplaced placeholders, or Romance/English
 * grammar & number/gender agreement errors.
 */
export function checkClueStatementLinguistics(params: {
  readonly spec: ClueSpec;
  readonly cols: 3 | 4;
  readonly rows: 4;
  readonly locale: DailyLocale;
  readonly callsigns: readonly string[];
}): string[] {
  const { spec, cols, rows, locale, callsigns } = params;
  const formatted = formatClue(spec, cols, rows, locale, callsigns);
  const issues: string[] = [];

  if (formatted.shortText.trim().length === 0) {
    issues.push("Empty shortText");
  }
  if (formatted.fullText.trim().length <= formatted.shortText.trim().length) {
    issues.push(
      `fullText ("${formatted.fullText}") must be more descriptive than shortText ("${formatted.shortText}")`,
    );
  }
  if (formatted.scopeLabel.trim().length === 0) {
    issues.push("Empty scopeLabel");
  }
  if (formatted.scopeCells.length === 0) {
    issues.push(`Clue kind "${spec.kind}" produced 0 scopeCells`);
  }

  const combined = `${formatted.shortText} | ${formatted.fullText} | ${formatted.scopeLabel}`;

  if (UNREPLACED_TEMPLATE_RE.test(combined)) {
    issues.push(`Unreplaced template or invalid token in "${combined}"`);
  }
  if (
    CASE_SENSITIVE_STALE_TOKEN_RE.test(combined) ||
    CASE_INSENSITIVE_STALE_TOKEN_RE.test(combined)
  ) {
    issues.push(
      `Stale non-spy terminology inside suspect statement (${locale}, ${spec.kind}): "${combined}"`,
    );
  }
  if (
    RAW_MATH_OPERATOR_RE.test(formatted.shortText) ||
    RAW_MATH_OPERATOR_RE.test(formatted.fullText)
  ) {
    issues.push(
      `Raw math comparison operator leaked in statement (${locale}, ${spec.kind}): "${combined}"`,
    );
  }

  for (const rule of LOCALE_AGREEMENT_PATTERNS[locale]) {
    if (
      rule.pattern.test(formatted.shortText) ||
      rule.pattern.test(formatted.fullText)
    ) {
      issues.push(
        `${rule.reason} (${locale}, ${spec.kind}): short="${formatted.shortText}" full="${formatted.fullText}"`,
      );
    }
  }

  return issues;
}

/**
 * Exhaustively exercises all 16 `ClueSpec` kinds across singular/zero/plural counts
 * and both identities in all 4 locales so grammar regressions are caught even for rare
 * weekend/bluff clue templates.
 */
export function auditAllClueTemplates(): string[] {
  const names = CALLSIGN_POOL.slice(0, 16);
  const specs: ClueSpec[] = [];

  for (const identity of ["mole", "agent"] as const) {
    for (const count of [0, 1, 2, 3, 5]) {
      specs.push({
        kind: "neighbors_exact",
        speaker: 5,
        identity,
        count,
        tier: 1,
      });
    }
    for (const count of [0, 1, 2, 4]) {
      specs.push({
        kind: "orthogonal_exact",
        speaker: 5,
        identity,
        count,
        tier: 1,
      });
      specs.push({ kind: "row_exact", row: 1, identity, count, tier: 1 });
      specs.push({ kind: "col_exact", col: 1, identity, count, tier: 1 });
      specs.push({ kind: "corners_exact", identity, count, tier: 2 });
    }
    for (const count of [0, 1, 2]) {
      specs.push({
        kind: "between_exact",
        cellA: 0,
        cellB: 3,
        identity,
        count,
        tier: 1,
      });
      specs.push({
        kind: "shared_neighbors_exact",
        speaker: 0,
        otherCell: 5,
        identity,
        count,
        tier: 3,
      });
    }
    specs.push({ kind: "row_majority", row: 0, identity, tier: 2 });
    specs.push({ kind: "col_majority", col: 0, identity, tier: 2 });
    specs.push({ kind: "row_connected", row: 2, identity, tier: 2 });
    specs.push({ kind: "col_connected", col: 2, identity, tier: 2 });
    specs.push({
      kind: "rows_compare",
      rowA: 0,
      rowB: 2,
      relation: "more",
      identity,
      tier: 3,
    });
    specs.push({
      kind: "rows_compare",
      rowA: 0,
      rowB: 2,
      relation: "equal",
      identity,
      tier: 3,
    });
    specs.push({
      kind: "cols_compare",
      colA: 0,
      colB: 2,
      relation: "more",
      identity,
      tier: 3,
    });
    specs.push({
      kind: "cols_compare",
      colA: 0,
      colB: 2,
      relation: "equal",
      identity,
      tier: 3,
    });
    specs.push({ kind: "global_exact", identity, count: 5, tier: 3 });
    specs.push({ kind: "direct_identity", targetCell: 2, identity, tier: 1 });
  }
  specs.push({
    kind: "pair_relation",
    cellA: 1,
    cellB: 4,
    relation: "same",
    tier: 1,
  });
  specs.push({
    kind: "pair_relation",
    cellA: 1,
    cellB: 4,
    relation: "different",
    tier: 1,
  });

  const issues: string[] = [];
  for (const spec of specs) {
    for (const locale of SENTINEL_LOCALES) {
      const found = checkClueStatementLinguistics({
        spec,
        cols: 4,
        rows: 4,
        locale,
        callsigns: names,
      });
      issues.push(...found);
    }
  }
  return issues;
}

/**
 * Audits all 4 locales of `DAILY_UI_COPY` for forbidden zero-penalty / synthetic-bot
 * phrases and interpolated singular/plural consistency (`lives = 1` vs `lives = 2`).
 */
export function auditDailyUiCopyStrings(): string[] {
  const issues: string[] = [];
  const forbiddenUiRe =
    /nessuna vita persa|0 penalty|0 pénalité|0 penalización|agente IA alla cieca|Bot 1-Hop|IA Benchmark 1-Hop|1:33/i;
  const singularMismatchRe = /\b1\s+(rimaste|restantes|covers\s+left)\b/i;

  for (const locale of SENTINEL_LOCALES) {
    const copy = DAILY_UI_COPY[locale];
    const serialized = JSON.stringify(copy);
    if (forbiddenUiRe.test(serialized)) {
      issues.push(
        `DAILY_UI_COPY.${locale} contains forbidden stale phrase: ${serialized.match(forbiddenUiRe)?.[0]}`,
      );
    }

    for (const lives of [1, 2]) {
      for (const [field, template] of [
        ["feedbackInsufficient", copy.feedbackInsufficient],
        ["feedbackMistake", copy.feedbackMistake],
      ] as const) {
        const rendered = template
          .replace("{name}", "Ada (A1)")
          .replace("{lives}", String(lives));
        if (UNREPLACED_TEMPLATE_RE.test(rendered)) {
          issues.push(
            `DAILY_UI_COPY.${locale}.${field} left unreplaced placeholder: "${rendered}"`,
          );
        }
        if (singularMismatchRe.test(rendered)) {
          issues.push(
            `DAILY_UI_COPY.${locale}.${field} has singular/plural mismatch for lives=${lives}: "${rendered}"`,
          );
        }
      }
    }

    const singleHintRendered = copy.lensHintHelper.replace("{name}", "Ada");
    if (UNREPLACED_TEMPLATE_RE.test(singleHintRendered)) {
      issues.push(
        `DAILY_UI_COPY.${locale}.lensHintHelper left unreplaced placeholder: "${singleHintRendered}"`,
      );
    }
    const multiHintRendered = copy.lensMultiHintHelper.replace(
      "{names}",
      "Ada, Leo",
    );
    if (UNREPLACED_TEMPLATE_RE.test(multiHintRendered)) {
      issues.push(
        `DAILY_UI_COPY.${locale}.lensMultiHintHelper left unreplaced placeholder: "${multiHintRendered}"`,
      );
    }
  }
  return issues;
}
