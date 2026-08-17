/**
 * One command, context to finished mp4.
 *
 *   npm run story -- --slug jhunjhunwala --context ./context.md
 *   npm run story -- --slug repo-rate --context "Explain ..." --orientation vertical --render
 *
 * Steps: draft (skipped when story.json exists) then generate then optional render.
 * Without --render it stops after the assets, so the narration and facts can be
 * reviewed before spending render time.
 */

import { spawnSync } from "child_process";
import * as fs from "fs";
import * as path from "path";
import { loadEnv } from "./env";
import { storySchema } from "../src/lib/schema";

const args = process.argv.slice(2);
const get = (name: string): string | undefined => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
};

const slug = get("slug");
if (!slug) {
  console.error(
    "Usage: npm run story -- --slug <slug> [--context <text|file>] " +
      "[--seconds 60] [--orientation landscape|vertical] [--speaker shubh] [--render]",
  );
  process.exit(1);
}

const env = loadEnv();
const storyPath = path.join(env.projectRoot, "public", slug, "story.json");

const run = (label: string, script: string, scriptArgs: string[]) => {
  console.log(`\n--- ${label} ---`);
  const result = spawnSync(
    process.execPath,
    [path.join(env.projectRoot, "node_modules", "tsx", "dist", "cli.mjs"), script, ...scriptArgs],
    { stdio: "inherit", cwd: env.projectRoot },
  );
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
};

// 1. Draft, unless a story already exists.
if (fs.existsSync(storyPath)) {
  console.log(`Using existing ${storyPath}`);
} else {
  const context = get("context");
  if (!context) {
    console.error(`No story.json at ${storyPath} and no --context given.`);
    process.exit(1);
  }
  const draftArgs = ["--slug", slug, "--context", context];
  for (const name of ["seconds", "orientation", "speaker", "art"]) {
    const value = get(name);
    if (value) draftArgs.push(`--${name}`, value);
  }
  run("draft", path.join(env.projectRoot, "cli", "draft.ts"), draftArgs);
}

// 2. Assets and durations.
const generateArgs = ["--slug", slug];
if (args.includes("--force")) generateArgs.push("--force");
if (args.includes("--logs")) generateArgs.push("--logs");
run("generate", path.join(env.projectRoot, "cli", "generate.ts"), generateArgs);

// 3. Optional render.
if (!args.includes("--render")) {
  console.log("\nAssets ready. Preview with `npm run studio`, or rerun with --render.");
  process.exit(0);
}

const story = storySchema.parse(JSON.parse(fs.readFileSync(storyPath, "utf8")));
const outFile = path.join("out", `${story.slug}.mp4`);

console.log(`\n--- render ${story.compositionId} ---`);
const render = spawnSync(
  process.platform === "win32" ? "npx.cmd" : "npx",
  ["remotion", "render", story.compositionId, outFile, "--codec", "h264"],
  { stdio: "inherit", cwd: env.projectRoot },
);
process.exit(render.status ?? 1);
