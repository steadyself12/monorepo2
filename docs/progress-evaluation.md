# SteadySelf – Readiness Evaluation

Evaluation of the SteadySelf mobile app across **frontend**, **backend**, and **integration** (mobile ↔ backend).

---

## 1. Mobile Frontend

### Strengths

- **Entry & auth**: `App.tsx` gates on fonts + auth, then renders `OnboardingFlow` with `initialStep={isAuthenticated ? 'home' : 'splash'}`. Flow is clear.
- **Auth layer**: `authService` is a solid singleton (sign up/in, OAuth hooks, password reset, resend verification, session + `onAuthStateChange`). `useAuth` exposes state and methods cleanly.
- **Error handling**: Central `AppError`, `ErrorCode`, `ERROR_MESSAGES`, and mappers for Supabase auth/DB. API client and services use it consistently.
- **API client**: Typed `api` in `client.ts` for user, program, episodes, activities, journal, preferences, safety plan, exercises. Uses RPCs and direct table access with consistent error mapping.
- **Feature hooks**: `useUser`, `useProgram`, `useActivities`, `useEpisodes`, `useJournal`, `usePreferences` wrap the API and are used in flows (e.g. `ManagingAnxietyFlow`, `SamsaraFlow`).
- **Flows**: Onboarding (splash → welcome → sign up/sign in → verification → terms → what brings you → we are here → subscription → enable mic → home), Home, Samsara, Managing Anxiety, Settings are wired with step state and navigation.
- **UI**: Primitives (Typography, Flex, Box, Screen, SamsaraOrb, icons), shared components (Button, Input, etc.), and flow-specific screens are in place.

### Gaps / Risks

- **OAuth not wired**: `OnboardingSignUpOptions` / `LoginSignInOptions` use `onGoogleSignUp={() => console.log(...)}` and `onAppleSignUp` similarly. No real OAuth yet.
- **Forgot password not wired**: `LoginWelcomeBack` gets `onForgotPassword={() => console.log('Forgot password')}`. `ForgotPassword` screen exists but is never navigated to from the login flow.
- **Home data not dynamic**: `HomeScreen` uses hardcoded `dayProgress`, `topicTitle`, `topicSubtitle`; not driven by `useProgram()` or exercise library.
- **Manage subscription / Send feedback**: In Settings, both are `console.log` placeholders.
- **useUser when unauthenticated**: `useUser` runs `fetchProfile()` on mount regardless of auth. When not logged in, `getProfile()` fails (RLS), so you get error state; not broken but could be skipped when `!isAuthenticated` to avoid noise.

---

## 2. Backend (Supabase)

### Strengths

- **Schema**: Tables and relationships match the domain: `users`, `user_preferences`, `safety_plans`, `episodes`, `exercise_library`, `activity_log`, `journal_entries`, `subscriptions`. Indexes and comments are in place.
- **RLS**: All relevant tables have RLS and policies (e.g. “own profile”, “own preferences”, “own episodes”, etc.). `exercise_library` is read-only for published rows.
- **Auth trigger**: `handle_new_user()` on `auth.users` creates `users`, `user_preferences`, `subscriptions`, and `safety_plans` for new signups. No client-side profile-creation RPC needed.
- **Business logic**: RPCs match client usage: `update_user_profile`, `update_user_context`, `update_consent`, `update_last_seen`, `start_program`, `complete_program_day`, episode create/update/end, activity start/complete, journal create/update, `get_preferences` / `update_preferences`, `update_safety_plan`. Return types align (e.g. `complete_program_day` → JSONB ≈ `ProgramProgress`).
- **Edge functions**:
  - **delete-account**: Uses user JWT, verifies with anon client, then uses service role to delete profile and auth user. Correct pattern.
  - **samsara-chat / samsara-voice**: CORS, Gemini 2.0 Flash, system instructions, and in-memory session history are implemented.

### Gaps / Risks

