/**
 * Zero-dependency static repository hygiene auditor for BeatAI Arena.
 *
 * Enforces 8 hard gates across `package.json`, `src/`, `scripts/`, `tests/`, and `assets/`:
 *   1. Zero runtime `dependencies`
 *   2. Zero unused `devDependencies`
 *   3. 100% test registration coverage in `package.json#scripts.test`
 *   4. Zero orphan / unreachable `.ts` modules in `src/`
 *   5. Hard `<= 900`-line ceiling on all non-test `.ts` modules (zero legacy overrides)
 *   6. Runtime purity (zero React/Next/DOM/Supabase) & engine I/O isolation
 *   7. Zero tracked secret files, zero secret literals, zero brute-forceable hash/solution leaks
 *   8. Zero orphan files under `assets/`
 *
 * Exits with code 1 on any violation.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  collectTestGlobsFromScript,
  countLines,
  extractModuleSpecifiers,
  extractPackageName,
  resolveLocalImport,
  tokenizeJsModuleSurface,
} from "./hygiene-lexer.ts";

export {
  extractModuleSpecifiers,
  extractPackageName,
  tokenizeJsModuleSurface,
} from "./hygiene-lexer.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO_ROOT = path.resolve(__dirname, "..");

export const DEFAULT_TS_MAX_LINES = 900;

export type HygieneViolationCode =
  | "NON_EMPTY_RUNTIME_DEPENDENCIES"
  | "UNUSED_DEV_DEPENDENCY"
  | "ORPHAN_SOURCE_FILE"
  | "UNCOVERED_TEST_FILE"
  | "MONOLITH_FILE_EXCEEDED"
  | "FORBIDDEN_RUNTIME_IMPORT"
  | "FORBIDDEN_ENGINE_IO"
  | "FORBIDDEN_LEAK_KEY"
  | "TRACKED_SECRET_FILE"
  | "SECRET_LITERAL_LEAK"
  | "ORPHAN_ASSET";

export type HygieneViolation = {
  readonly code: HygieneViolationCode;
  readonly target: string;
  readonly message: string;
};

export type HygieneAuditReport = {
  readonly repoRoot: string;
  readonly runtimeDeps: number;
  readonly checkedDevDeps: number;
  readonly scannedSourceFiles: number;
  readonly checkedTestFiles: number;
  readonly scannedAssets: number;
  readonly violations: readonly HygieneViolation[];
};

export type HygieneAuditOptions = {
  readonly tsMaxLines?: number;
};

const CLI_BIN_TO_PACKAGE: Readonly<Record<string, string>> = {
  eslint: "eslint",
  esbuild: "esbuild",
  prettier: "prettier",
  tsc: "typescript",
};

const FORBIDDEN_PACKAGES: ReadonlySet<string> = new Set([
  "react",
  "react-dom",
  "next",
  "@supabase/supabase-js",
  "@supabase/ssr",
  "server-only",
  "@vercel/analytics",
  "jsdom",
  "happy-dom",
]);

const FORBIDDEN_PACKAGE_PREFIXES: readonly string[] = [
  "next/",
  "react/",
  "@supabase/",
];

const FORBIDDEN_DOM_GLOBALS: ReadonlySet<string> = new Set([
  "window",
  "document",
  "localStorage",
  "sessionStorage",
  "HTMLElement",
  "AudioContext",
  "CanvasRenderingContext2D",
]);

const GLOBAL_ROOT_IDENTS: ReadonlySet<string> = new Set([
  "globalThis",
  "global",
]);

const FORBIDDEN_ENGINE_IO_MODULES: ReadonlySet<string> = new Set([
  "fs",
  "fs/promises",
  "http",
  "https",
  "http2",
  "net",
  "child_process",
  "dgram",
  "tls",
  "dns",
  "dns/promises",
]);

const BINARY_FILE_EXT_RE =
  /\.(?:png|jpe?g|gif|webp|avif|ico|pdf|zip|tgz|gz|woff2?|ttf|eot|mp4|webm|mcpb|wasm)$/i;

const FORBIDDEN_HASH_KEYS: ReadonlySet<string> = new Set([
  "answerHash",
  "groupHash",
  "verdictHash",
  "flawedStepHash",
]);

const FORBIDDEN_PUBLIC_LEAK_KEYS: ReadonlySet<string> = new Set([
  "solution",
  "answerHash",
  "groupHash",
  "verdictHash",
  "flawedStepHash",
  "flawedStepIndex",
  "correctTrapChoice",
  "referencePlacement",
  "identities",
  "isLie",
]);

const SECRET_LITERAL_PATTERNS: readonly {
  readonly label: string;
  readonly re: RegExp;
}[] = [
  { label: "Supabase secret key", re: /\bsb_secret_[A-Za-z0-9_-]{12,}/ },
  {
    label: "JWT secret token",
    re: /\beyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]{20,}/,
  },
  { label: "Anthropic API key", re: /\bsk-ant-api[0-9A-Za-z_-]{16,}/ },
  { label: "Google API key", re: /\bAIzaSy[0-9A-Za-z_-]{25,}/ },
  { label: "GitHub classic PAT", re: /\bghp_[0-9A-Za-z]{20,}/ },
  { label: "GitHub fine-grained PAT", re: /\bgithub_pat_[0-9A-Za-z_]{20,}/ },
  { label: "npm auth token", re: /\bnpm_[0-9A-Za-z]{20,}/ },
  {
    label: "Hardcoded SUPABASE_SECRET_KEY assignment",
    re: /\bSUPABASE_SECRET_KEY\s*=\s*["']?[^\s"']{4,}/,
  },
];

function toPosixPath(filePath: string): string {
  return filePath.split(path.sep).join("/");
}

function walkFiles(
  dir: string,
  predicate: (fullPath: string, entryName: string) => boolean,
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
      walkFiles(full, predicate, out);
    } else if (entry.isFile() && predicate(full, entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function isTestModuleRel(rel: string): boolean {
  return rel.endsWith(".test.ts") || rel.endsWith(".test.mjs");
}

function isForbiddenPackageSpecifier(spec: string): boolean {
  const pkgName = extractPackageName(spec);
  if (pkgName && FORBIDDEN_PACKAGES.has(pkgName)) return true;
  return FORBIDDEN_PACKAGE_PREFIXES.some((prefix) => spec.startsWith(prefix));
}

function inspectJsonForLeaks(
  value: unknown,
  pathPrefix: string,
  found: string[],
): void {
  if (typeof value !== "object" || value === null) return;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      inspectJsonForLeaks(value[i], `${pathPrefix}[${i}]`, found);
    }
    return;
  }
  for (const [key, nested] of Object.entries(
    value as Record<string, unknown>,
  )) {
    const fieldPath = pathPrefix ? `${pathPrefix}.${key}` : key;
    if (FORBIDDEN_PUBLIC_LEAK_KEYS.has(key)) {
      found.push(fieldPath);
    }
    inspectJsonForLeaks(nested, fieldPath, found);
  }
}

function isEnvExampleClean(content: string): boolean {
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (!/^[A-Za-z_][A-Za-z0-9_]*=$/.test(line)) {
      return false;
    }
  }
  return true;
}

export function auditRepositoryHygiene(
  repoRoot: string = DEFAULT_REPO_ROOT,
  options: HygieneAuditOptions = {},
): HygieneAuditReport {
  const violations: HygieneViolation[] = [];
  const tsMaxLines = options.tsMaxLines ?? DEFAULT_TS_MAX_LINES;

  const isCodeModule = (_full: string, name: string): boolean =>
    /\.(?:ts|mts|mjs)$/.test(name) && !name.endsWith(".d.ts");

  const srcFiles = walkFiles(path.join(repoRoot, "src"), isCodeModule);
  const scriptFiles = walkFiles(path.join(repoRoot, "scripts"), isCodeModule);
  const testDirFiles = walkFiles(path.join(repoRoot, "tests"), isCodeModule);
  const allCodeFiles = [...srcFiles, ...scriptFiles, ...testDirFiles];
  const knownFiles = new Set(allCodeFiles);

  // Read package.json
  const pkgJsonPath = path.join(repoRoot, "package.json");
  const pkgJson = fs.existsSync(pkgJsonPath)
    ? (JSON.parse(fs.readFileSync(pkgJsonPath, "utf8")) as {
        scripts?: Record<string, string>;
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      })
    : {};

  const scriptsMap = pkgJson.scripts ?? {};
  const runtimeDepNames = Object.keys(pkgJson.dependencies ?? {});
  const devDepNames = Object.keys(pkgJson.devDependencies ?? {});
  const testGlobs = collectTestGlobsFromScript(scriptsMap.test);

  // Gate 1: Zero runtime dependencies
  for (const depName of runtimeDepNames) {
    violations.push({
      code: "NON_EMPTY_RUNTIME_DEPENDENCIES",
      target: depName,
      message: `Runtime dependency "${depName}" is forbidden in package.json#dependencies (must stay empty {}).`,
    });
  }

  const adjacency = new Map<string, string[]>();
  const usedPackages = new Set<string>();
  let usesNodeBuiltins = false;
  const assetSearchChunks: string[] = [];

  for (const filePath of allCodeFiles) {
    const rel = toPosixPath(path.relative(repoRoot, filePath));
    const source = fs.readFileSync(filePath, "utf8");
    assetSearchChunks.push(source);

    const tokens = tokenizeJsModuleSurface(source);
    const specs = extractModuleSpecifiers(source);
    const neighbors: string[] = [];
    const isTest = isTestModuleRel(rel);
    const inSrc = rel.startsWith("src/");
    const inEngines = rel.startsWith("src/engines/");
    const inBridge = rel.startsWith("src/bridge/");

    for (const spec of specs) {
      const bareNodeSpec = spec.startsWith("node:")
        ? spec.slice("node:".length)
        : spec;
      const isForbiddenEngineIo = FORBIDDEN_ENGINE_IO_MODULES.has(bareNodeSpec);

      if (spec.startsWith("node:")) {
        usesNodeBuiltins = true;
        if (inEngines && !isTest && isForbiddenEngineIo) {
          violations.push({
            code: "FORBIDDEN_ENGINE_IO",
            target: rel,
            message: `${rel} imports forbidden I/O module "${spec}" inside pure src/engines/.`,
          });
        }
        continue;
      }

      if (spec.startsWith("./") || spec.startsWith("../")) {
        const resolved = resolveLocalImport(filePath, spec, knownFiles);
        if (resolved) neighbors.push(resolved);
      } else {
        if (isForbiddenEngineIo) {
          usesNodeBuiltins = true;
          if (inEngines && !isTest) {
            violations.push({
              code: "FORBIDDEN_ENGINE_IO",
              target: rel,
              message: `${rel} imports forbidden I/O module "${spec}" inside pure src/engines/.`,
            });
          }
          continue;
        }
        const pkgName = extractPackageName(spec);
        if (pkgName) usedPackages.add(pkgName);
        if (inSrc && !isTest && isForbiddenPackageSpecifier(spec)) {
          violations.push({
            code: "FORBIDDEN_RUNTIME_IMPORT",
            target: rel,
            message: `${rel} imports forbidden runtime package "${spec}".`,
          });
        }
      }
    }
    adjacency.set(filePath, neighbors);

    // Gate 5: Hard <= 900-line ceiling on non-test .ts files in src/ & scripts/
    if (
      !isTest &&
      (inSrc || rel.startsWith("scripts/")) &&
      rel.endsWith(".ts")
    ) {
      const lineCount = countLines(source);
      if (lineCount > tsMaxLines) {
        violations.push({
          code: "MONOLITH_FILE_EXCEEDED",
          target: rel,
          message: `${rel} has ${lineCount} lines (hard ceiling: ${tsMaxLines}). Split into focused modules.`,
        });
      }
    }

    // Gate 6 & Gate 7 lexical checks on non-test source modules
    if (inSrc && !isTest) {
      const flaggedDom = new Set<string>();
      let flaggedFetch = false;
      const flaggedLeakKeys = new Set<string>();
      const isZeroLeakDetector = rel === "src/practice/zero-leak.ts";

      for (let i = 0; i < tokens.length; i += 1) {
        const tok = tokens[i];
        const prev = tokens[i - 1];
        const prev2 = tokens[i - 2];
        const prev3 = tokens[i - 3];
        const next = tokens[i + 1];
        const isPropertyAccess =
          prev?.kind === "punct" && (prev.value === "." || prev.value === "?.");
        const isGlobalRootProp =
          isPropertyAccess &&
          prev2?.kind === "ident" &&
          GLOBAL_ROOT_IDENTS.has(prev2.value);
        const isGlobalRootBracket =
          prev?.kind === "punct" &&
          prev.value === "[" &&
          ((prev2?.kind === "ident" && GLOBAL_ROOT_IDENTS.has(prev2.value)) ||
            (prev2?.kind === "punct" &&
              prev2.value === "?." &&
              prev3?.kind === "ident" &&
              GLOBAL_ROOT_IDENTS.has(prev3.value)));
        const isEffectiveGlobalRef = !isPropertyAccess || isGlobalRootProp;
        const isObjectKey =
          next?.kind === "punct" &&
          next.value === ":" &&
          !isGlobalRootProp &&
          ((prev?.kind === "punct" &&
            (prev.value === "{" || prev.value === "," || prev.value === ";")) ||
            (prev?.kind === "ident" && prev.value === "readonly"));

        if (tok.kind === "ident") {
          if (
            isEffectiveGlobalRef &&
            !isObjectKey &&
            FORBIDDEN_DOM_GLOBALS.has(tok.value) &&
            !flaggedDom.has(tok.value)
          ) {
            flaggedDom.add(tok.value);
            violations.push({
              code: "FORBIDDEN_RUNTIME_IMPORT",
              target: rel,
              message: `${rel} references forbidden browser DOM global "${tok.value}".`,
            });
          }

          if (
            inEngines &&
            isEffectiveGlobalRef &&
            !isObjectKey &&
            tok.value === "fetch" &&
            !flaggedFetch
          ) {
            flaggedFetch = true;
            violations.push({
              code: "FORBIDDEN_ENGINE_IO",
              target: rel,
              message: `${rel} references forbidden network I/O global "fetch" inside pure src/engines/.`,
            });
          }

          if (
            FORBIDDEN_HASH_KEYS.has(tok.value) &&
            !flaggedLeakKeys.has(tok.value)
          ) {
            flaggedLeakKeys.add(tok.value);
            violations.push({
              code: "FORBIDDEN_LEAK_KEY",
              target: rel,
              message: `${rel} contains forbidden brute-forceable hash identifier "${tok.value}".`,
            });
          }

          if (
            inBridge &&
            FORBIDDEN_PUBLIC_LEAK_KEYS.has(tok.value) &&
            !flaggedLeakKeys.has(tok.value)
          ) {
            flaggedLeakKeys.add(tok.value);
            violations.push({
              code: "FORBIDDEN_LEAK_KEY",
              target: rel,
              message: `${rel} references forbidden secret/solution property "${tok.value}" inside src/bridge/.`,
            });
          }
        } else if (tok.kind === "string") {
          if (
            isGlobalRootBracket &&
            FORBIDDEN_DOM_GLOBALS.has(tok.value) &&
            !flaggedDom.has(tok.value)
          ) {
            flaggedDom.add(tok.value);
            violations.push({
              code: "FORBIDDEN_RUNTIME_IMPORT",
              target: rel,
              message: `${rel} references forbidden browser DOM global "${tok.value}" via global object.`,
            });
          }

          if (
            inEngines &&
            isGlobalRootBracket &&
            tok.value === "fetch" &&
            !flaggedFetch
          ) {
            flaggedFetch = true;
            violations.push({
              code: "FORBIDDEN_ENGINE_IO",
              target: rel,
              message: `${rel} references forbidden network I/O global "fetch" inside pure src/engines/.`,
            });
          }

          if (!isZeroLeakDetector) {
            if (
              FORBIDDEN_HASH_KEYS.has(tok.value) &&
              !flaggedLeakKeys.has(tok.value)
            ) {
              flaggedLeakKeys.add(tok.value);
              violations.push({
                code: "FORBIDDEN_LEAK_KEY",
                target: rel,
                message: `${rel} embeds forbidden brute-forceable hash key literal "${tok.value}".`,
              });
            }

            if (
              inBridge &&
              FORBIDDEN_PUBLIC_LEAK_KEYS.has(tok.value) &&
              !flaggedLeakKeys.has(tok.value)
            ) {
              flaggedLeakKeys.add(tok.value);
              violations.push({
                code: "FORBIDDEN_LEAK_KEY",
                target: rel,
                message: `${rel} embeds forbidden secret/solution key literal "${tok.value}" inside src/bridge/.`,
              });
            }
          }
        }
      }
    }
  }

  // tsconfig.json & package.json#scripts usage for Gate 2
  const tsconfigPath = path.join(repoRoot, "tsconfig.json");
  if (fs.existsSync(tsconfigPath)) {
    usedPackages.add("typescript");
    try {
      const tsconfig = JSON.parse(fs.readFileSync(tsconfigPath, "utf8")) as {
        compilerOptions?: { types?: string[] };
      };
      if (tsconfig.compilerOptions?.types?.includes("node")) {
        usesNodeBuiltins = true;
      }
    } catch {
      // Ignore parse errors; tsc will flag malformed tsconfig
    }
  }

  for (const cmd of Object.values(scriptsMap)) {
    if (/\bnode\b/.test(cmd)) usesNodeBuiltins = true;
    for (const [bin, pkgName] of Object.entries(CLI_BIN_TO_PACKAGE)) {
      if (new RegExp(`\\b${bin}\\b`).test(cmd)) {
        usedPackages.add(pkgName);
      }
    }
  }

  // Gate 2: Unused devDependencies
  for (const name of devDepNames) {
    if (usedPackages.has(name)) continue;
    if (name === "@types/node" && usesNodeBuiltins) continue;
    if (name.startsWith("@types/")) {
      const rawTarget = name.slice("@types/".length);
      const mappedPkg = rawTarget.includes("__")
        ? `@${rawTarget.replace("__", "/")}`
        : rawTarget;
      if (usedPackages.has(mappedPkg)) continue;
    }
    violations.push({
      code: "UNUSED_DEV_DEPENDENCY",
      target: name,
      message: `Package "${name}" in package.json#devDependencies is never imported or invoked.`,
    });
  }

  // Gate 3 & Gate 4: Test registration coverage + src/ reachability
  const entryRoots: string[] = [];
  let checkedTestFiles = 0;

  for (const filePath of allCodeFiles) {
    const rel = toPosixPath(path.relative(repoRoot, filePath));
    if (isTestModuleRel(rel)) {
      checkedTestFiles += 1;
      const covered =
        testGlobs.length > 0 && testGlobs.some((pattern) => pattern.test(rel));
      if (!covered) {
        violations.push({
          code: "UNCOVERED_TEST_FILE",
          target: rel,
          message: `Test file "${rel}" is not matched by package.json#scripts.test.`,
        });
      } else {
        entryRoots.push(filePath);
      }
      continue;
    }

    if (rel.startsWith("scripts/")) {
      entryRoots.push(filePath);
    } else if (rel === "src/index.ts" || rel === "src/cli.ts") {
      entryRoots.push(filePath);
    }
  }

  const reachable = new Set<string>();
  const stack = [...entryRoots];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (reachable.has(current)) continue;
    reachable.add(current);
    for (const dep of adjacency.get(current) ?? []) {
      if (!reachable.has(dep)) stack.push(dep);
    }
  }

  for (const filePath of srcFiles) {
    const rel = toPosixPath(path.relative(repoRoot, filePath));
    if (isTestModuleRel(rel)) continue;
    if (!reachable.has(filePath)) {
      violations.push({
        code: "ORPHAN_SOURCE_FILE",
        target: rel,
        message: `Source file "${rel}" is unreachable from src/index.ts, src/cli.ts, scripts/, or covered tests.`,
      });
    }
  }

  // Gate 7: Tracked secret files, secret literals, and public JSON leak checks
  const allRepoFiles = walkFiles(repoRoot, () => true);
  for (const full of allRepoFiles) {
    const rel = toPosixPath(path.relative(repoRoot, full));
    const base = path.basename(full);

    if (base === ".env.example") {
      const content = fs.readFileSync(full, "utf8");
      if (!isEnvExampleClean(content)) {
        violations.push({
          code: "TRACKED_SECRET_FILE",
          target: rel,
          message: `${rel} contains non-empty values (only empty KEY= lines are allowed).`,
        });
      }
      continue;
    }

    if (
      base === ".env" ||
      base.startsWith(".env.") ||
      base.endsWith(".pem") ||
      base.endsWith(".key")
    ) {
      violations.push({
        code: "TRACKED_SECRET_FILE",
        target: rel,
        message: `Secret/key file "${rel}" must never be committed or kept in the repository.`,
      });
      continue;
    }

    // Collect docs and manifests for Gate 8 asset search corpus
    if (
      rel.endsWith(".md") ||
      rel.endsWith(".json") ||
      rel.endsWith(".toml") ||
      rel.endsWith(".txt")
    ) {
      if (base !== "package-lock.json") {
        assetSearchChunks.push(fs.readFileSync(full, "utf8"));
      }
    }

    // Secret literal scan across ALL non-binary text/code/docs/test/manifest files
    const isSecretScanTarget =
      base !== "package-lock.json" &&
      rel !== "scripts/audit-hygiene.ts" &&
      !BINARY_FILE_EXT_RE.test(base);

    if (isSecretScanTarget) {
      const rawBuf = fs.readFileSync(full);
      if (!rawBuf.includes(0)) {
        const content = rawBuf.toString("utf8");
        for (const { label, re } of SECRET_LITERAL_PATTERNS) {
          if (re.test(content)) {
            violations.push({
              code: "SECRET_LITERAL_LEAK",
              target: rel,
              message: `${rel} matches forbidden secret pattern (${label}).`,
            });
          }
        }
        if (rel.startsWith("assets/")) {
          for (const hashKey of FORBIDDEN_HASH_KEYS) {
            if (content.includes(hashKey)) {
              violations.push({
                code: "FORBIDDEN_LEAK_KEY",
                target: rel,
                message: `${rel} embeds forbidden hash key "${hashKey}".`,
              });
            }
          }
        }
      }
    }

    // Public JSON recursive leak key inspection
    const isPublicJsonTarget =
      base.endsWith(".json") &&
      base !== "package.json" &&
      base !== "package-lock.json" &&
      base !== "tsconfig.json" &&
      base !== ".prettierrc.json" &&
      (rel.startsWith("assets/") ||
        rel === "tests/parity-vectors.json" ||
        !rel.includes("/") ||
        rel.includes("-plugin/") ||
        rel.startsWith("mcpb/"));

    if (isPublicJsonTarget) {
      try {
        const parsed = JSON.parse(fs.readFileSync(full, "utf8")) as unknown;
        const leaks: string[] = [];
        inspectJsonForLeaks(parsed, "", leaks);
        for (const leakPath of leaks) {
          violations.push({
            code: "FORBIDDEN_LEAK_KEY",
            target: rel,
            message: `${rel} contains forbidden secret/solution JSON key "${leakPath}".`,
          });
        }
      } catch {
        // Malformed JSON caught by manifest/unit tests
      }
    }
  }

  // Gate 8: Orphan assets under `assets/`
  const assetsDir = path.join(repoRoot, "assets");
  const assetFiles = walkFiles(assetsDir, () => true);
  if (assetFiles.length > 0) {
    const searchCorpus = assetSearchChunks.join("\n");
    for (const assetFull of assetFiles) {
      const rel = toPosixPath(path.relative(repoRoot, assetFull));
      const base = path.basename(assetFull);
      if (!searchCorpus.includes(rel) && !searchCorpus.includes(base)) {
        violations.push({
          code: "ORPHAN_ASSET",
          target: rel,
          message: `Asset "${rel}" is unreferenced across README, docs, manifests, src/, scripts/, and tests/.`,
        });
      }
    }
  }

  return {
    repoRoot,
    runtimeDeps: runtimeDepNames.length,
    checkedDevDeps: devDepNames.length,
    scannedSourceFiles: srcFiles.length + scriptFiles.length,
    checkedTestFiles,
    scannedAssets: assetFiles.length,
    violations,
  };
}

export function runCli(repoRoot: string = DEFAULT_REPO_ROOT): number {
  const startMs = performance.now();
  const report = auditRepositoryHygiene(repoRoot);
  const elapsedMs = Math.round(performance.now() - startMs);

  console.log(
    [
      "BeatAI Arena Repository Hygiene Audit",
      `  Runtime deps:         ${report.runtimeDeps}`,
      `  Dev deps checked:     ${report.checkedDevDeps}`,
      `  Source files scanned: ${report.scannedSourceFiles}`,
      `  Test files checked:   ${report.checkedTestFiles}`,
      `  Assets scanned:       ${report.scannedAssets}`,
      `  Elapsed:              ${elapsedMs}ms`,
    ].join("\n"),
  );

  if (report.violations.length === 0) {
    console.log("  Result: PASS (0 violations)");
    return 0;
  }

  console.error(`  Result: FAIL (${report.violations.length} violations)`);
  for (const violation of report.violations) {
    console.error(`  ! [${violation.code}] ${violation.message}`);
  }
  return 1;
}

const isDirectRun =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  process.exitCode = runCli();
}
