// PostToolUse (Write|Edit): run Prettier on the one file Claude just changed.
// Never blocks: a formatting failure is reported to the user, not to the model.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const FORMATTED = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".json",
  ".css",
  ".md",
  ".html",
]);

let input = {};
try {
  input = JSON.parse(readFileSync(0, "utf8") || "{}");
} catch {
  process.exit(0);
}

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const file = input.tool_input?.file_path || input.tool_response?.filePath;
if (!file || !FORMATTED.has(path.extname(file).toLowerCase())) process.exit(0);

const abs = path.resolve(root, file);
const rel = path.relative(root, abs);
// Only files inside this repo; node_modules/dist are covered by .prettierignore.
if (rel.startsWith("..") || path.isAbsolute(rel) || !existsSync(abs))
  process.exit(0);

const prettier = path.join(
  root,
  "node_modules",
  "prettier",
  "bin",
  "prettier.cjs"
);
if (!existsSync(prettier)) process.exit(0);

// Format only files that were already Prettier-clean at HEAD (or are new), so one edit
// never reformats untouched parts of a file the repo keeps unformatted.
const head = spawnSync(
  "git",
  ["show", `HEAD:${rel.split(path.sep).join("/")}`],
  {
    cwd: root,
    encoding: "utf8",
  }
);
if (head.status === 0) {
  const clean = spawnSync(
    process.execPath,
    [prettier, "--check", "--stdin-filepath", abs],
    { cwd: root, input: head.stdout, encoding: "utf8" }
  );
  if (clean.status !== 0) process.exit(0);
}

const r = spawnSync(
  process.execPath,
  [prettier, "--write", "--ignore-unknown", "--log-level", "warn", abs],
  {
    cwd: root,
    encoding: "utf8",
  }
);
if (r.status !== 0) {
  const msg = (r.stderr || r.stdout || "")
    .trim()
    .split("\n")
    .slice(0, 5)
    .join("\n");
  console.log(
    JSON.stringify({
      systemMessage: `prettier could not format ${rel}:\n${msg}`,
    })
  );
}
process.exit(0);
