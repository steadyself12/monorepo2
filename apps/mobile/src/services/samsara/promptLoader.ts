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

// Metro asset module ids for the prompts (see samsara-modules.d.ts for the
// `*.md` module declaration).
//
// "default" is the live session script. "test" is the breathing-first variant
// reached from the home screen's TEST button — kept as a SEPARATE file so it can
// be trialled without editing the live script.
const PROMPT_MODULES = {
  default: require("./prompt.md"),
  test: require("./promptTest.md"),
} as const;

export type SamsaraPromptVariant = keyof typeof PROMPT_MODULES;

const cached: Partial<Record<SamsaraPromptVariant, string>> = {};

/**
 * Read `prompt.md` and return its raw template text (placeholders unfilled).
 * Returns null if the asset can't be read, so the caller can fall back rather
 * than start a session with no instructions at all.
 */
export async function loadSamsaraPrompt(
  variant: SamsaraPromptVariant = "default",
): Promise<string | null> {
  const hit = cached[variant];
  if (hit) return hit;
  const name = variant === "test" ? "promptTest.md" : "prompt.md";
  try {
    const asset = Asset.fromModule(PROMPT_MODULES[variant]);
    await asset.downloadAsync();
    const uri = asset.localUri ?? asset.uri;
    if (!uri) throw new Error(`no localUri for ${name}`);
    const text = await FileSystem.readAsStringAsync(uri);
    if (!text || !text.trim()) throw new Error(`${name} is empty`);
    cached[variant] = text;
    if (__DEV__) console.log(`[Samsara] ${name} loaded (${text.length} chars)`);
    return text;
  } catch (e) {
    // Loud on purpose: falling back means the session runs on the compact
    // safety-net prompt instead of the authored one.
    console.warn(`[Samsara] ${name} failed to load - using fallback prompt`, e);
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
    .replace(/\{\{alone_clause\}\}/g, aloneClause)
    // Bare first name, for scripts that compose their own greeting rather than
    // using {{greeting_line}}. Empty when the name is unknown — prompts that use
    // it must read naturally without it.
    .replace(/\{\{first_name\}\}/g, firstName ?? "");
}
