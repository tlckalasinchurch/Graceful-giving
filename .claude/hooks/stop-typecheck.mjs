// Stop: when TypeScript files have uncommitted changes, run `tsc --noEmit` (the same check as
// `pnpm check`) and send any errors back to Claude so it fixes them before finishing.
// The full test suite (~5 min) is not run here; run `pnpm run ci` before reporting work done.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

let input = {};
try {
  input = JSON.parse(readFileSync(0, "utf8") || "{}");
} catch {}

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const git = args =>
  spawnSync("git", args, { cwd: root, encoding: "utf8" }).stdout || "";

const changed = git(["status", "--porcelain", "--untracked-files=all"])
  .split("\n")
  .filter(l => /\.(ts|tsx|mts|cts)"?$/.test(l.trim()));
if (changed.length === 0) process.exit(0);

// Skip the 15-second run when nothing changed since the last passing check.
// `git diff HEAD` leaves out untracked files, so their contents are hashed too.
const hash = createHash("sha1")
  .update(changed.join("\n"))
  .update(git(["diff", "HEAD", "--", "*.ts", "*.tsx", "*.mts", "*.cts"]));
for (const f of git(["ls-files", "--others", "--exclude-standard", "-z"])
  .split("\0")
  .filter(f => /\.(ts|tsx|mts|cts)$/.test(f))) {
  try {
    hash.update(f).update(readFileSync(path.join(root, f)));
  } catch {}
}
const fingerprint = hash.digest("hex");
const cacheFile = path.join(
  os.tmpdir(),
  `claude-typecheck-${createHash("sha1").update(root).digest("hex").slice(0, 12)}.txt`
);
if (existsSync(cacheFile) && readFileSync(cacheFile, "utf8") === fingerprint)
  process.exit(0);

const tsc = path.join(root, "node_modules", "typescript", "bin", "tsc");
if (!existsSync(tsc)) {
  console.log(
    JSON.stringify({
      systemMessage:
        "typecheck skipped: node_modules/typescript is missing (run pnpm install)",
    })
  );
  process.exit(0);
}

const r = spawnSync(process.execPath, [tsc, "--noEmit"], {
  cwd: root,
  encoding: "utf8",
});
if (r.status === 0) {
  writeFileSync(cacheFile, fingerprint);
  process.exit(0);
}

const errors = (r.stdout + r.stderr).trim().split("\n");
const shown =
  errors.slice(0, 40).join("\n") +
  (errors.length > 40 ? `\n… ${errors.length - 40} more lines` : "");
if (input.stop_hook_active) {
  // Already blocked once this turn: tell the user instead of looping.
  console.log(
    JSON.stringify({ systemMessage: `pnpm check still fails:\n${shown}` })
  );
} else {
  console.log(
    JSON.stringify({
      decision: "block",
      reason: `pnpm check (tsc --noEmit) fails. Fix these before finishing:\n${shown}`,
    })
  );
}
process.exit(0);
