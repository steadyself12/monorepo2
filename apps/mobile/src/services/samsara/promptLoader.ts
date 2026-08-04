/**
 * Loads `prompt.md` — the single source of truth for Samsara's realtime session
 * instructions — at runtime, and fills in its user-specific placeholders.
 *
 * `prompt.md` is bundled as a Metro ASSET (metro.config.js pushes "md" onto
 * `assetExts`), so `require` returns an asset module id which expo-asset resolves
 * to a file uri; we then read it with expo-file-system. This is the same proven
 * path breathingController uses for the .wav cue clips: a plain file read that
 * touches no audio session and so cannot hang against the live AI's engine.
 *
 * The result is cached after the first successful read — the file cannot change
 * at runtime, and a session may reconnect several times.
 */
import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system/legacy";

// Metro asset module id for the prompt (see samsara-modules.d.ts for the
// `*.md` module declaration).
const PROMPT_MD = require("./prompt.md");

let cached: string | null = null;

/**
 * Read `prompt.md` and return its raw template text (placeholders unfilled).
 * Returns null if the asset can't be read, so the caller can fall back rather
 * than start a session with no instructions at all.
 */
export async function loadSamsaraPrompt(): Promise<string | null> {
  if (cached) return cached;
  try {
    const asset = Asset.fromModule(PROMPT_MD);
    await asset.downloadAsync();
    const uri = asset.localUri ?? asset.uri;
    if (!uri) throw new Error("no localUri for prompt.md");
    const text = await FileSystem.readAsStringAsync(uri);
    if (!text || !text.trim()) throw new Error("prompt.md is empty");
    cached = text;
    if (__DEV__)
      console.log(`[Samsara] prompt.md loaded (${text.length} chars)`);
    return cached;
  } catch (e) {
    // Loud on purpose: falling back means the session runs on the compact
    // safety-net prompt instead of the authored one.
    console.warn("[Samsara] prompt.md failed to load - using fallback prompt", e);
    return null;
  }
}

/**
 * Substitute the user-specific placeholders documented at the top of prompt.md:
 * `{{greeting_line}}` (soft "Hey" → ~1s pause → first name) and
 * `{{alone_clause}}` (". ..don't have to go through it alone, <name>.").
 */
export function fillSamsaraPrompt(
  template: string,
  firstName: string | null,
): string {
  const greetingLine = firstName
    ? `Hey... ${firstName}... I am here for you.`
    : `Hey... I am here for you.`;
  const aloneClause = firstName ? `alone, ${firstName}.` : `alone.`;
  return template
    .replace(/\{\{greeting_line\}\}/g, greetingLine)
    .replace(/\{\{alone_clause\}\}/g, aloneClause);
}