- **Samsara auth**: `samsara-chat` and `samsara-voice` do not validate the user JWT. They accept any request that hits the function (e.g. with anon key). So:
  - No per-user rate limiting or abuse control.
  - No tying of conversations to a user for persistence or safety.
- **Session persistence**: Samsara uses an in-memory `Map` for chat history. As noted in CLAUDE.md, production should use Redis/DB so sessions survive restarts and scale.
- **Secrets**: Edge functions expect `GEMINI_API_KEY` (and Supabase env for delete-account). Need to be set in Supabase project for deployed functions.
- **exercise_library**: Schema and RPCs exist; no seed/migration for the 33-day content. App will work but “today’s topic” etc. depend on data being present.

---

## 3. Integration (Mobile ↔ Backend)

### Strengths

- **Supabase client**: Single client in `lib/supabase.ts` with AsyncStorage, `autoRefreshToken`, `persistSession`. `AppState` used to start/stop token refresh.
- **Env-aware URL**: `constants/supabase.ts` uses `__DEV__` and `Platform.OS` for local URLs (Android emulator vs iOS simulator). Anon key is set for dev.
- **API usage**: Auth (Supabase Auth), profile, program, episodes, activities, journal, preferences, safety plan, and exercises are used via the same client (session sent automatically for RPC and table access). RPC names and parameters match the DB.
- **Delete account**: Settings calls the `delete-account` function with `session.access_token` and uses `EXPO_PUBLIC_SUPABASE_URL` for the base URL. Correct pattern when env is set.
- **Samsara fallback**: `samsaraTextService` catches errors and uses local fallback responses when the backend is unavailable.

### Gaps / Risks

- **Production config**: In `constants/supabase.ts`, production is hardcoded: `'https://your-project-id.supabase.co'` and `'your-production-anon-key-here'`. So production builds are not ready unless you change this or drive it from env (e.g. `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY`).
- **Delete account URL**: Uses `process.env.EXPO_PUBLIC_SUPABASE_URL`. If that’s not set (e.g. in dev), the delete-account request will fail or point to the wrong host. Dev could use the same URL as in `constants/supabase.ts` for consistency.
- **Samsara calls use anon key only**: `samsaraTextService` (and likely voice) send `Authorization: Bearer ${supabaseAnonKey}` instead of the user’s session token. So:
  - Edge functions cannot identify the user.
  - Any client with the anon key can call the function. For production, Samsara should accept and verify the user JWT and optionally enforce auth in the function.

---

## 4. Summary Table

| Area                               | Ready for dev / internal testing | Production blockers / to-dos                                                                                                 |
| ---------------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Auth (email)**                   | Yes                              | Wire OAuth (Google/Apple) if required.                                                                                       |
| **Forgot password**                | UI only                          | Navigate from login to `ForgotPassword` and hook to `sendPasswordResetEmail`.                                                |
| **Profile & user**                 | Yes (trigger + RPCs)             | —                                                                                                                            |
| **Program / activities / journal** | Yes (hooks + API)                | Seed or backfill `exercise_library` for 33-day content.                                                                      |
| **Samsara (text/voice)**           | Yes (with fallback)              | Use user JWT in Edge Functions; add per-user checks; move session store off in-memory.                                       |
| **Settings**                       | Mostly yes                       | Wire “Manage subscription” and “Send feedback”; fix Forgot Password from login.                                              |
| **Delete account**                 | Yes when URL is set              | Rely on `EXPO_PUBLIC_*` or same URL as rest of app.                                                                          |
| **Production deploy**              | No                               | Set production Supabase URL/anon key (or env); configure Edge Function secrets and optional session persistence for Samsara. |

---

## Verdict

The app is **ready for local and internal testing** with the current setup (local Supabase + dev anon key). For **production**, you need: production Supabase URL and anon key (or env), Samsara Edge Functions updated to use user JWT and persistent sessions, and the UX gaps above (OAuth, Forgot Password from login, Home data from program, and Settings actions) addressed depending on product scope.
