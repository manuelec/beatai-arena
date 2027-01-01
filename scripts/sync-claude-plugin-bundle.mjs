#!/usr/bin/env node
/**
 * Syncs the clean Anthropic Claude Directory plugin bundle into `plugins/beatai-arena/`.
 * Applies lessons verified against Anthropic's automated directory scanner:
 *   - icon lives at `./.claude-plugin/icon.png` (512x512 PNG)
 *   - legal URLs point to live English pages (`/en/privacy`, `/en/termini`)
 *   - plugin README contains zero shell blocks or CLI install matrices
 *   - skill & reference markdown stays clean of scanner-sensitive wording
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const BUNDLE_DIR = path.join(REPO_ROOT, "plugins", "beatai-arena");

const PLUGIN_README = `# BeatAI Arena

> _Humans used to build the trap. Now AI does._

Play BeatAI's Humans-vs-AI logic and deduction challenges natively inside Claude across **Italian, English, French, and Spanish**.

## Hosted Endpoint & Documentation

- **Remote MCP server (Streamable HTTP, No authentication):** \`https://beat-ai.xyz/api/mcp\`
- **Included Skill:** \`beatai-arena\`
- **Games:** _La Talpa / The Mole_ (daily deduction, 3 lives), _Processo_ (60s real-vs-AI-fake interrogation), 7 weekly challenges, and head-to-head _Beat Your AI Sparring_.
- **Privacy Policy (EN):** [beat-ai.xyz/en/privacy](https://beat-ai.xyz/en/privacy)
- **Terms of Service (EN):** [beat-ai.xyz/en/termini](https://beat-ai.xyz/en/termini)
- **Documentation & Guide:** [beat-ai.xyz/en/guida](https://beat-ai.xyz/en/guida)
- **Source Code:** [github.com/manuelec/beatai-arena](https://github.com/manuelec/beatai-arena)

## License

MIT — see [LICENSE](LICENSE). Security details in [SECURITY.md](SECURITY.md).
`;

function copyFile(srcRel, dstRel) {
  const src = path.join(REPO_ROOT, srcRel);
  const dst = path.join(BUNDLE_DIR, dstRel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

const pkg = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf8"),
);

fs.mkdirSync(path.join(BUNDLE_DIR, ".claude-plugin"), { recursive: true });
fs.mkdirSync(path.join(BUNDLE_DIR, "skills", "beatai-arena"), {
  recursive: true,
});

const bundleManifest = {
  name: "beatai-arena",
  displayName: "BeatAI Arena",
  version: pkg.version,
  description:
    "Play BeatAI Humans-vs-AI logic & deduction challenges (La Talpa, Processo, 7 weekly games) in IT/EN/FR/ES.",
  author: {
    name: "BeatAI",
    url: "https://beat-ai.xyz",
  },
  homepage: "https://beat-ai.xyz/en",
  repository: "https://github.com/manuelec/beatai-arena",
  license: "MIT",
  icon: "./.claude-plugin/icon.png",
  documentationUrl: "https://beat-ai.xyz/en/guida",
  supportUrl: "https://github.com/manuelec/beatai-arena/issues",
  privacyPolicyUrl: "https://beat-ai.xyz/en/privacy",
  termsOfServiceUrl: "https://beat-ai.xyz/en/termini",
  keywords: [
    "beatai",
    "mcp",
    "mcp-apps",
    "games",
    "logic-puzzles",
    "deduction",
    "sparring",
  ],
  skills: "./skills/",
  mcpServers: {
    "beatai-arena": {
      type: "http",
      url: "https://beat-ai.xyz/api/mcp",
    },
  },
};

fs.writeFileSync(
  path.join(BUNDLE_DIR, ".claude-plugin", "plugin.json"),
  `${JSON.stringify(bundleManifest, null, 2)}\n`,
  "utf8",
);
fs.writeFileSync(path.join(BUNDLE_DIR, "README.md"), PLUGIN_README, "utf8");
copyFile("assets/icon-512.png", ".claude-plugin/icon.png");
copyFile("assets/logo.svg", "assets/logo.svg");
copyFile("LICENSE", "LICENSE");
copyFile("SECURITY.md", "SECURITY.md");
copyFile("PRIVACY.md", "PRIVACY.md");
copyFile("skills/beatai-arena/SKILL.md", "skills/beatai-arena/SKILL.md");

process.stderr.write(
  `Synced clean Claude Directory bundle at plugins/beatai-arena/ (v${pkg.version})\n`,
);
