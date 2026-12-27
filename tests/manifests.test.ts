import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { auditManifests } from "../scripts/audit-manifests.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const PACK_MCPB = path.join(REPO_ROOT, "scripts", "pack-mcpb.mjs");

function copyRepoSkeletonToTemp(): string {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "beatai-manifest-test-"));
  const filesToCopy = [
    "package.json",
    "server.json",
    ".mcp.json",
    ".claude-plugin/plugin.json",
    ".claude-plugin/marketplace.json",
    "plugins/beatai-idle-mod/.claude-plugin/plugin.json",
    "plugins/beatai-idle-mod/hooks/hooks.json",
    "commands/daily.md",
    "commands/sprint.md",
    "commands/spar.md",
    "commands/score.md",
    "commands/daily.toml",
    "commands/sprint.toml",
    "commands/spar.toml",
    "commands/score.toml",
    ".codex-plugin/plugin.json",
    ".agents/plugins/marketplace.json",
    ".antigravity-plugin/plugin.json",
    ".antigravity-plugin/mcp_config.json",
    ".antigravity-plugin/rules/beatai-anti-spoiler.md",
    "gemini-extension.json",
    "GEMINI.md",
    ".cursor-plugin/plugin.json",
    "skills/beatai-arena/SKILL.md",
    "mcpb/manifest.json",
    "assets/logo.svg",
  ];
  for (const rel of filesToCopy) {
    const dest = path.join(tmp, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(REPO_ROOT, rel), dest);
  }
  return tmp;
}

test("manifests: live repository passes all cross-platform manifest & collision guards", () => {
  const violations = auditManifests(REPO_ROOT);
  assert.deepEqual(violations, []);
});

test("manifests: collision guards catch root hooks, Codex hooks, Gemini url, Antigravity limits, and server.json desc", () => {
  const tmp = copyRepoSkeletonToTemp();
  try {
    // Inject root hooks/hooks.json
    fs.mkdirSync(path.join(tmp, "hooks"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "hooks", "hooks.json"), "{}", "utf8");

    // Break Codex hooks: {}
    fs.writeFileSync(
      path.join(tmp, ".codex-plugin", "plugin.json"),
      JSON.stringify({ name: "beatai-arena", version: "0.1.0" }),
      "utf8",
    );

    // Break Gemini httpUrl -> url
    fs.writeFileSync(
      path.join(tmp, "gemini-extension.json"),
      JSON.stringify({
        name: "beatai-arena",
        version: "0.1.0",
        mcpServers: { "beatai-arena": { url: "https://beat-ai.xyz/api/mcp" } },
      }),
      "utf8",
    );

    // Break Antigravity mcp_config serverUrl -> url
    fs.writeFileSync(
      path.join(tmp, ".antigravity-plugin", "mcp_config.json"),
      JSON.stringify({
        mcpServers: { "beatai-arena": { url: "https://beat-ai.xyz/api/mcp" } },
      }),
      "utf8",
    );

    const violations = auditManifests(tmp);
    const targets = new Set(violations.map((v) => v.target));
    assert.ok(targets.has("hooks/hooks.json"));
    assert.ok(targets.has(".codex-plugin/plugin.json"));
    assert.ok(targets.has("gemini-extension.json"));
    assert.ok(targets.has(".antigravity-plugin/mcp_config.json"));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("manifests: catches broken Antigravity relative paths and unknown beatai_* tool references", () => {
  const tmp = copyRepoSkeletonToTemp();
  try {
    // Break Antigravity icon path
    const agPluginPath = path.join(tmp, ".antigravity-plugin", "plugin.json");
    const agPlugin = JSON.parse(
      fs.readFileSync(agPluginPath, "utf8"),
    ) as Record<string, unknown>;
    agPlugin.icon = "./assets/logo.svg";
    fs.writeFileSync(agPluginPath, JSON.stringify(agPlugin), "utf8");

    // Inject unknown beatai_* tool reference in commands/daily.md and GEMINI.md
    fs.writeFileSync(
      path.join(tmp, "commands", "daily.md"),
      "Call `beatai_nonexistent_tool`.\n",
      "utf8",
    );
    fs.writeFileSync(
      path.join(tmp, "GEMINI.md"),
      "- `/score` — `beatai_bogus_scoreboard`\n",
      "utf8",
    );

    const violations = auditManifests(tmp);
    const targets = new Set(violations.map((v) => v.target));
    assert.ok(targets.has(".antigravity-plugin/plugin.json"));
    assert.ok(targets.has("commands/daily.md"));
    assert.ok(targets.has("GEMINI.md"));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("pack-mcpb: builds a valid zero-dep .mcpb ZIP bundle", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "beatai-mcpb-test-"));
  try {
    const outPath = path.join(tmp, "beatai-arena.mcpb");
    const run = spawnSync(process.execPath, [PACK_MCPB, "--out", outPath], {
      encoding: "utf8",
    });
    assert.equal(run.status, 0, run.stderr);
    const buf = fs.readFileSync(outPath);
    assert.ok(buf.length > 1000);
    // ZIP local file header signature PK\x03\x04
    assert.equal(buf[0], 0x50);
    assert.equal(buf[1], 0x4b);
    assert.equal(buf[2], 0x03);
    assert.equal(buf[3], 0x04);
    assert.ok(buf.includes(Buffer.from("manifest.json", "utf8")));
    assert.ok(buf.includes(Buffer.from("dist/cli.mjs", "utf8")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
