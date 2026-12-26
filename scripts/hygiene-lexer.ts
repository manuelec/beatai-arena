/**
 * Comment- and string-aware lexical helpers for `scripts/audit-hygiene.ts`.
 */
import path from "node:path";

export type JsToken = {
  readonly kind: "ident" | "string" | "number" | "regex" | "punct";
  readonly value: string;
};

const REGEX_PREFIX_PUNCTS: ReadonlySet<string> = new Set([
  "(",
  "[",
  "{",
  "}",
  ",",
  ";",
  ":",
  "=",
  "!",
  "?",
  "&",
  "|",
  "^",
  "~",
  "+",
  "-",
  "*",
  "/",
  "%",
  "<",
  ">",
  "${",
]);

const REGEX_PREFIX_KEYWORDS: ReadonlySet<string> = new Set([
  "return",
  "case",
  "throw",
  "in",
  "of",
  "typeof",
  "void",
  "delete",
  "new",
  "yield",
  "await",
  "else",
  "do",
  "export",
  "default",
]);

const CTRL_PAREN_KEYWORDS: ReadonlySet<string> = new Set([
  "if",
  "while",
  "for",
  "with",
]);

function isDotPunct(tok: JsToken | undefined): boolean {
  return tok?.kind === "punct" && (tok.value === "." || tok.value === "?.");
}

function canStartRegexLiteral(
  prev: JsToken | undefined,
  prev2: JsToken | undefined,
  prevClosedCtrlParen: boolean,
): boolean {
  if (!prev) return true;
  if (prev.kind === "punct") {
    if (prev.value === ")") {
      return prevClosedCtrlParen;
    }
    return REGEX_PREFIX_PUNCTS.has(prev.value);
  }
  if (prev.kind === "ident") {
    if (isDotPunct(prev2)) {
      return false;
    }
    return REGEX_PREFIX_KEYWORDS.has(prev.value);
  }
  return false;
}

/**
 * Strips `//` and `/* ... *\/` comments while preserving identifiers, string
 * literals (including no-interpolation backtick templates), regex literals,
 * numeric literals, and punctuation so comments or regexes never blind scanning.
 */
