/**
 * Supplies Samsara's realtime session instructions and fills in their
 * user-specific placeholders.
 *
 * prompt.md / promptTest.md remain the source of truth — they are what you edit.
 * `pnpm prompts:build` (which start/ios/android run for you) mirrors each into a
 * generated prompt.ts / promptTest.ts exporting the same text as a string, and
 * those are what we import here, so they are ordinary bundled JS.
 *
 * They used to be read from the `.md` directly, as Metro ASSETS loaded at runtime
 * with expo-asset + expo-file-system. That coupled the session to bundler
 * config: `require("./prompt.md")` only resolves when "md" is in
 * `resolver.assetExts`, and this repo has two metro configs (root and
 * apps/mobile) — whichever directory the bundler starts from decides which one
 * loads, so the rule silently went missing and every session fell back to the
 * compact safety-net prompt. A string import cannot fail that way, and it also
 * drops an async filesystem read from session startup.
 */
import PROMPT_DEFAULT from "./prompt";
import PROMPT_TEST from "./promptTest";

// "default" is the live session script. "test" is the breathing-first variant
// reached from the home screen's TEST button — kept as a SEPARATE file so it can
// be trialled without editing the live script.
const PROMPTS = {
  default: PROMPT_DEFAULT,
  test: PROMPT_TEST,
} as const;

export type SamsaraPromptVariant = keyof typeof PROMPTS;

/**
 * Return a variant's raw template text (placeholders unfilled). Returns null if
 * the text is somehow empty, so the caller keeps its existing fallback rather
 * than starting a session with no instructions at all.
 *
 * Still async: callers await it, and keeping the signature means the loading
 * strategy can change again without touching them.
 */
export async function loadSamsaraPrompt(
  variant: SamsaraPromptVariant = "default",
): Promise<string | null> {
  const name = variant === "test" ? "promptTest.md" : "prompt.md";
  const text = PROMPTS[variant];
  if (!text || !text.trim()) {
    // Loud on purpose: falling back means the session runs on the compact
    // safety-net prompt instead of the authored one.
    console.warn(`[Samsara] ${name} is empty - using fallback prompt`);
    return null;
  }
  if (__DEV__) console.log(`[Samsara] ${name} loaded (${text.length} chars)`);
  return text;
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
