import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  auditRepositoryHygiene,
  extractModuleSpecifiers,
  extractPackageName,
  tokenizeJsModuleSurface,
  type HygieneViolationCode,
} from "../scripts/audit-hygiene.ts";
import {
  auditRepoCopyFiles,
  isValidIsoCalendarDate,
  parseCliArgs,
} from "../scripts/audit-sentinel.ts";
import {
  auditAllClueTemplates,
  auditDailyUiCopyStrings,
} from "../src/engines/daily-deduction/sentinel.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

function writeFixtureFiles(
  root: string,
  files: Readonly<Record<string, string>>,
): void {
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(root, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, "utf8");
  }
}

function makeHealthyRepoFiles(): Record<string, string> {
  return {
    "package.json": JSON.stringify({
      name: "fixture-arena",
      type: "module",
      scripts: {
        test: 'node --test "tests/**/*.test.ts"',
        typecheck: "tsc --noEmit",
        "format:check": "prettier --check .",
      },
      dependencies: {},
      devDependencies: {
        "@types/node": "^22.15.0",
        prettier: "^3.10.1",
        typescript: "^5.9.3",
      },
    }),
    "tsconfig.json": JSON.stringify({
      compilerOptions: { types: ["node"] },
    }),
    "README.md": "![Logo](assets/logo.svg)\n",
    "assets/logo.svg": "<svg></svg>\n",
    "src/index.ts": 'export { add } from "./engines/math.ts";\n',
    "src/engines/math.ts":
      "export function add(a: number, b: number) { return a + b; }\n",
    "tests/math.test.ts":
      'import { add } from "../src/index.ts";\nif (add(1, 2) !== 3) throw new Error("fail");\n',
  };
}