export function tokenizeJsModuleSurface(source: string): JsToken[] {
  const tokens: JsToken[] = [];
  const len = source.length;
  let i = 0;

  const templateBraceStack: number[] = [];
  const parenStartsCtrl: boolean[] = [];
  let prevClosedCtrlParen = false;

  const pushToken = (tok: JsToken): void => {
    if (tok.kind === "punct" && tok.value === "(") {
      const prev = tokens[tokens.length - 1];
      const prev2 = tokens[tokens.length - 2];
      const prev3 = tokens[tokens.length - 3];
      const isDirectCtrl =
        !isDotPunct(prev2) &&
        prev?.kind === "ident" &&
        CTRL_PAREN_KEYWORDS.has(prev.value);
      const isForAwaitCtrl =
        !isDotPunct(prev3) &&
        prev?.kind === "ident" &&
        prev.value === "await" &&
        prev2?.kind === "ident" &&
        prev2.value === "for";
      parenStartsCtrl.push(isDirectCtrl || isForAwaitCtrl);
      prevClosedCtrlParen = false;
    } else if (tok.kind === "punct" && tok.value === ")") {
      prevClosedCtrlParen = parenStartsCtrl.pop() ?? false;
    } else {
      prevClosedCtrlParen = false;
    }
    tokens.push(tok);
  };

  const scanTemplateChunk = (isStartOfTemplate: boolean): void => {
    let val = "";
    while (i < len) {
      if (source[i] === "\\") {
        const esc = source[i + 1];
        if (esc === "\r" && source[i + 2] === "\n") {
          i += 3;
          continue;
        }
        if (esc === "\n" || esc === "\r") {
          i += 2;
          continue;
        }
        val += esc ?? "";
        i += 2;
        continue;
      }
      if (source[i] === "$" && source[i + 1] === "{") {
        if (isStartOfTemplate) {
          pushToken({ kind: "punct", value: "`" });
        }
        templateBraceStack.push(0);
        pushToken({ kind: "punct", value: "${" });
        i += 2;
        return;
      }
      if (source[i] === "`") {
        i += 1;
        if (isStartOfTemplate) {
          pushToken({ kind: "string", value: val });
        } else {
          pushToken({ kind: "punct", value: "`" });
        }
        return;
      }
      val += source[i];
      i += 1;
    }
    if (isStartOfTemplate) {
      pushToken({ kind: "punct", value: "`" });
    }
  };

  while (i < len) {
    const ch = source[i];
    const next = source[i + 1];

    if (ch <= " ") {
      i += 1;
      continue;
    }

    if (ch === "/" && next === "/") {
      i += 2;
      while (i < len && source[i] !== "\n") i += 1;
      continue;
    }

    if (ch === "/" && next === "*") {
      i += 2;
      while (i < len && !(source[i] === "*" && source[i + 1] === "/")) i += 1;
      i += 2;
      continue;
    }

    if (
      ch === "/" &&
      canStartRegexLiteral(
        tokens[tokens.length - 1],
        tokens[tokens.length - 2],
        prevClosedCtrlParen,
      )
    ) {
      const start = i;
      i += 1;
      let inCharClass = false;
      let closed = false;
      while (i < len) {
        const c = source[i];
        if (c === "\n" || c === "\r") break;
        if (c === "\\") {
          if (
            i + 1 >= len ||
            source[i + 1] === "\n" ||
            source[i + 1] === "\r"
          ) {
            break;
          }
          i += 2;
          continue;
        }
        if (c === "[" && !inCharClass) {
          inCharClass = true;
          i += 1;
          continue;
        }
        if (c === "]" && inCharClass) {
          inCharClass = false;
          i += 1;
          continue;
        }
        if (c === "/" && !inCharClass) {
          i += 1;
          while (i < len && /[a-zA-Z]/.test(source[i])) i += 1;
          pushToken({ kind: "regex", value: source.slice(start, i) });
          closed = true;
          break;
        }
        i += 1;
      }
      if (closed) continue;
      i = start + 1;
      pushToken({ kind: "punct", value: "/" });
      continue;
    }

    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      let val = "";
      while (i < len && source[i] !== quote && source[i] !== "\n") {
        if (source[i] === "\\") {
          val += source[i + 1] ?? "";
          i += 2;
        } else {
          val += source[i];
          i += 1;
        }
      }
      if (source[i] === quote) i += 1;
      pushToken({ kind: "string", value: val });
      continue;
    }

    if (ch === "`") {
      i += 1;
      scanTemplateChunk(true);
      continue;
    }

    if (ch === "{") {
      if (templateBraceStack.length > 0) {
        templateBraceStack[templateBraceStack.length - 1] += 1;
      }
      pushToken({ kind: "punct", value: "{" });
      i += 1;
      continue;
    }

    if (ch === "}") {
      if (templateBraceStack.length > 0) {
        const top = templateBraceStack[templateBraceStack.length - 1];
        if (top > 0) {
          templateBraceStack[templateBraceStack.length - 1] = top - 1;
          pushToken({ kind: "punct", value: "}" });
          i += 1;
          continue;
        }
        templateBraceStack.pop();
        pushToken({ kind: "punct", value: "}$" });
        i += 1;
        scanTemplateChunk(false);
        continue;
      }
      pushToken({ kind: "punct", value: "}" });
      i += 1;
      continue;
    }

    if (/[A-Za-z_$]/.test(ch)) {
      const start = i;
      i += 1;
      while (i < len && /[A-Za-z0-9_$]/.test(source[i])) i += 1;
      pushToken({ kind: "ident", value: source.slice(start, i) });
      continue;
    }

    if (ch >= "0" && ch <= "9") {
      const start = i;
      i += 1;
      while (i < len && /[0-9A-Za-z_.]/.test(source[i])) {
        if (
          (source[i] === "e" || source[i] === "E") &&
          (source[i + 1] === "+" || source[i + 1] === "-")
        ) {
          i += 2;
          continue;
        }
        i += 1;
      }
      pushToken({ kind: "number", value: source.slice(start, i) });
      continue;
    }

    if (
      ch === "?" &&
      next === "." &&
      !(source[i + 2] >= "0" && source[i + 2] <= "9")
    ) {
      pushToken({ kind: "punct", value: "?." });
      i += 2;
      continue;
    }

    if ((ch === "+" && next === "+") || (ch === "-" && next === "-")) {
      pushToken({ kind: "punct", value: ch + next });
      i += 2;
      continue;
    }

    pushToken({ kind: "punct", value: ch });
    i += 1;
  }

  return tokens;
}

