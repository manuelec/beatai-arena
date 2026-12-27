import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { runPlayTui } from "./tui/index.ts";

export { runPlayTui } from "./tui/index.ts";

function isMainEntrypoint(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    const resolved = fs.realpathSync(path.resolve(entry));
    return import.meta.url === pathToFileURL(resolved).href;
  } catch {
    return false;
  }
}

if (isMainEntrypoint()) {
  runPlayTui(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code;
    })
    .catch((err) => {
      process.stderr.write(
        `${err instanceof Error ? err.message : String(err)}\n`,
      );
      process.exitCode = 1;
    });
}
