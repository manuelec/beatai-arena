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

test("hygiene auditor: live beatai-arena repository passes all 8 gates with 0 violations", () => {
  const report = auditRepositoryHygiene(REPO_ROOT);
  assert.deepEqual(report.violations, []);
  assert.equal(report.runtimeDeps, 0);
  assert.ok(report.scannedSourceFiles >= 40);
  assert.ok(report.checkedTestFiles >= 2);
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

test("sentinel copy scanner: catches forbidden phrases in synthetic fixtures and passes live repo", () => {
  // Dynamically join forbidden substrings so this test itself remains clean
  const badZeroPenalty = ["0 ", "penalty"].join("");
  const badStaleCopy = ["blind ", "AI ", "duel"].join("");

  withTempRepo(
    {
      "README.md": `Logo: assets/logo.svg\nBad rule: ${badZeroPenalty}\n`,
      "src/engines/math.ts": `// ${badStaleCopy}\nexport const add = (a: number, b: number) => a + b;\n`,
    },
    (dir) => {
      const issues = auditRepoCopyFiles(dir);
      assert.equal(issues.length, 2);
      assert.ok(issues.some((m) => m.includes("README.md")));
      assert.ok(issues.some((m) => m.includes("src/engines/math.ts")));
    },
  );

  // Live repo copy fairness + 4-locale template & UI copy audits
  assert.deepEqual(auditRepoCopyFiles(REPO_ROOT), []);
  assert.deepEqual(auditAllClueTemplates(), []);
  assert.deepEqual(auditDailyUiCopyStrings(), []);
});