export function extractModuleSpecifiers(source: string): string[] {
  const tokens = tokenizeJsModuleSurface(source);
  const specs: string[] = [];

  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (tok.kind !== "ident") continue;

    if (tok.value === "import" || tok.value === "require") {
      const openIdx =
        tokens[i + 1]?.kind === "punct" && tokens[i + 1]?.value === "?."
          ? i + 2
          : i + 1;
      if (
        tokens[openIdx]?.kind === "punct" &&
        tokens[openIdx]?.value === "(" &&
        tokens[openIdx + 1]?.kind === "string"
      ) {
        specs.push(tokens[openIdx + 1].value);
        i = openIdx + 1;
        continue;
      }
    }

    if (tok.value === "import" && tokens[i + 1]?.kind === "string") {
      specs.push(tokens[i + 1].value);
      i += 1;
      continue;
    }

    if (tok.value === "import" || tok.value === "export") {
      const prev = tokens[i - 1];
      if (
        prev?.kind === "punct" &&
        (prev.value === "." || prev.value === "?.")
      ) {
        continue;
      }

      let j = i + 1;
      if (tok.value === "export") {
        const nextTok = tokens[j];
        const canReExport =
          (nextTok?.kind === "punct" &&
            (nextTok.value === "*" || nextTok.value === "{")) ||
          (nextTok?.kind === "ident" &&
            nextTok.value === "type" &&
            tokens[j + 1]?.kind === "punct" &&
            (tokens[j + 1]?.value === "*" || tokens[j + 1]?.value === "{"));
        if (!canReExport) continue;
      }

      let braceDepth = 0;
      while (j < tokens.length) {
        const cur = tokens[j];
        if (cur.kind === "punct") {
          if (cur.value === "{") braceDepth += 1;
          else if (cur.value === "}" && braceDepth > 0) braceDepth -= 1;
          else if (cur.value === ";" && braceDepth === 0) break;
        } else if (
          braceDepth === 0 &&
          cur.kind === "ident" &&
          cur.value === "from" &&
          tokens[j + 1]?.kind === "string"
        ) {
          specs.push(tokens[j + 1].value);
          i = j + 1;
          break;
        } else if (
          braceDepth === 0 &&
          cur.kind === "ident" &&
          (cur.value === "const" ||
            cur.value === "let" ||
            cur.value === "var" ||
            cur.value === "function" ||
            cur.value === "class")
        ) {
          break;
        }
        j += 1;
      }
    }
  }

  return specs;
}

export function extractPackageName(specifier: string): string | null {
  if (
    !specifier ||
    specifier.startsWith(".") ||
    specifier.startsWith("/") ||
    specifier.startsWith("node:") ||
    specifier.startsWith("http://") ||
    specifier.startsWith("https://")
  ) {
    return null;
  }
  const parts = specifier.split("/");
  if (specifier.startsWith("@")) {
    return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : null;
  }
  return parts[0] || null;
}

export function resolveLocalImport(
  fromFile: string,
  specifier: string,
  knownFiles: ReadonlySet<string>,
): string | null {
  if (!specifier.startsWith("./") && !specifier.startsWith("../")) return null;
  const rawBase = path.resolve(path.dirname(fromFile), specifier);
  const strippedJs = rawBase.replace(/\.(?:js|jsx|mjs)$/, "");
  const candidates = [
    rawBase,
    `${rawBase}.ts`,
    `${rawBase}.mts`,
    `${rawBase}.mjs`,
    path.join(rawBase, "index.ts"),
    `${strippedJs}.ts`,
  ];
  for (const candidate of candidates) {
    if (knownFiles.has(candidate)) return candidate;
  }
  return null;
}

export function globToRegExp(pattern: string): RegExp {
  const placeholderDoubleSlash = "__GLOBSTAR_SLASH__";
  const placeholderDouble = "__GLOBSTAR__";
  const normalized = pattern
    .replace(/\*\*\//g, placeholderDoubleSlash)
    .replace(/\*\*/g, placeholderDouble)
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, "[^/]+")
    .replaceAll(placeholderDoubleSlash, "(?:.*/)?")
    .replaceAll(placeholderDouble, ".*");
  return new RegExp(`^${normalized}$`);
}

export function collectTestGlobsFromScript(
  testScript: string | undefined,
): RegExp[] {
  if (!testScript) return [];
  const patterns: RegExp[] = [];
  for (const token of testScript.split(/\s+/)) {
    const clean = token.replace(/^["']|["']$/g, "");
    if (!clean.includes(".test.")) continue;
    patterns.push(globToRegExp(clean));
  }
  return patterns;
}

export function countLines(content: string): number {
  if (content.length === 0) return 0;
  return content.replace(/\r?\n$/, "").split(/\r?\n/).length;
}
