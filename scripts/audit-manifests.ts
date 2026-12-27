/**
 * Cross-platform manifest & collision guard auditor for BeatAI Arena.
 * Validates all 12+ platform manifests, schema rules, and zero-trust invariants.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MCP_TOOLS } from "../src/mcp/manifest-catalog.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO_ROOT = path.resolve(__dirname, "..");

export type ManifestViolation = {
  readonly target: string;
  readonly message: string;
};

function readJson(
  repoRoot: string,
  relPath: string,
  violations: ManifestViolation[],
): Record<string, unknown> | null {
  const full = path.join(repoRoot, relPath);
  if (!fs.existsSync(full)) {
    violations.push({ target: relPath, message: `Missing file: ${relPath}` });
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(full, "utf8"));
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      violations.push({
        target: relPath,
        message: `${relPath} must be a JSON object.`,
      });
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch (err) {
    violations.push({
      target: relPath,
      message: `Malformed JSON in ${relPath}: ${err instanceof Error ? err.message : String(err)}`,
    });
    return null;
  }
}

function checkExists(
  repoRoot: string,
  relPath: string,
  violations: ManifestViolation[],
): string | null {
  const full = path.join(repoRoot, relPath);
  if (!fs.existsSync(full)) {
    violations.push({ target: relPath, message: `Missing file: ${relPath}` });
    return null;
  }
  return fs.readFileSync(full, "utf8");
}

const VALID_MCP_TOOL_NAMES = new Set(MCP_TOOLS.map((t) => t.name));

function checkAntigravityRelativePath(
  agDir: string,
  field: string,
  relValue: unknown,
  violations: ManifestViolation[],
): void {
  if (typeof relValue !== "string" || relValue.trim().length === 0) {
    violations.push({
      target: ".antigravity-plugin/plugin.json",
      message: `Antigravity plugin.json "${field}" must be a non-empty relative path string.`,
    });
    return;
  }
  const resolved = path.resolve(agDir, relValue);
  if (!fs.existsSync(resolved)) {
    violations.push({
      target: ".antigravity-plugin/plugin.json",
      message: `Antigravity plugin.json "${field}" target does not exist: ${relValue}`,
    });
  }
}

function checkToolReferences(
  repoRoot: string,
  relPath: string,
  violations: ManifestViolation[],
): void {
  const full = path.join(repoRoot, relPath);
  if (!fs.existsSync(full)) return;
  const content = fs.readFileSync(full, "utf8");
  const matches = content.match(/\bbeatai_[a-z0-9_]+\b/g) ?? [];
  const seen = new Set<string>();
  for (const name of matches) {
    if (seen.has(name)) continue;
    seen.add(name);
    if (!VALID_MCP_TOOL_NAMES.has(name)) {
      violations.push({
        target: relPath,
        message: `Unknown MCP tool reference "${name}" in ${relPath}.`,
      });
    }
  }
}

export function auditManifests(
  repoRoot: string = DEFAULT_REPO_ROOT,
): ManifestViolation[] {
  const violations: ManifestViolation[] = [];

  const pkg = readJson(repoRoot, "package.json", violations);
  const pkgVersion = typeof pkg?.version === "string" ? pkg.version : "";
  if (!pkgVersion) {
    violations.push({
      target: "package.json",
      message: "package.json must define a string version.",
    });
  }

  // 1. Critical collision guard: NO root hooks/hooks.json
  if (fs.existsSync(path.join(repoRoot, "hooks", "hooks.json"))) {
    violations.push({
      target: "hooks/hooks.json",
      message:
        "Root hooks/hooks.json is forbidden; isolate hooks inside plugins/beatai-idle-mod/.",
    });
  }

  // 2. server.json
  const serverJson = readJson(repoRoot, "server.json", violations);
  if (serverJson) {
    if (
      serverJson.$schema !==
      "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json"
    ) {
      violations.push({
        target: "server.json",
        message:
          "server.json $schema must match 2025-12-11 server.schema.json.",
      });
    }
    if (serverJson.name !== "io.github.manuelec/beatai-arena") {
      violations.push({
        target: "server.json",
        message: 'server.json name must be "io.github.manuelec/beatai-arena".',
      });
    }
    if (
      typeof serverJson.description !== "string" ||
      serverJson.description.length === 0 ||
      serverJson.description.length > 100
    ) {
      violations.push({
        target: "server.json",
        message: "server.json description must be 1..100 characters.",
      });
    }
    if (serverJson.version !== pkgVersion) {
      violations.push({
        target: "server.json",
        message: `server.json version (${String(serverJson.version)}) must match package.json (${pkgVersion}).`,
      });
    }
    const remotes = Array.isArray(serverJson.remotes)
      ? (serverJson.remotes as Record<string, unknown>[])
      : [];
    const hasHttp = remotes.some(
      (r) =>
        r.type === "streamable-http" && r.url === "https://beat-ai.xyz/api/mcp",
    );
    if (!hasHttp) {
      violations.push({
        target: "server.json",
        message:
          'server.json remotes must include streamable-http "https://beat-ai.xyz/api/mcp".',
      });
    }
  }

  // 3. .mcp.json
  const mcpJson = readJson(repoRoot, ".mcp.json", violations);
  if (mcpJson) {
    const servers = mcpJson.mcpServers as Record<string, unknown> | undefined;
    const entry = servers?.["beatai-arena"] as
      Record<string, unknown> | undefined;
    if (entry?.url !== "https://beat-ai.xyz/api/mcp") {
      violations.push({
        target: ".mcp.json",
        message:
          '.mcp.json mcpServers["beatai-arena"].url must be "https://beat-ai.xyz/api/mcp".',
      });
    }
  }

  // 4. Claude Code plugin + marketplace + commands + isolated idle mod
  const claudePlugin = readJson(
    repoRoot,
    ".claude-plugin/plugin.json",
    violations,
  );
  if (claudePlugin && claudePlugin.version !== pkgVersion) {
    violations.push({
      target: ".claude-plugin/plugin.json",
      message: "Version must match package.json.",
    });
  }
  const claudeMarket = readJson(
    repoRoot,
    ".claude-plugin/marketplace.json",
    violations,
  );
  if (claudeMarket) {
    const plugins = Array.isArray(claudeMarket.plugins)
      ? (claudeMarket.plugins as Record<string, unknown>[])
      : [];
    if (
      !plugins.some((p) => p.name === "beatai-arena") ||
      !plugins.some((p) => p.name === "beatai-idle-mod")
    ) {
      violations.push({
        target: ".claude-plugin/marketplace.json",
        message:
          "marketplace.json must list both beatai-arena and beatai-idle-mod.",
      });
    }
  }
  for (const cmd of ["daily", "sprint", "spar", "score"]) {
    checkExists(repoRoot, `commands/${cmd}.md`, violations);
    checkExists(repoRoot, `commands/${cmd}.toml`, violations);
  }
  readJson(
    repoRoot,
    "plugins/beatai-idle-mod/.claude-plugin/plugin.json",
    violations,
  );
  readJson(repoRoot, "plugins/beatai-idle-mod/hooks/hooks.json", violations);

  // 5. Codex plugin + marketplace
  const codexPlugin = readJson(
    repoRoot,
    ".codex-plugin/plugin.json",
    violations,
  );
  if (codexPlugin) {
    const hooks = codexPlugin.hooks;
    if (
      typeof hooks !== "object" ||
      hooks === null ||
      Array.isArray(hooks) ||
      Object.keys(hooks).length !== 0
    ) {
      violations.push({
        target: ".codex-plugin/plugin.json",
        message: '.codex-plugin/plugin.json MUST explicitly set "hooks": {}.',
      });
    }
    if (codexPlugin.version !== pkgVersion) {
      violations.push({
        target: ".codex-plugin/plugin.json",
        message: "Version must match package.json.",
      });
    }
  }
  readJson(repoRoot, ".agents/plugins/marketplace.json", violations);

  // 6. Antigravity plugin + mcp_config + rules
  const agPlugin = readJson(
    repoRoot,
    ".antigravity-plugin/plugin.json",
    violations,
  );
  if (agPlugin) {
    if (
      typeof agPlugin.description !== "string" ||
      agPlugin.description.length === 0 ||
      agPlugin.description.length > 160
    ) {
      violations.push({
        target: ".antigravity-plugin/plugin.json",
        message: "Antigravity description must be 1..160 characters.",
      });
    }
    const prompts = Array.isArray(agPlugin.suggestedPrompts)
      ? agPlugin.suggestedPrompts
      : [];
    if (prompts.length < 1 || prompts.length > 3) {
      violations.push({
        target: ".antigravity-plugin/plugin.json",
        message: "Antigravity suggestedPrompts must contain 1..3 items.",
      });
    }
    const agDir = path.join(repoRoot, ".antigravity-plugin");
    checkAntigravityRelativePath(agDir, "icon", agPlugin.icon, violations);
    checkAntigravityRelativePath(
      agDir,
      "mcpConfig",
      agPlugin.mcpConfig,
      violations,
    );
    if (Array.isArray(agPlugin.rules)) {
      for (const rulePath of agPlugin.rules) {
        checkAntigravityRelativePath(agDir, "rules[]", rulePath, violations);
      }
    }
    if (Array.isArray(agPlugin.skills)) {
      for (const skillPath of agPlugin.skills) {
        checkAntigravityRelativePath(agDir, "skills[]", skillPath, violations);
      }
    }
  }
  const agMcp = readJson(
    repoRoot,
    ".antigravity-plugin/mcp_config.json",
    violations,
  );
  if (agMcp) {
    const servers = agMcp.mcpServers as Record<string, unknown> | undefined;
    const entry = servers?.["beatai-arena"] as
      Record<string, unknown> | undefined;
    if (entry?.serverUrl !== "https://beat-ai.xyz/api/mcp") {
      violations.push({
        target: ".antigravity-plugin/mcp_config.json",
        message:
          'Antigravity mcp_config.json MUST use "serverUrl": "https://beat-ai.xyz/api/mcp".',
      });
    }
  }
  checkExists(
    repoRoot,
    ".antigravity-plugin/rules/beatai-anti-spoiler.md",
    violations,
  );

  // 7. Gemini CLI extension + GEMINI.md
  const geminiExt = readJson(repoRoot, "gemini-extension.json", violations);
  if (geminiExt) {
    const servers = geminiExt.mcpServers as Record<string, unknown> | undefined;
    const entry = servers?.["beatai-arena"] as
      Record<string, unknown> | undefined;
    if (entry?.httpUrl !== "https://beat-ai.xyz/api/mcp") {
      violations.push({
        target: "gemini-extension.json",
        message:
          'gemini-extension.json MUST use "httpUrl": "https://beat-ai.xyz/api/mcp".',
      });
    }
    if (entry && "url" in entry) {
      violations.push({
        target: "gemini-extension.json",
        message: 'gemini-extension.json MUST NOT use "url" (use "httpUrl").',
      });
    }
  }
  checkExists(repoRoot, "GEMINI.md", violations);

  // 8. Cursor plugin
  readJson(repoRoot, ".cursor-plugin/plugin.json", violations);

  // 9. agentskills.io SKILL.md
  const skillMd = checkExists(
    repoRoot,
    "skills/beatai-arena/SKILL.md",
    violations,
  );
  if (
    skillMd !== null &&
    !/^---\r?\n[\s\S]*?\bname:\s*beatai-arena\b/m.test(skillMd)
  ) {
    violations.push({
      target: "skills/beatai-arena/SKILL.md",
      message: "SKILL.md frontmatter must declare `name: beatai-arena`.",
    });
  }

  // 10. mcpb/manifest.json + assets/logo.svg
  const mcpb = readJson(repoRoot, "mcpb/manifest.json", violations);
  if (mcpb) {
    if (mcpb.manifest_version !== "0.3") {
      violations.push({
        target: "mcpb/manifest.json",
        message: 'mcpb/manifest.json manifest_version must be "0.3".',
      });
    }
    if (mcpb.version !== pkgVersion) {
      violations.push({
        target: "mcpb/manifest.json",
        message: "mcpb/manifest.json version must match package.json.",
      });
    }
  }
  checkExists(repoRoot, "assets/logo.svg", violations);

  // 11. Validate all beatai_* tool references in commands, GEMINI.md, SKILL.md, and Antigravity rules
  const commandsDir = path.join(repoRoot, "commands");
  if (fs.existsSync(commandsDir)) {
    for (const entry of fs.readdirSync(commandsDir)) {
      if (entry.endsWith(".md") || entry.endsWith(".toml")) {
        checkToolReferences(repoRoot, `commands/${entry}`, violations);
      }
    }
  }
  const agRulesDir = path.join(repoRoot, ".antigravity-plugin", "rules");
  if (fs.existsSync(agRulesDir)) {
    for (const entry of fs.readdirSync(agRulesDir)) {
      if (entry.endsWith(".md")) {
        checkToolReferences(
          repoRoot,
          `.antigravity-plugin/rules/${entry}`,
          violations,
        );
      }
    }
  }
  checkToolReferences(repoRoot, "GEMINI.md", violations);
  checkToolReferences(repoRoot, "skills/beatai-arena/SKILL.md", violations);

  return violations;
}

export function runManifestAudit(repoRoot: string = DEFAULT_REPO_ROOT): number {
  const violations = auditManifests(repoRoot);
  if (violations.length === 0) {
    console.log("BeatAI Arena Manifests Audit: PASS (0 violations)");
    return 0;
  }
  console.error(
    `BeatAI Arena Manifests Audit: FAIL (${violations.length} violations)`,
  );
  for (const v of violations) {
    console.error(`  ! [${v.target}] ${v.message}`);
  }
  return 1;
}

const isDirectRun =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  process.exitCode = runManifestAudit();
}
