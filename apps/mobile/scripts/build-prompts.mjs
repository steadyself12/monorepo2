/**
 * Generates the Samsara prompt TypeScript modules from their authored markdown.
 *
 * prompt.md / promptTest.md stay the source of truth — they are what you edit.
 * This script mirrors each one into a sibling .ts module exporting the same text
 * verbatim, and those .ts modules are what the app imports.
 *
 * Why not import the .md directly? It used to: `require("./prompt.md")` resolved
 * through Metro's asset pipeline, which only works when "md" is in
 * `resolver.assetExts`. This repo has two metro configs (root and apps/mobile)
 * and whichever directory the bundler starts from decides which one loads, so
 * the rule silently went missing and every session fell back to the compact
 * safety-net prompt instead of the authored script. A plain string import cannot
 * fail that way.
 *
 * Run via `pnpm prompts:build`; it also runs automatically before start/ios/
 * android. The generated .ts files are committed so a build never depends on
 * having run this first.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "../src/services/samsara");

const PROMPTS = [
  {
    name: "prompt",
    blurb:
      "Samsara's realtime session instructions — the LIVE session script.",
  },
  {
    name: "promptTest",
    blurb:
      "The breathing-first session script. Kept SEPARATE from prompt.md so a\n * variant can be trialled without editing the other one.",
  },
];

let changed = 0;

for (const { name, blurb } of PROMPTS) {
  const mdPath = join(DIR, `${name}.md`);
  const tsPath = join(DIR, `${name}.ts`);

  const text = readFileSync(mdPath, "utf8");

  // A template literal only needs these three escaped. Everything else,
  // including newlines and markdown syntax, survives verbatim.
  const escaped = text
    .replace(/\\/g, "\\\\")
    .replace(/`/g, "\\`")
    .replace(/\$\{/g, "\\${");

  const out = `/**
 * GENERATED FILE — DO NOT EDIT.
 * Source: ${name}.md · regenerate with \`pnpm prompts:build\`.
 *
 * ${blurb}
 *
 * Placeholders ({{greeting_line}}, {{alone_clause}}, {{first_name}}) are filled
 * in at runtime by fillSamsaraPrompt() in promptLoader.ts.
 */
export default \`${escaped}\`;
`;

  const prev = (() => {
    try {
      return readFileSync(tsPath, "utf8");
    } catch {
      return null;
    }
  })();

  if (prev === out) {
    console.log(`[prompts] ${name}.ts up to date`);
    continue;
  }

  writeFileSync(tsPath, out, "utf8");
  changed += 1;
  console.log(`[prompts] ${name}.md -> ${name}.ts (${text.length} chars)`);
}

if (changed > 0) {
  console.log(`[prompts] regenerated ${changed} file(s) — commit them`);
}
