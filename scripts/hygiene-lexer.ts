/**
 * Comment- and string-aware lexical helpers for `scripts/audit-hygiene.ts`.
 */
import path from "node:path";

export type JsToken = {
  readonly kind: "ident" | "string" | "punct";
  readonly value: string;
};

/**
 * Strips `//` and `/* ... *\/` comments while preserving identifiers, string
 * literals, and punctuation so comments never cause false positives.
 */
export function tokenizeJsModuleSurface(source: string): JsToken[] {
  const tokens: JsToken[] = [];
  const len = source.length;
  let i = 0;

  const templateBraceStack: number[] = [];

  const scanTemplateChunk = (): void => {
    while (i < len) {
      if (source[i] === "\\") {
        i += 2;
        continue;
      }
      if (source[i] === "$" && source[i + 1] === "{") {
        templateBraceStack.push(0);
        tokens.push({ kind: "punct", value: "${" });
        i += 2;
        return;
      }
      if (source[i] === "`") {
        i += 1;
        tokens.push({ kind: "punct", value: "`" });
        return;
      }
      i += 1;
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
      tokens.push({ kind: "string", value: val });
      continue;
    }

    if (ch === "`") {
      i += 1;
      tokens.push({ kind: "punct", value: "`" });
      scanTemplateChunk();
      continue;
    }

    if (ch === "{") {
      if (templateBraceStack.length > 0) {
        templateBraceStack[templateBraceStack.length - 1] += 1;
      }
      tokens.push({ kind: "punct", value: "{" });
      i += 1;
      continue;
    }

    if (ch === "}") {
      if (templateBraceStack.length > 0) {
        const top = templateBraceStack[templateBraceStack.length - 1];
        if (top > 0) {
          templateBraceStack[templateBraceStack.length - 1] = top - 1;
          tokens.push({ kind: "punct", value: "}" });
          i += 1;
          continue;
        }
        templateBraceStack.pop();
        tokens.push({ kind: "punct", value: "}$" });
        i += 1;
        scanTemplateChunk();
        continue;
      }
      tokens.push({ kind: "punct", value: "}" });
      i += 1;
      continue;
    }

    if (/[A-Za-z_$]/.test(ch)) {
      const start = i;
      i += 1;
      while (i < len && /[A-Za-z0-9_$]/.test(source[i])) i += 1;
      tokens.push({ kind: "ident", value: source.slice(start, i) });
      continue;
    }

    tokens.push({ kind: "punct", value: ch });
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

    if (
      (tok.value === "import" || tok.value === "require") &&
      tokens[i + 1]?.kind === "punct" &&
      tokens[i + 1]?.value === "(" &&
      tokens[i + 2]?.kind === "string"
    ) {
      specs.push(tokens[i + 2].value);
      i += 2;
      continue;
    }

    if (tok.value === "import" && tokens[i + 1]?.kind === "string") {
      specs.push(tokens[i + 1].value);
      i += 1;
      continue;
    }

    if (tok.value === "import" || tok.value === "export") {
      const prev = tokens[i - 1];
      if (prev?.kind === "punct" && prev.value === ".") continue;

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