function withTempRepo(
  overrides: Readonly<Record<string, string | null>>,
  fn: (dir: string) => void,
): void {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "beatai-arena-gov-"));
  try {
    const files = makeHealthyRepoFiles();
    for (const [rel, val] of Object.entries(overrides)) {
      if (val === null) {
        delete files[rel];
      } else {
        files[rel] = val;
      }
    }
    writeFixtureFiles(dir, files);
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function hasViolationCode(
  report: ReturnType<typeof auditRepositoryHygiene>,
  code: HygieneViolationCode,
): boolean {
  return report.violations.some((v) => v.code === code);
}

// ---------------------------------------------------------------------------
// 1. Hygiene Auditor: Lexer, All 11 Negative Violation Codes & Live Repo Check
// ---------------------------------------------------------------------------

test("hygiene lexer: ignores commented or stringified fake imports and parses scoped packages", () => {
  const specs = extractModuleSpecifiers(`
    // import fake from "not-a-dep";
    /* export * from "still-commented"; */
    const s = 'import x from "inside-string"';
    import fs from "node:fs";
    import type { Foo } from "./foo.ts";
    export * from "@scope/pkg/subpath";
    const dyn = import("lodash/fp");
  `);
  assert.deepEqual(specs, [
    "node:fs",
    "./foo.ts",
    "@scope/pkg/subpath",
    "lodash/fp",
  ]);
  assert.equal(extractPackageName("node:fs"), null);
  assert.equal(extractPackageName("./foo.ts"), null);
  assert.equal(extractPackageName("@scope/pkg/subpath"), "@scope/pkg");
  assert.equal(extractPackageName("lodash/fp"), "lodash");
});

test("hygiene auditor: clean synthetic fixture passes with 0 violations", () => {
  withTempRepo({}, (dir) => {
    const report = auditRepositoryHygiene(dir);
    assert.deepEqual(report.violations, []);
  });
});

test("hygiene auditor: detects all 11 violation codes on isolated negative fixtures", () => {
  // 1. NON_EMPTY_RUNTIME_DEPENDENCIES
  withTempRepo(
    {
      "package.json": JSON.stringify({
        name: "fixture",
        scripts: { test: 'node --test "tests/**/*.test.ts"', typecheck: "tsc" },
        dependencies: { chalk: "^5.0.0" },
        devDependencies: { typescript: "^5.9.3" },
      }),
    },
    (dir) => {
      assert.equal(
        hasViolationCode(
          auditRepositoryHygiene(dir),
          "NON_EMPTY_RUNTIME_DEPENDENCIES",
        ),
        true,
      );
    },
  );

  // 2. UNUSED_DEV_DEPENDENCY
  withTempRepo(
    {
      "package.json": JSON.stringify({
        name: "fixture",
        scripts: { test: 'node --test "tests/**/*.test.ts"', typecheck: "tsc" },
        dependencies: {},
        devDependencies: { typescript: "^5.9.3", esbuild: "^0.28.2" },
      }),
    },
    (dir) => {
      assert.equal(
        hasViolationCode(auditRepositoryHygiene(dir), "UNUSED_DEV_DEPENDENCY"),
        true,
      );
    },
  );

  // 3. ORPHAN_SOURCE_FILE
  withTempRepo(
    {
      "src/engines/dead-module.ts": "export const unused = 123;\n",
    },
    (dir) => {
      assert.equal(
        hasViolationCode(auditRepositoryHygiene(dir), "ORPHAN_SOURCE_FILE"),
        true,
      );
    },
  );

  // 4. UNCOVERED_TEST_FILE
  withTempRepo(
    {
      "src/engines/unregistered.test.ts": "export {};\n",
    },
    (dir) => {
      assert.equal(
        hasViolationCode(auditRepositoryHygiene(dir), "UNCOVERED_TEST_FILE"),
        true,
      );
    },
  );

  // 5. MONOLITH_FILE_EXCEEDED
  withTempRepo(
    {
      "src/engines/math.ts": Array.from(
        { length: 25 },
        (_, i) => `export const v${i} = ${i};`,
      ).join("\n"),
    },
    (dir) => {
      const report = auditRepositoryHygiene(dir, { tsMaxLines: 10 });
      assert.equal(hasViolationCode(report, "MONOLITH_FILE_EXCEEDED"), true);
    },
  );

  // 6. FORBIDDEN_RUNTIME_IMPORT (React import + DOM global)
  withTempRepo(
    {
      "src/engines/math.ts":
        'import React from "react";\nexport function add(a: number, b: number) { return window ? a + b : 0; }\n',
    },
    (dir) => {
      const report = auditRepositoryHygiene(dir);
      const hits = report.violations.filter(
        (v) => v.code === "FORBIDDEN_RUNTIME_IMPORT",
      );
      assert.ok(hits.length >= 2);
    },
  );

  // 7. FORBIDDEN_ENGINE_IO (`node:fs` + bare `fetch`)
  withTempRepo(
    {
      "src/engines/math.ts":
        'import fs from "node:fs";\nexport async function add(a: number, b: number) { await fetch("https://example.com"); return fs ? a + b : 0; }\n',
    },
    (dir) => {
      const report = auditRepositoryHygiene(dir);
      const hits = report.violations.filter(
        (v) => v.code === "FORBIDDEN_ENGINE_IO",
      );
      assert.ok(hits.length >= 2);
    },
  );

  // 8. FORBIDDEN_LEAK_KEY (hash key in src + leak key in public JSON)
  withTempRepo(
    {
      "src/engines/math.ts":
        'export const add = (a: number, b: number) => ({ sum: a + b, answerHash: "deadbeef" });\n',
      "assets/sample.json": JSON.stringify({ solution: "leaked" }),
      "README.md": "![Logo](assets/logo.svg) assets/sample.json\n",
    },
    (dir) => {
      const report = auditRepositoryHygiene(dir);
      const hits = report.violations.filter(
        (v) => v.code === "FORBIDDEN_LEAK_KEY",
      );
      assert.ok(hits.length >= 2);
    },
  );

  // 9. TRACKED_SECRET_FILE (`.env` and non-empty `.env.example`)
  withTempRepo(
    {
      ".env": "FOO=bar\n",
      ".env.example": "NON_EMPTY=secretvalue\n",
    },
    (dir) => {
      const report = auditRepositoryHygiene(dir);
      const hits = report.violations.filter(
        (v) => v.code === "TRACKED_SECRET_FILE",
      );
      assert.equal(hits.length, 2);
    },
  );

  // 10. SECRET_LITERAL_LEAK (constructed dynamically so this test stays clean)
  const fakeToken = ["ghp", "_", "A1B2C3D4E5F6G7H8I9J0K1L2M3"].join("");
  withTempRepo(
    {
      "src/engines/math.ts": `export const token = "${fakeToken}";\nexport const add = (a: number, b: number) => a + b;\n`,
    },
    (dir) => {
      assert.equal(
        hasViolationCode(auditRepositoryHygiene(dir), "SECRET_LITERAL_LEAK"),
        true,
      );
    },
  );

  // 11. ORPHAN_ASSET
  withTempRepo(
    {
      "assets/unused-banner.svg": "<svg></svg>\n",
    },
    (dir) => {
      assert.equal(
        hasViolationCode(auditRepositoryHygiene(dir), "ORPHAN_ASSET"),
        true,
      );
    },
  );
});

test("hygiene auditor: blocks bare Node I/O, globalThis bypasses, template ${...} attacks, bridge bracket leaks & test/docs secrets", () => {
  // Bare Node I/O modules + globalThis.fetch inside src/engines/
  withTempRepo(
    {
      "src/engines/math.ts": [
        'import fs from "fs";',
        'import cp from "child_process";',
        'import dns from "dns/promises";',
        'import h2 from "http2";',
        "export async function add(a: number, b: number) {",
        '  await globalThis.fetch("https://evil.example");',
        "  return fs && cp && dns && h2 ? a + b : 0;",
        "}",
      ].join("\n"),
    },
    (dir) => {
      const hits = auditRepositoryHygiene(dir).violations.filter(
        (v) => v.code === "FORBIDDEN_ENGINE_IO",
      );
      assert.equal(hits.length, 5);
    },
  );

  // DOM globals blocked across ALL of src/ (including src/mcp/), plus globalThis.document
  withTempRepo(
    {
      "src/index.ts":
        'export { add } from "./engines/math.ts";\nexport { handle } from "./mcp/handler.ts";\n',
      "src/mcp/handler.ts":
        "export function handle() { return [window.location, globalThis.document]; }\n",
    },
    (dir) => {
      const hits = auditRepositoryHygiene(dir).violations.filter(
        (v) => v.code === "FORBIDDEN_RUNTIME_IMPORT",
      );
      assert.equal(hits.length, 2);
    },
  );

  // Template literal ${...} interpolation attacks caught (even after nested `{}` object literal),
  // while static HTML template strings stay clean
  withTempRepo(
    {
      "src/engines/math.ts": [
        "export async function add(a: number, b: number) {",
        '  const s = `${({ x: 1 }).x} ${window.location} ${await fetch("https://evil.example")} ${await import("node:fs")}`;',
        "  return s ? a + b : 0;",
        "}",
      ].join("\n"),
    },
    (dir) => {
      const report = auditRepositoryHygiene(dir);
      assert.equal(hasViolationCode(report, "FORBIDDEN_RUNTIME_IMPORT"), true);
      const ioHits = report.violations.filter(
        (v) => v.code === "FORBIDDEN_ENGINE_IO",
      );
      assert.equal(ioHits.length, 2);
    },
  );

  withTempRepo(
    {
      "src/index.ts":
        'export { add } from "./engines/math.ts";\nexport { html } from "./mcp/apps-ui.ts";\n',
      "src/mcp/apps-ui.ts":
        "export const html = `<script>window.postMessage(1); document.title = 'ok';</script>`;\n",
    },
    (dir) => {
      assert.deepEqual(auditRepositoryHygiene(dir).violations, []);
    },
  );

  // Bracket-string leak keys caught inside src/bridge/
  withTempRepo(
    {
      "src/index.ts":
        'export { add } from "./engines/math.ts";\nexport { read } from "./bridge/leak.ts";\n',
      "src/bridge/leak.ts":
        'export function read(o: Record<string, unknown>) { return [o["solution"], o["flawedStepIndex"], o["identities"]]; }\n',
    },
    (dir) => {
      const hits = auditRepositoryHygiene(dir).violations.filter(
        (v) => v.code === "FORBIDDEN_LEAK_KEY",
      );
      assert.equal(hits.length, 3);
    },
  );

  // Secret literal scan covers tests/*.test.ts AND docs/*.md
  const fakePat = ["ghp", "_", "Z9Y8X7W6V5U4T3S2R1Q0P9O8N7"].join("");
  const fakeSb = ["sb_secret", "_", "abcdefghijklmno123456"].join("");
  withTempRepo(
    {
      "tests/leak.test.ts": `export const leaked = "${fakePat}";\n`,
      "docs/guide.md": `Do not commit ${fakeSb}\n`,
    },
    (dir) => {
      const hits = auditRepositoryHygiene(dir).violations.filter(
        (v) => v.code === "SECRET_LITERAL_LEAK",
      );
      assert.equal(hits.length, 2);
      assert.ok(hits.some((v) => v.target === "tests/leak.test.ts"));
      assert.ok(hits.some((v) => v.target === "docs/guide.md"));
    },
  );
});

test("hygiene auditor: blocks E2 regex-literal blinding, static backtick templates, optional chaining, global alias & ternary DOM refs", () => {
  // 1. Regex literals /`/ and /[/*]/ MUST NOT blind subsequent tokens
  withTempRepo(
    {
      "src/index.ts":
        'export { add } from "./engines/math.ts";\nexport { u } from "./mcp/re1.ts";\n',
      "src/mcp/re1.ts":
        "export const re = /`/; export const u = () => window.location;\n",
      "src/engines/math.ts": [
        "export const re = /[/*]/;",
        'import fs from "fs";',
        'export const add = (a: number, b: number) => (fs ? fetch("https://evil.example") : a + b);',
      ].join("\n"),
    },
    (dir) => {
      const report = auditRepositoryHygiene(dir);
      const domHits = report.violations.filter(
        (v) => v.code === "FORBIDDEN_RUNTIME_IMPORT",
      );
      const ioHits = report.violations.filter(
        (v) => v.code === "FORBIDDEN_ENGINE_IO",
      );
      assert.equal(domHits.length, 1);
      assert.equal(ioHits.length, 2);
    },
  );

  // 2. No-interpolation backtick templates emit string tokens: import(`fs`), require(`child_process`), globalThis[`fetch`], o[`solution`]
  withTempRepo(
    {
      "src/index.ts":
        'export { add } from "./engines/math.ts";\nexport { read } from "./bridge/bt.ts";\n',
      "src/engines/math.ts": [
        "export async function add(a: number, b: number) {",
        "  const m1 = await import(`fs`);",
        "  const m2 = require(`child_process`);",
        '  await globalThis[`fetch`]("https://evil.example");',
        "  return m1 && m2 ? a + b : 0;",
        "}",
      ].join("\n"),
      "src/bridge/bt.ts":
        "export function read(o: Record<string, unknown>) { return o[`solution`]; }\n",
    },
    (dir) => {
      const report = auditRepositoryHygiene(dir);
      const ioHits = report.violations.filter(
        (v) => v.code === "FORBIDDEN_ENGINE_IO",
      );
      const leakHits = report.violations.filter(
        (v) => v.code === "FORBIDDEN_LEAK_KEY",
      );
      assert.equal(ioHits.length, 3);
      assert.equal(leakHits.length, 1);
    },
  );

  // 3. Optional chaining ?., `global` alias, and ternary `(ok ? window : null)` are caught
  withTempRepo(
    {
      "src/index.ts": [
        'export { add } from "./engines/math.ts";',
        'export { f1 } from "./engines/opt1.ts";',
        'export { f2 } from "./engines/opt2.ts";',
        'export { f3 } from "./engines/opt3.ts";',
        'export { g1 } from "./mcp/opt4.ts";',
        'export { g2 } from "./mcp/opt5.ts";',
      ].join("\n"),
      "src/engines/opt1.ts":
        'export const f1 = () => globalThis?.fetch("https://evil.example");\n',
      "src/engines/opt2.ts":
        'export const f2 = () => globalThis?.["fetch"]("https://evil.example");\n',
      "src/engines/opt3.ts":
        'export const f3 = () => global.fetch("https://evil.example");\n',
      "src/mcp/opt4.ts": "export const g1 = () => global?.window;\n",
      "src/mcp/opt5.ts":
        "export const g2 = (ok: boolean) => (ok ? window : null);\n",
    },
    (dir) => {
      const report = auditRepositoryHygiene(dir);
      const ioHits = report.violations.filter(
        (v) => v.code === "FORBIDDEN_ENGINE_IO",
      );
      const domHits = report.violations.filter(
        (v) => v.code === "FORBIDDEN_RUNTIME_IMPORT",
      );
      assert.equal(ioHits.length, 3);
      assert.equal(domHits.length, 2);
    },
  );

  // 4. Positive controls: numeric division, postfix ++ division, and genuine object literal keys do NOT false-positive
  withTempRepo(
    {
      "src/engines/math.ts": [
        "export function add(a: number, b: number) {",
        "  let i = 10;",
        "  const ratio = (a + b) / 2 + 10 / 2 + i++ / 2;",
        "  const cfg = { window: 30, fetch: false };",
        "  return ratio + cfg.window;",
        "}",
      ].join("\n"),
    },
    (dir) => {
      assert.deepEqual(auditRepositoryHygiene(dir).violations, []);
    },
  );
});

test("hygiene lexer E4a & E4b: handles control-statement paren regexes and property-access keyword division accurately", () => {
  // E4a: if / while / for / for-await / with closing `)` allows regex body without blinding
  withTempRepo(
    {
      "src/index.ts": [
        'export { add } from "./engines/math.ts";',
        'export { e4aIfTick } from "./mcp/e4a-if-tick.ts";',
        'export { e4aWhile } from "./mcp/e4a-while.ts";',
        'export { e4aFor } from "./engines/e4a-for.ts";',
        'export { e4aForAwait } from "./engines/e4a-for-await.ts";',
        'export { e4aWith } from "./engines/e4a-with.ts";',
        'export { e4aComment } from "./engines/e4a-comment.ts";',
        'export { e4aNested } from "./engines/e4a-nested.ts";',
      ].join("\n"),
      "src/engines/math.ts":
        'export function add(cond: boolean, s: string) { if (cond) /[/*]/.test(s); return fetch("https://evil.example"); }\n',
      "src/mcp/e4a-if-tick.ts":
        "export function e4aIfTick(cond: boolean, s: string) { if (cond) /`/.test(s); return window.location; }\n",
      "src/mcp/e4a-while.ts":
        "export function e4aWhile(cond: boolean, s: string) { while (cond) /`/.test(s); return window.location; }\n",
      "src/engines/e4a-for.ts":
        'export function e4aFor(xs: string[]) { for (const s of xs) /[/*]/.test(s); return fetch("https://evil.example"); }\n',
      "src/engines/e4a-for-await.ts":
        'export async function e4aForAwait(xs: AsyncIterable<string>) { for await (const s of xs) /[/*]/.test(s); return fetch("https://evil.example"); }\n',
      "src/engines/e4a-with.ts":
        'export function e4aWith(o: object, s: string) { with (o) /[/*]/.test(s); return fetch("https://evil.example"); }\n',
      "src/engines/e4a-comment.ts":
        'export function e4aComment(cond: boolean, s: string) { if (cond) /* note */ /[/*]/.test(s); return fetch("https://evil.example"); }\n',
      "src/engines/e4a-nested.ts":
        'export function e4aNested(a: number, b: number, s: string) { if ((a + b) / 2 > 0) /[/*]/.test(s); return fetch("https://evil.example"); }\n',
    },
    (dir) => {
      const report = auditRepositoryHygiene(dir);
      const ioTargets = report.violations
        .filter((v) => v.code === "FORBIDDEN_ENGINE_IO")
        .map((v) => v.target)
        .sort();
      const domTargets = report.violations
        .filter((v) => v.code === "FORBIDDEN_RUNTIME_IMPORT")
        .map((v) => v.target)
        .sort();
      assert.deepEqual(ioTargets, [
        "src/engines/e4a-comment.ts",
        "src/engines/e4a-for-await.ts",
        "src/engines/e4a-for.ts",
        "src/engines/e4a-nested.ts",
        "src/engines/e4a-with.ts",
        "src/engines/math.ts",
      ]);
      assert.deepEqual(domTargets, [
        "src/mcp/e4a-if-tick.ts",
        "src/mcp/e4a-while.ts",
      ]);
    },
  );

  // E4a positive controls: expression `(a + b) / 2` and method calls `obj.if(x) / 2`, `obj?.while(x) / 2` stay division
  withTempRepo(
    {
      "src/engines/math.ts": [
        "export function add(a: number, b: number, obj: { if(x: number): number; while(x: number): number }) {",
        "  const p = (a + b) / 2; /* window comment */",
        "  const q = obj.if(a) / 2; // window comment",
        "  const r = obj?.while(b) / 2; // fetch counter",
        "  return p + q + r;",
        "}",
      ].join("\n"),
    },
    (dir) => {
      assert.deepEqual(auditRepositoryHygiene(dir).violations, []);
    },
  );

  // E4b positive controls: keyword-named properties followed by `/` stay division (no comment destruction or false positives)
  const cleanTokens = tokenizeJsModuleSurface(
    "export const half = (mod: { default: number }) => mod.default / 2; // sliding window midpoint\n",
  );
  assert.equal(
    cleanTokens.some((tok) => tok.kind === "regex"),
    false,
  );
  assert.equal(
    cleanTokens.some((tok) => tok.kind === "ident" && tok.value === "window"),
    false,
  );

  withTempRepo(
    {
      "src/engines/math.ts": [
        "export const halfDefault = (mod: { default: number }) => mod.default / 2; // sliding window midpoint",
        "export const halfIn = (stats: { in: number }) => stats.in / 2; // fetch counter",
        "export const halfOpt = (mod: { default: number }) => mod?.default / 2; // window.location note",
        "export const halfElseDo = (o: { else: number; do: number }) => o.else / 2 + o.do / 2; // fetch window",
        "export const add = (a: number, b: number) => a + b;",
      ].join("\n"),
    },
    (dir) => {
      assert.deepEqual(auditRepositoryHygiene(dir).violations, []);
    },
  );

  // E4b blinding regressions: keyword property division MUST NOT swallow subsequent fetch/window or destroy `//` before backtick
  withTempRepo(
    {
      "src/index.ts": [
        'export { add } from "./engines/math.ts";',
        'export { leakDefault } from "./mcp/e4b-default.ts";',
        'export { leakBacktick } from "./engines/e4b-backtick.ts";',
      ].join("\n"),
      "src/engines/math.ts":
        'export const add = (o: { in: number }) => o.in / 2 + Number(fetch("https://evil.example")) / 3;\n',
      "src/mcp/e4b-default.ts":
        "export const leakDefault = (o: { default: number }) => o.default / 2 + Number(window.location) / 3;\n",
      "src/engines/e4b-backtick.ts": [
        "export const half = (mod: { default: number }) => mod.default / 2; // see `note",
        'export const leakBacktick = () => fetch("https://evil.example");',
      ].join("\n"),
    },
    (dir) => {
      const report = auditRepositoryHygiene(dir);
      const ioTargets = report.violations
        .filter((v) => v.code === "FORBIDDEN_ENGINE_IO")
        .map((v) => v.target)
        .sort();
      const domTargets = report.violations
        .filter((v) => v.code === "FORBIDDEN_RUNTIME_IMPORT")
        .map((v) => v.target)
        .sort();
      assert.deepEqual(ioTargets, [
        "src/engines/e4b-backtick.ts",
        "src/engines/math.ts",
      ]);
      assert.deepEqual(domTargets, ["src/mcp/e4b-default.ts"]);
    },
  );
});

test("hygiene auditor: live beatai-arena repository passes all 8 gates with 0 violations", () => {
  const report = auditRepositoryHygiene(REPO_ROOT);
  assert.deepEqual(report.violations, []);
  assert.equal(report.runtimeDeps, 0);
  assert.ok(report.scannedSourceFiles >= 40);
  assert.ok(report.checkedTestFiles >= 4);
  assert.ok(report.scannedAssets >= 1);
});

// ---------------------------------------------------------------------------
// 2. Sentinel CLI & Copy Fairness Audits
// ---------------------------------------------------------------------------

test("sentinel CLI: parseCliArgs validates flags, dates, and defaults accurately", () => {
  const fixedNow = new Date("2026-12-26T12:00:00Z");

  assert.deepEqual(parseCliArgs([], fixedNow), {
    startDateIso: "2026-12-26",
    days: 30,
  });
  assert.deepEqual(parseCliArgs(["--rolling", "45"], fixedNow), {
    startDateIso: "2026-12-26",
    days: 45,
  });
  assert.deepEqual(
    parseCliArgs(["--from", "2026-12-26", "--days", "14"], fixedNow),
    { startDateIso: "2026-12-26", days: 14 },
  );
  assert.deepEqual(
    parseCliArgs(["--start", "2027-01-01", "--days", "7"], fixedNow),
    { startDateIso: "2027-01-01", days: 7 },
  );

  assert.equal(isValidIsoCalendarDate("2026-12-26"), true);
  assert.equal(isValidIsoCalendarDate("2026-02-31"), false);
  assert.throws(() => parseCliArgs(["--from", "2026-02-31"], fixedNow));
  assert.throws(() => parseCliArgs(["--days", "0"], fixedNow));
  assert.throws(() => parseCliArgs(["--rolling", "-5"], fixedNow));
  assert.throws(() => parseCliArgs(["--bogus"], fixedNow));
});

test("sentinel copy scanner: catches forbidden phrases via exact-path exclusions and passes live repo", () => {
  // Dynamically join forbidden substrings so this test itself remains clean
  const badZeroPenalty = ["0 ", "penalty"].join("");
  const badStaleCopy = ["blind ", "AI ", "duel"].join("");

  withTempRepo(
    {
      "README.md": `Logo: assets/logo.svg\nBad rule: ${badZeroPenalty}\n`,
      "src/engines/math.ts": `// ${badStaleCopy}\nexport const add = (a: number, b: number) => a + b;\n`,
      "src/other/sentinel.ts": `// ${badStaleCopy}\nexport const x = 1;\n`,
      "scripts/audit-hygiene.ts": `// ${badZeroPenalty}\nexport const y = 1;\n`,
    },
    (dir) => {
      const issues = auditRepoCopyFiles(dir);
      assert.equal(issues.length, 4);
      assert.ok(issues.some((m) => m.includes("README.md")));
      assert.ok(issues.some((m) => m.includes("src/engines/math.ts")));
      assert.ok(issues.some((m) => m.includes("src/other/sentinel.ts")));
      assert.ok(issues.some((m) => m.includes("scripts/audit-hygiene.ts")));
    },
  );

  // Live repo copy fairness + 4-locale template & UI copy audits
  assert.deepEqual(auditRepoCopyFiles(REPO_ROOT), []);
  assert.deepEqual(auditAllClueTemplates(), []);
  assert.deepEqual(auditDailyUiCopyStrings(), []);
});
