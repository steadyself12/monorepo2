# Inside SteadySelf — an engineering curriculum built from this repository

This is not a changelog and not a tour of recent work. It is a course. Every module
teaches a general software-engineering idea by pointing at the exact place in **this**
repository where that idea is doing real work, and then explains what is happening
underneath the words we normally use to skip over it ("Expo handles that", "the timer
fires", "it's a race condition").

## How to use this

Read a module, then open the files it names and read the code with the module beside you.
Do the exercise at the end **without AI help** — the exercise is the assessment. If you
can't do it, re-read the "How it works" trace, because that is where the answer is.

Every module follows the same shape:

| Section | What it gives you |
| --- | --- |
| **In plain English** | The idea with no jargon |
| **The proper terms** | The words engineers use for it, so you can search and speak |
| **Why it exists** | The problem it solves, and what breaks if you delete it |
| **Where it lives** | Files, functions, config in this repo |
| **How it works** | A trace: what calls what, what state changes, what data moves |
| **Under the abstraction** | What the tool is *actually* doing |
| **Vocabulary check** | Phrases from the codebase translated into this app's specifics |
| **Mental model** | A diagram you can redraw from memory |
| **Check your understanding** | Questions that require explanation, not recall |
| **Exercise** | One small change you make by hand |

### The modules

**Foundations**
1. What "the app" actually is — four separate programs
2. Dependency management and the monorepo
3. The build system: TypeScript on your laptop → a binary on a phone
4. Startup and lifecycle
5. React's model: state, render, effect, ref

**Structure**
6. Navigation as a state machine
7. Async JavaScript from first principles
8. Services, singletons, and the observer pattern
9. Networking: HTTP, REST, RPC
10. Authentication and sessions
11. The database as the source of truth
12. Edge functions and server-side secrets

**The hard part: the live voice session**
13. Voice, part 1 — the WebSocket protocol and turn-taking
14. Voice, part 2 — audio: sessions, PCM, sample rates, streaming
15. Voice, part 3 — determinism: the breathing controller as a state machine
16. A catalogue of concurrency hazards (and the vocabulary for them)

**Surface and support**
17. Rendering and animation: three different drawing systems
18. Native modules and platform capabilities
19. Error handling, observability, analytics
20. Notifications and scheduling
21. Prompts as build artifacts; AI as an unreliable component

**Synthesis**
22. One trace through the whole system
23. Failure atlas: what could break, and where you'd look
24. Capstone

---

# Module 1 — What "the app" actually is: four separate programs

## In plain English

When you say "my app", you are actually talking about four different programs that run in
four different places and are written in different languages:

1. **A JavaScript program** — everything in `apps/mobile/src`. This is what you edit most.
   It draws screens and makes decisions.
2. **A native app binary** — a real iOS app (Swift/Objective-C, compiled) or Android app
   (Kotlin/Java, compiled) that contains a JavaScript *engine* and a pile of native
   libraries. This is the thing installed on the phone. It is built from `ios/` and
   `android/`.
3. **A backend** — a PostgreSQL database plus small server functions, living in Supabase's
   cloud, defined by `apps/cloud/supabase`.
4. **Third-party services you call over the internet** — OpenAI (voice), Google Gemini
   (text chat), Google Sign-In, Sentry, Amplitude, Expo's update server.

Your JavaScript can never touch a microphone, a speaker, or the keychain directly. It can
only *ask* the native binary to do those things. That asking is the single most important
boundary in this codebase, and most of the hard bugs in `samsaraRealtimeService.ts` live on
it.

## The proper terms

- The JavaScript program is the **application code**; it runs inside a **JavaScript runtime**
  (here: **Hermes**, see `ios/Podfile.properties.json` → `"expo.jsEngine": "hermes"`).
- The native binary is the **host app**. The layer that lets JS call native code is the
  **bridge** (old architecture) or **JSI / TurboModules / Fabric** (the **New Architecture**,
  which you have on — `newArchEnabled: true` in `apps/mobile/app.config.js`, and
  `RCTNewArchEnabled: true` in `ios/steadyself/Info.plist`).
- The backend is a **Backend-as-a-Service** (Supabase) with **serverless functions**
  (Supabase calls them **Edge Functions**; they run on **Deno**).
- Third-party services are **external APIs**. An **API** ("application programming
  interface") is just a documented set of requests a program will answer.

## Why it exists

Splitting like this exists because of hard constraints, not taste:

- **Phones require native binaries.** Apple and Google will only run signed, compiled apps.
  You cannot ship a folder of `.ts` files.
- **Secrets can't live on phones.** Anything shipped inside the app can be extracted by
  anyone who owns the phone. So your OpenAI key lives on the server
  (`apps/cloud/supabase/functions/samsara-realtime-token/index.ts` reads
  `Deno.env.get("OPENAI_API_KEY")`), and the phone gets a short-lived token instead.
- **Data must outlive the phone.** A user reinstalling the app must keep their 33-day
  progress, so state lives in Postgres, not on the device.

**Delete a layer and here's what happens.** Remove the backend and the app can't
authenticate, can't remember anything across devices, and can't safely reach OpenAI —
you'd have to embed your API key in the binary, where the first curious person with the
IPA file finds it and spends your money. Remove the native layer and you have a website:
no microphone, no keychain, no background audio, no App Store.

## Where it lives

| Layer | In this repo |
| --- | --- |
| JS application | `apps/mobile/src/**`, `apps/mobile/App.tsx`, `apps/mobile/lib/**` |
| Native iOS host | `ios/steadyself/AppDelegate.swift`, `ios/Podfile`, `ios/steadyself.xcworkspace` |
| Native Android host | `android/app/build.gradle`, `android/settings.gradle` |
| Native config, declared from JS | `apps/mobile/app.config.js` (`plugins`, `infoPlist`, `permissions`) |
| Backend schema + logic | `apps/cloud/supabase/migrations/*.sql` |
| Backend HTTP endpoints | `apps/cloud/supabase/functions/*/index.ts` |
| Build/release config | `apps/mobile/eas.json`, `apps/mobile/app.config.js` |

## How it works

Take one concrete action: the user holds the speak button in a Samsara voice session.

```
finger on glass
  → iOS UIKit touch event
  → React Native's native view forwards it across the JSI boundary
  → your JS: MicrophoneButton onPressIn
      (apps/mobile/src/screens/samsara/VoiceStatus.tsx)
  → SamsaraVoiceInput.handlePressIn  (React state: isHolding = true)
  → useSamsaraRealtime.beginUserTurn
  → samsaraRealtimeService.beginUserTurn()   (service state: isUserSpeaking = true)
  → JS asks native audio module for microphone bytes
  → those bytes are base64 text in JS
  → this.ws.send(JSON.stringify({type:"input_audio_buffer.append", audio}))
  → operating system TCP socket → TLS → OpenAI
```

Notice how many times the data changes *form*: an electrical signal → PCM samples in native
memory → base64 characters in JS → a JSON string → TCP packets. Every one of those
conversions is a place a bug can live, and Module 14 is about exactly those conversions.

## Under the abstraction

"Expo handles this" usually means one of three very different things, and it's worth
learning to tell them apart:

1. **Expo as a library** — e.g. `expo-haptics`. This is a JS wrapper plus a native module
   compiled into your binary. `Haptics.impactAsync()` in
   `apps/mobile/src/screens/samsara/SamsaraVoiceInput.tsx` calls a Swift function that calls
   Apple's `UIImpactFeedbackGenerator`.
2. **Expo as a build tool** — `expo run:ios` reads `app.config.js`, generates/updates the
   native projects, then shells out to `xcodebuild`.
3. **Expo as a service (EAS)** — `eas build` does step 2 on Expo's machines, and
   `expo-updates` downloads new JS bundles over the air from
   `https://u.expo.dev/a2b2db78-...` (see `updates.url` in `app.config.js`).

Only #1 is present at runtime. #2 and #3 are your laptop and their servers.

## Vocabulary check

- **"the bundle"** — one big JavaScript file produced by Metro from all your `.ts`/`.tsx`
  files. In development it is served over HTTP from your laptop
  (`AppDelegate.swift` → `RCTBundleURLProvider... jsBundleURL(forBundleRoot:)`). In release
  it is a file inside the app called `main.jsbundle` (same file, `#else` branch).
- **"native module"** — a piece of compiled Swift/Kotlin exposed to JS under a name. In this
  repo: `ExpoPlayAudioStream`, `RNGestureHandlerModule`, `expo-secure-store`.
- **"the JS thread"** — the single thread your React code runs on. If you block it, the UI
  freezes and timers fire late. This is why `pcmAudio.ts` cares about how many string copies
  it makes.

## Mental model

```
        YOUR LAPTOP                  THE PHONE                        THE CLOUD
 ┌────────────────────┐   ┌──────────────────────────┐   ┌───────────────────────────┐
 │ TypeScript source  │   │  Native app binary       │   │ Supabase                  │
 │ app.config.js      │──►│  ┌────────────────────┐  │   │  ├ Postgres + RLS         │
 │ Metro bundler      │   │  │ Hermes (JS engine) │  │◄─►│  ├ Auth (JWT)             │
 │ Xcode / Gradle     │   │  │  your src/**       │  │   │  └ Edge Functions (Deno)  │
 └────────────────────┘   │  └─────────┬──────────┘  │   └─────────────┬─────────────┘
                          │      JSI boundary        │                 │ holds secrets
                          │  ┌─────────▼──────────┐  │                 ▼
                          │  │ native modules:    │  │        OpenAI · Gemini
                          │  │ audio, keychain,   │  │        Google · Sentry
                          │  │ notifications, gfx │  │        Amplitude
                          │  └────────────────────┘  │
                          └──────────────────────────┘
```

## Check your understanding

1. Why can't `apps/mobile` call the OpenAI Realtime API with your real API key, even though
   it technically *could* open the WebSocket itself?
2. The app already talks directly to OpenAI over a WebSocket. So what exactly does the
   Supabase function `samsara-realtime-token` contribute? Describe what an attacker gains
   if they steal the token the phone receives.
3. Name three things in this repo that only exist because phones need signed native
   binaries.
4. `Haptics.impactAsync()` looks like an ordinary function call. Describe everything that
   has to exist for it to make the phone buzz.

## Exercise

Open `apps/mobile/app.config.js` and add one new key to `ios.infoPlist`:
`"NSUserTrackingUsageDescription": "steadyself uses this to understand which exercises help."`
Then find where that same information ends up after a native build (hint:
`ios/steadyself/Info.plist`). Do not run a build — just predict, in writing, whether the
file on disk changes when you edit `app.config.js`, and then check whether the current
`Info.plist` contains the three usage strings that `app.config.js` declares. Explain the
relationship you found.

---

# Module 2 — Dependency management and the monorepo

## In plain English

Your app uses ~60 libraries you didn't write. Something has to decide *which exact version*
of each one you get, where the files go on disk, and what happens when two libraries want
different versions of the same third library. That's dependency management.

A **monorepo** means several projects live in one Git repository. Here: `apps/mobile` (the
phone app) and `apps/cloud` (the backend), plus a root that owns tooling.

## The proper terms

- **Package manager**: `pnpm` (pinned as `"packageManager": "pnpm@10.0.0"` in the root
  `package.json`).
- **Workspace**: declared in `pnpm-workspace.yaml` (`packages: ['apps/*']`).
- **Lockfile**: `pnpm-lock.yaml` — the exact resolved version of every package, transitively.
- **Semver range**: `"expo": "~54.0.33"` (patch updates allowed), `"react": "19.1.0"`
  (exact), `"@sentry/react-native": "~7.2.0"`.
- **Override**: forcing a version on a *transitive* dependency —
  `"pnpm": { "overrides": { "react-native-worklets": "0.8.0" } }`.
- **Patch**: editing a dependency's source and keeping the edit —
  `patches/@mykin-ai__expo-audio-stream@0.3.5.patch`.
- **Task runner**: `turbo` (`turbo.json`) runs scripts across workspaces.

## Why it exists

Without a lockfile, `pnpm install` on your machine and on EAS's build machine can resolve
different versions, and you get the classic "works on my laptop" failure — except on mobile
it shows up as a native crash, not a stack trace.

Without **overrides**, `react-native-reanimated` and something else could each pull their own
copy of `react-native-worklets`; two copies of a library that installs global state (worklets
literally sets up a second JS runtime) means undefined behaviour. That's why the override
exists.

Without **patches**, your only options for a bug in someone else's native code are: fork the
library, or don't ship. Read the patch in this repo — it's a real, load-bearing example:

```
-        try audioSession.setCategory(
-            .playAndRecord, mode: .voiceChat,
+        try audioSession.setCategory(
+            .playAndRecord, mode: .videoChat,
             options: [.defaultToSpeaker, .allowBluetooth, .allowBluetoothA2DP])
```

That two-word change is why Samsara comes out of the loudspeaker instead of the earpiece.
Module 14 explains the audio-session concepts; the point *here* is that a dependency's
behaviour was wrong for you, and the fix is versioned in your repo and re-applied on every
install.

## Where it lives

- `package.json` (root) — dependencies, `pnpm.overrides`, `pnpm.patchedDependencies`,
  `scripts`, and `"postinstall": "node scripts/fix-expo-symlinks.js"`.
- `apps/mobile/package.json` — the app's own dependency list (largely duplicated at root).
- `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `.npmrc`.
- `turbo.json` — `build` depends on upstream builds (`"dependsOn": ["^build"]`); `dev` is
  never cached.
- `scripts/fix-expo-symlinks.js` — a workaround, described below.
- `apps/mobile/metro.config.js` — teaches the bundler where pnpm put things.

## How it works

`pnpm install` does something different from npm, and it matters here:

1. It downloads each exact package version **once** into a global content-addressed store
   (`~/.pnpm-store`).
2. In `node_modules` it creates **symlinks** (shortcuts) pointing into that store, arranged
   so a package can only `require` things it actually declared.
3. That strictness is the feature (no accidental reliance on someone else's dependency) and
   also the source of your friction: tools that expect the "flat, everything-hoisted"
   npm layout get confused.

Two places in this repo exist purely to unconfuse those tools:

**`scripts/fix-expo-symlinks.js`** — Expo's config-plugin loader looks for packages inside
`apps/mobile/node_modules`, but pnpm hoisted `expo-updates` to the root. The script creates
a relative symlink so the lookup succeeds. It runs automatically via the `postinstall`
lifecycle script, which npm/pnpm invoke after every install.

**`apps/mobile/metro.config.js`** — this teaches Metro (Module 3) four things:

```js
config.watchFolders = [monorepoRoot];                 // watch the whole repo for changes
config.resolver.nodeModulesPaths = [app, monorepoRoot]; // look in both node_modules
config.resolver.extraNodeModules = { ... };           // force ONE copy of react, react-native,
                                                      // reanimated, worklets
config.resolver.resolveRequest = ...                  // hand-resolve "@google/genai/web"
```

`extraNodeModules` is the interesting one. Two copies of React in one app is a classic and
baffling failure ("hooks can only be called inside a component" when you clearly did). This
config forbids it by pinning the resolution path.

## Under the abstraction

- **`node_modules` is not magic.** When code says `require("expo-av")`, the bundler walks up
  the directory tree looking for `node_modules/expo-av`, reads its `package.json`, and finds
  the entry file. `resolveRequest` in `metro.config.js` is you replacing that algorithm for
  one specific request:

  ```js
  if (realModuleName === "@google/genai/web") {
    return { type: "sourceFile", filePath: ".../@google/genai/dist/web/index.mjs" };
  }
  ```

  It's needed because that package points at an `.mjs` file, and Metro doesn't consider
  `.mjs` a source file until you tell it to (`config.resolver.sourceExts.push("mjs")`).

- **`assetExts` vs `sourceExts`.** Metro splits every file into "code I should parse"
  (`sourceExts`) and "binary I should copy and hand you a reference to" (`assetExts`).
  `metro.config.js` pushes `m4a` and `wav` into `assetExts`, which is what makes
  `require("../../../assets/audio/breathing-inhale.wav")` in
  `apps/mobile/src/services/samsara/breathingController.ts` return an asset id instead of
  throwing.

- **`pnpm patch` mechanics.** `patchedDependencies` maps a package@version to a unified diff.
  On install, pnpm copies the package out of the store and applies the diff. Note the version
  pin: bump `@mykin-ai/expo-audio-stream` to 0.3.6 and the patch stops applying, silently
  reverting the loudspeaker fix — a real trap worth knowing.

## Vocabulary check

- **"hoisted"** — moved up to a higher `node_modules` folder so more packages can see it.
  `react-native-worklets` is hoisted to the monorepo root; that's why
  `metro.config.js` points at `monorepoRoot/node_modules/react-native-worklets`.
- **"transitive dependency"** — a dependency of a dependency. You never wrote
  `react-native-worklets` in a screen; reanimated wants it.
- **"postinstall"** — a script the package manager runs for you after installing. Convenient
  and also a supply-chain risk in general (arbitrary code runs on install).

## Mental model

```
pnpm-lock.yaml  ── decides exact versions ──►  global store (one copy each)
        │                                            │
        │                                     symlinks
        ▼                                            ▼
 pnpm install ──► node_modules/ (strict, symlinked layout)
        │
        ├─ postinstall: scripts/fix-expo-symlinks.js  (make expo-updates visible to Expo)
        └─ patches/@mykin-ai__expo-audio-stream.patch (re-apply the loudspeaker fix)
                                   │
                                   ▼
                    metro.config.js tells the bundler how to read this layout
```

## Check your understanding

1. `react` appears in both the root `package.json` and `apps/mobile/package.json` at exactly
   `19.1.0`, and `metro.config.js` also pins its resolution path. Explain what each of those
   three things prevents.
2. Someone runs `pnpm up` and `@mykin-ai/expo-audio-stream` goes to `0.3.6`. Describe the
   user-visible symptom in a Samsara session and why.
3. What is the difference between a dependency version *range* and the lockfile? Which one
   does an EAS build machine obey?
4. Why does `metro.config.js` need `assetExts.push("wav")` for the breathing clips but not
   for `.png` icons?

## Exercise

Add a new bundled audio asset extension end-to-end, without AI:
1. Put any small `.mp3` file in `apps/mobile/assets/audio/`.
2. In `apps/mobile/metro.config.js`, add `mp3` to `assetExts` following the existing pattern
   and the existing comment style.
3. In `breathingController.ts`, add a commented-out `require()` line for it next to the
   existing clip requires.
Then write two sentences explaining what would have happened if you'd skipped step 2.

---

# Module 3 — The build system: TypeScript on your laptop → a binary on a phone

## In plain English

You write TypeScript. A phone can't run TypeScript. Several tools, in sequence, turn your
files into something a phone can execute, and bolt them onto a native app shell. This module
follows that pipeline, step by step, naming what each tool actually does.

## The proper terms

**TypeScript compiler / Babel** (transpiling) → **Metro** (bundling) → **Hermes**
(JS engine, optionally ahead-of-time compiled to bytecode) → **Expo prebuild + config
plugins** (generating native projects) → **CocoaPods** / **Gradle** (native dependency
resolution) → **Xcode** / **Gradle+AGP** (compiling and linking) → **code signing** →
**EAS Build** (doing all of this on a hosted machine) → **expo-updates** (OTA updates).

## Why it exists

Each step exists because the step before it produces something the next layer can't use:

- Phones don't run TypeScript → **transpile**.
- Phones don't want 3,000 separate files fetched over a bridge → **bundle** into one.
- Interpreting large JS at startup is slow → **Hermes bytecode**.
- Native projects are enormous and fiddly → **generate** them from `app.config.js`.
- Native libraries have their own C++/Swift dependencies → **CocoaPods/Gradle**.
- Apple won't run unsigned code → **code signing**.
- Shipping a JS-only fix shouldn't take 3 days of App Review → **OTA updates**.

Remove the bundler and startup takes forever. Remove config plugins and every native change
becomes a manual Xcode edit that the next `prebuild` erases. Remove OTA and every typo fix
is a store release.

## Where it lives

| Step | File |
| --- | --- |
| Transpile rules | `apps/mobile/babel.config.js` (`babel-preset-expo` + `react-native-reanimated/plugin`) |
| Type checking | `tsconfig.json`, `apps/mobile/tsconfig.json` |
| Bundling | `apps/mobile/metro.config.js` |
| Native project generation | `apps/mobile/app.config.js` → `plugins: [...]` |
| iOS native deps | `ios/Podfile`, `ios/Podfile.lock`, `ios/Pods/` |
| iOS entry point | `ios/steadyself/AppDelegate.swift` |
| Android native deps + build | `android/app/build.gradle`, `android/build.gradle` |
| Build profiles + env | `apps/mobile/eas.json` |
| Runtime OTA config | `app.config.js` → `updates`, `runtimeVersion` |
| Pre-build codegen | `apps/mobile/scripts/build-prompts.mjs`, run by `pnpm ios`/`start` |

## How it works

### Step 1 — Babel transpiles, per file

`babel-preset-expo` strips TypeScript types (it does **not** check them — that's `tsc`'s job,
which is why a type error can still let the app run), converts JSX (`<Flex/>` →
`React.createElement(Flex)`), and downlevels syntax Hermes lacks.

The second plugin matters more than it looks:

```js
plugins: ["react-native-reanimated/plugin"]
```

Reanimated's plugin finds functions marked `"worklet"` — like `generateBlobPath` in
`apps/mobile/src/primitives/orb/ActiveSamsaraOrb.tsx` — and rewrites them so they can be
*shipped to a second JavaScript runtime running on the UI thread*. Without this plugin those
functions silently run on the JS thread instead, and your animations stutter whenever JS is
busy (e.g. while upsampling audio). See Module 17.

### Step 2 — Metro bundles

Metro starts at the entry file (`apps/mobile/index.ts`, declared by root
`"main": "apps/mobile/index.ts"`), follows every `import`, and produces:
- one JavaScript file with every module wrapped in a function and registered by id;
- a list of assets (your `.wav`, `.m4a`, `.png`) to copy into the app, each addressable by
  the number that `require()` returns.

In development it serves this over HTTP with hot reloading. In release it writes
`main.jsbundle`.

### Step 3 — Hermes

`ios/Podfile.properties.json` sets `"expo.jsEngine": "hermes"`, and `ios/Podfile` passes
`:hermes_enabled => true`. For release builds the bundle is compiled ahead-of-time to Hermes
bytecode, so the phone doesn't parse megabytes of JS at launch. Practical consequence you'll
feel: Hermes is not V8. `global.gc` (poked at in
`samsaraRealtimeService.startAndroidMemoryMonitor`) usually doesn't exist; some newer JS
features arrive later; stack traces need source maps (which is what the Sentry Expo plugin
uploads).

### Step 4 — Expo prebuild and config plugins

`app.config.js` is not documentation. It is **input to a code generator**. Each entry in
`plugins` is a function that edits native project files:

```js
plugins: [
  "expo-font",
  ["expo-audio", { microphonePermission: "...", enableBackgroundPlayback: true }],
  ["expo-notifications", { icon: "...", color: "#9D8DFF" }],
  ["expo-speech-recognition", { microphonePermission: "...", speechRecognitionPermission: "..." }],
  "expo-secure-store",
  "expo-updates",
  ["@react-native-google-signin/google-signin", { iosUrlScheme: GOOGLE_IOS_URL_SCHEME }],
  ["@sentry/react-native/expo", { organization: "steadyself", project: SENTRY_PROJECT }],
]
```

`expo-audio`'s plugin writes `NSMicrophoneUsageDescription` into `Info.plist` and
`RECORD_AUDIO` into `AndroidManifest.xml`. The Google Sign-In plugin registers the URL scheme
`com.googleusercontent.apps.435419258136-...` so Google can redirect back into your app — and
you can see the result already committed in `ios/steadyself/Info.plist` under
`CFBundleURLTypes`.

Because `ios/` and `android/` are **committed** in this repo, you are in the "bare"/local
workflow: prebuild has already run, and hand-edits to `ios/` survive until someone
regenerates. That is a real tradeoff — hand-edits are invisible to `app.config.js` readers.

### Step 5 — CocoaPods

`ios/Podfile` is a Ruby file. Read its first lines: it *shells out to node* to find the
installed packages.

```ruby
require File.join(File.dirname(`node --print "require.resolve('expo/package.json')"`), "scripts/autolinking")
...
config = use_native_modules!(config_command)
```

That is **autolinking**: instead of you listing every native dependency, a script asks node
"which installed packages contain native iOS code?" and generates the Pod list. `pod install`
then resolves those pods (plus their own dependencies: Sentry, GoogleSignIn, GTMAppAuth,
hermes-engine, ReactNativeDependencies…), writes `Podfile.lock`, downloads them into
`ios/Pods/`, and generates `steadyself.xcworkspace` — which is why you open the *workspace*,
not the *project*, in Xcode.

### Step 6 — Xcode

Compiles Swift/ObjC/C++ (your `AppDelegate.swift`, every pod, Hermes), links them into one
binary, copies resources (including `main.jsbundle` and your `.wav` assets), then **signs**
it with a certificate and provisioning profile. `ios/.xcode.env` exists because Xcode's build
phases run shell scripts that need to find `node`:

```sh
export NODE_BINARY=$(command -v node)
```

Android is the same story in Gradle dialect. Look at `android/app/build.gradle`: the `react {}`
block also shells out to node to locate the entry file, React Native, Hermes compiler, and
codegen, and `autolinkLibrariesWithApp()` is the Android autolinking equivalent.

### Step 7 — EAS and OTA

`apps/mobile/eas.json` defines **build profiles**: `development`, `development-simulator`,
`preview`, `production`. Each sets `env` — and this is where your public config actually comes
from:

```json
"production": { "env": { "APP_ENV": "production",
                         "EXPO_PUBLIC_SUPABASE_URL": "https://ymabpdfajatnafyxzazd.supabase.co",
                         "EXPO_PUBLIC_SENTRY_DSN": "...", ... } }
```

Then `app.config.js` reads `process.env.APP_ENV` at *config evaluation time* to pick the
Sentry project, and your app code reads `process.env.EXPO_PUBLIC_*` at *runtime*.

OTA: `updates.url` + `runtimeVersion: { policy: "appVersion" }`. On launch, `expo-updates`
asks the server "is there a newer JS bundle for runtime version 1.3.0?" A new **JS** bundle
can ship instantly. A new **native** module cannot — which is exactly the failure the code
defends against in `App.tsx`:

```js
try { return require("react-native-gesture-handler").GestureHandlerRootView }
catch { return View }
```

## Under the abstraction

- **`process.env.EXPO_PUBLIC_SUPABASE_URL` is not read at runtime from the environment.**
  There is no environment on a phone. Babel/Metro **textually substitute** the value into the
  bundle at build time. Consequences: (a) the value is baked in and visible in the bundle —
  so `EXPO_PUBLIC_` means "public", and (b) changing it requires a rebuild, not a restart.
- **`__DEV__`** is another build-time substitution: `true` in dev bundles, `false` in
  production. That's why `if (__DEV__) console.log(...)` costs nothing in release — the
  minifier removes the whole branch. This repo uses it constantly.
- **`use_frameworks!`, `hermes-engine`, `Pods.xcodeproj`** — these exist because iOS has no
  package manager of its own; CocoaPods is a community tool that writes Xcode project files
  for you.

## Vocabulary check

- **"prebuild"** — Expo generating/refreshing `ios/` and `android/` from `app.config.js`.
- **"autolinking"** — a script discovering which node packages have native code and wiring
  them into the native build, so you don't hand-edit Xcode/Gradle.
- **"code signing"** — attaching a cryptographic signature proving the binary came from your
  Apple team (`appleTeamId: "XH3MSPWQV7"` in `eas.json`'s submit config).
- **"runtimeVersion"** — the compatibility label linking a JS bundle to the native binaries
  that can run it. `policy: "appVersion"` means "use `1.3.0`" — so bumping `version` in
  `app.config.js` cuts old binaries off from new updates.

## Mental model

```
src/**/*.tsx ─Babel─► plain JS ─Metro─► one bundle + assets ─Hermes─► bytecode
                                                                        │
app.config.js ─plugins─► ios/ + android/ project files                  │
                              │                                          │
                     CocoaPods/Gradle (autolinking)                      │
                              ▼                                          ▼
                     Xcode / Gradle compile + link + EMBED the bundle ───┘
                              ▼
                     code signing ──► .ipa / .aab
                              ▼
                   TestFlight / App Store · Play Store
                              ▼
        expo-updates fetches NEW JS ONLY, matched by runtimeVersion
```

## Check your understanding

1. You change one line in `SamsaraVoiceInput.tsx`. Which of these must re-run: Babel, Metro,
   CocoaPods, Xcode? Now you add `expo-camera`. Same question.
2. `app.config.js` says `newArchEnabled: true`, and `Info.plist` already contains
   `RCTNewArchEnabled`. Explain the relationship, and what would happen to the `Info.plist`
   value if you set the config to `false` but never rebuilt.
3. Why is putting the Supabase **anon key** in `eas.json` acceptable, while putting the
   OpenAI key there would not be? Answer in terms of where each ends up.
4. An OTA update ships JS that calls a brand-new native module. Trace what the user
   experiences, and explain how `App.tsx`'s `GestureRoot` pattern relates.
5. What does `react-native-reanimated/plugin` do, and what's the symptom of forgetting it?

## Exercise

Without AI: in `apps/mobile/app.config.js`, change `version` from `1.3.0` to `1.4.0`. Then
write a short note (5–8 sentences) answering: which existing installed builds can still
receive OTA updates after this change, given `runtimeVersion.policy: "appVersion"`? What
would you have to do to ship a JS fix to users still on 1.3.0? Then revert the change.

---

# Module 4 — Startup and lifecycle

## In plain English

"Lifecycle" means: the ordered stages a program (or a screen, or a session) passes through
from birth to death, and the hooks you get to run code at each stage. Getting startup order
wrong produces the worst class of bug — the app that works on your machine and shows a blank
screen on someone else's.

## The proper terms

Process launch → **app delegate** callbacks → **root component registration** → React
**mount** → **effects** → **foreground/background transitions** (`AppState`) → **unmount** →
teardown. Plus **splash screen gating** and **deep link** entry.

## Why it exists

Two hard requirements:
1. Some things must happen **before** anything else (Reanimated's worklet runtime; base64
   polyfills; Sentry, so it can catch a crash during startup).
2. The user must not see a half-drawn app. If you render before fonts load, text jumps; if
   you render before you know whether they're logged in, you flash the welcome screen at a
   logged-in user.

Delete the splash gating and users see a flash of the wrong screen on every cold start.
Delete the ordering in `index.ts` and animations break in ways that look random.

## Where it lives

- `apps/mobile/index.ts` — the very first JS executed.
- `apps/mobile/App.tsx` — root component; splash gating, notifications, deep links,
  observability init.
- `ios/steadyself/AppDelegate.swift` — the native side of launch.
- `apps/mobile/lib/supabase.ts` — module-level `AppState` listener (runs on import!).
- `apps/mobile/src/services/samsara/useSamsaraRealtime.ts` — the most careful lifecycle code
  in the repo (foreground/background handling).

## How it works

### The native launch

`AppDelegate.application(_:didFinishLaunchingWithOptions:)` builds an
`ExpoReactNativeFactory`, creates a `UIWindow`, and calls:

```swift
factory.startReactNative(withModuleName: "main", in: window, launchOptions: launchOptions)
```

`"main"` is a *name in a registry*. Nothing has registered it yet. React Native starts
Hermes, loads the bundle (URL from `bundleURL()` — dev server or `main.jsbundle`), and
executing that bundle is what registers `"main"`.

### The JS entry, in order

```ts
import "react-native-reanimated";   // 1. MUST be first: installs the worklets runtime
import "./src/polyfills";           // 2. atob/btoa, needed by audio code
import { registerRootComponent } from "expo";
import App from "./App";
registerRootComponent(App);         // 3. AppRegistry.registerComponent("main", () => App)
```

Step 3 closes the loop with the Swift code: `"main"` now resolves to your `App` component,
and React Native renders it into the window.

`src/polyfills.ts` is worth reading closely — it hand-implements base64:

```ts
if (typeof global.atob !== "function") { global.atob = (input) => { ...bit shifting... } }
```

Why: `atob`/`btoa` are browser APIs. Hermes may not have them, and *your audio path depends
on them* (`pcmAudio.ts`, `breathingController.parseWavBase64`,
`samsaraRealtimeService.createWavFile`). A **polyfill** is code that supplies a missing
standard API. Note it's guarded by `typeof ... !== "function"` — don't clobber a real one.

### Module-level side effects

Importing a module *runs* it. Two examples with real consequences:

- `lib/sentry.ts` exports `initSentry()`, and `App.tsx` calls it at module scope (outside the
  component) so it runs before React renders — deliberate, so startup crashes get reported.
- `lib/supabase.ts` does something stronger: on import it creates the client **and**
  registers a listener:

  ```ts
  const appStateSubscription = AppState.addEventListener("change", (state) => {
    if (state === "active") supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
  ```

  The comment says it: "Intentionally module-level — supabase client is app-lifetime
  singleton." This is a defensible choice *and* a thing to be aware of: importing that file
  anywhere has a global effect. (Module 8 revisits singletons.)

- `authService.ts` ends with `export const authService = new AuthService();` and the
  constructor calls `this.initialize()`. So merely importing auth kicks off an async
  `getSession()` and subscribes to Supabase auth events.

### Splash gating in `App.tsx`

```ts
SplashScreen.preventAutoHideAsync();          // module scope: keep the native splash up
const appStartTime = Date.now();
```

Then inside the component, two async things must finish: fonts and the first auth check.

```ts
const [fontsLoaded, fontError] = useFonts({ "DMSerifDisplay-Regular": ..., ... });
const { isAuthenticated, isLoading: authLoading } = useAuth();

useEffect(() => {
  const fontsReady = fontsLoaded || fontError;
  if (fontsReady && !authLoading && !initialLoadCompleteRef.current) {
    SplashScreen.hideAsync();
    initialLoadCompleteRef.current = true;
    if (!startupRecorded.current) {
      recordStartupTime(Date.now() - appStartTime);
      startupRecorded.current = true;
    }
  }
}, [fontsLoaded, fontError, authLoading]);
```

Four separate pieces of engineering judgement are in there:

1. `fontsLoaded || fontError` — a **failure is also a resolution**. Without `fontError` in
   that condition, a font CDN problem means an infinite splash screen.
2. `initialLoadCompleteRef` — a **ref**, not state, because flipping it must not cause a
   re-render, and it must survive re-renders.
3. The render gate below uses it too:

   ```ts
   if (!fontsReady || (!initialLoadCompleteRef.current && authLoading)) return null;
   ```

   Read that carefully: it blocks on `authLoading` **only during initial load**. Later, when
   the user signs in and `authLoading` flips true again, the app does *not* unmount the whole
   tree. If it did, every screen's state would be destroyed mid-sign-in.
4. `startupRecorded` — a second ref guarding a metric so it's recorded exactly once.

### Foreground/background

`AppState` reports `active`, `inactive`, `background`. The subtlety is that iOS fires
`inactive` for things that are *not* backgrounding: Control Centre, a notification banner,
Siri, the app switcher preview. `useSamsaraRealtime.ts` has the fullest treatment in the
repo:

```ts
const goingBackground = prevAppState === "active" && nextAppState === "background";
const goingBackgroundAndroid = Platform.OS === "android" &&
  prevAppState === "active" && nextAppState === "inactive";
```

and on Android it **debounces** by 1000 ms, re-checking at fire time:

```ts
backgroundTimerRef.current = setTimeout(() => {
  if (!isMountedRef.current) return;
  if (appStateRef.current !== "background" && appStateRef.current !== "inactive") return;
  wasConnectedBeforeBackgroundRef.current = true;
  samsaraRealtimeService.disconnect();
}, 1000);
```

Why so much care? Because an OpenAI Realtime session is **ephemeral** — you cannot resume it.
Disconnecting on a transient `inactive` throws away the whole conversation and re-greets the
user mid-session. This is a lifecycle bug that shows up as a *product* failure.

### Cleanup

Every `useEffect` that subscribes returns a function that unsubscribes:

```ts
return () => {
  isMountedRef.current = false;
  if (backgroundTimerRef.current) clearTimeout(backgroundTimerRef.current);
  wasConnectedBeforeBackgroundRef.current = false;   // prevent reconnect after unmount
  subscription.remove();
  samsaraRealtimeService.disconnect();
  samsaraRealtimeService.clearCallbacks();
};
```

That's four distinct leaks prevented: a stale timer, a stale listener, a live socket, and
callbacks pointing at `setState` of an unmounted component.

## Under the abstraction

- **What is the splash screen?** On iOS it's a real native view from
  `SplashScreen.storyboard` (`UILaunchStoryboardName` in `Info.plist`), shown by the OS
  before your code runs. `preventAutoHideAsync()` tells the native module "don't dismiss it
  when React mounts, I'll say when".
- **What does `useFonts` do?** It asks a native font-loading module to register font files
  with the OS text system, then re-renders with `loaded = true`. Until then, `fontFamily:
  "Rubik-Regular"` resolves to nothing and the OS substitutes a default — the "text jump"
  you're preventing.
- **`AppState` isn't polling.** It's a native module forwarding real UIKit
  (`applicationWillResignActive`, etc.) / Android Activity lifecycle callbacks into JS as
  events.

## Vocabulary check

- **"cleanup"** — the function an effect returns; React calls it before re-running the effect
  and when the component unmounts. In this app it means: cancel timers, remove listeners,
  disconnect sockets, drop callbacks.
- **"mount / unmount"** — a component appearing in / disappearing from the rendered tree.
- **"guard"** — an early `if (...) return` preventing work in a state where it would be
  wrong. `if (this.initialized) return;` in `AuthService.initialize`.
- **"stranded"** (used in `samsaraRealtimeService`) — the session sits in a state with no
  event that can ever move it forward; the user stares at a screen that will never change.

## Mental model

```
OS launch
  └─ AppDelegate.didFinishLaunching → startReactNative(moduleName:"main")
        └─ Hermes loads bundle
              ├─ import react-native-reanimated   (worklets runtime)
              ├─ import ./src/polyfills           (atob/btoa)
              ├─ import App  ──► side effects: Sentry init, supabase client + AppState
              │                                 listener, authService.initialize()
              └─ registerRootComponent(App) ──► "main" resolves ──► React mounts App
                    ├─ effects: observability, notifications, OAuth URL listener
                    ├─ awaits: fonts  +  first auth check
                    └─ both ready ──► SplashScreen.hideAsync() ──► first real frame
```

## Check your understanding

1. Why must `import "react-native-reanimated"` be the first line of `index.ts`? What kind of
   symptom would a wrong order produce?
2. Explain the difference between `if (fontsReady && !authLoading && !initialLoadCompleteRef.current)`
   in the effect and `if (!fontsReady || (!initialLoadCompleteRef.current && authLoading)) return null`
   in the render. Why does the render gate mention `initialLoadCompleteRef`?
3. `App.tsx` uses `useRef` for `startupRecorded` and `useState` for `showResetPassword`.
   Explain each choice.
4. On iOS, why is treating `inactive` as "backgrounded" a product bug and not just an
   inefficiency?
5. List every resource released in `useSamsaraRealtime`'s cleanup and name the leak each one
   prevents.

## Exercise

By hand: add a startup breadcrumb. In `App.tsx`, inside the existing observability effect,
add one line using the already-imported tooling to record that observability initialised
(look at `addBreadcrumb` in `lib/sentry.ts` for the signature, and at how `observability` is
used). Then answer in writing: will your line run before or after fonts finish loading, and
how do you know from the code?

---

# Module 5 — React's model: state, render, effect, ref

## In plain English

React's whole idea is: **you describe what the screen should look like for the current data,
and React figures out what to change on screen.** You never say "move that circle" — you say
"the circle's scale is 1.3 now" and React reconciles.

"State" is the data that, when it changes, should redraw something.

## The proper terms

- **Component** — a function returning a description of UI (`React.createElement` trees).
- **Props** — inputs passed down from a parent.
- **State** — data owned by a component (`useState`), changes trigger **re-render**.
- **Ref** — a mutable box (`useRef`) whose changes do **not** trigger re-render.
- **Effect** — code that runs *after* render to touch the outside world (`useEffect`).
- **Dependency array** — the list telling React when to re-run an effect.
- **Hook** — a function starting with `use` that plugs into React's per-component storage.
- **Declarative** vs **imperative** — describing the target state vs issuing commands.
- **Single source of truth** — one authoritative place a piece of data lives.

## Why it exists

Before this model, UI code was imperative: `if (isSpeaking) { showWaveform(); hideDots(); }`
scattered across dozens of event handlers, and every new state multiplied the number of
combinations you had to remember to update. Bugs were always "we forgot to hide the dots in
this one path."

`SamsaraVoiceInput.tsx` shows the cure. Instead of commands, it *derives* the visual state:

```ts
const buttonMode: VoiceButtonMode = !canSpeak ? "disabled"
  : state.breathingActive ? "idle"
  : isHolding ? "holding"
  : state.isSpeaking ? "speaking"
  : isProcessing ? "processing"
  : "idle";
```

There is exactly one place that decides what the mic button looks like, and it's a pure
function of state. Adding a new state means adding one branch here — not auditing ten
handlers. Delete this pattern and you get the classic "spinner that never stops".

## Where it lives

- Pure derivation: `apps/mobile/src/screens/samsara/SamsaraVoiceInput.tsx`
  (`buttonMode`, `statusMode`, `showMic`, `isTestIntro`, `showPhaseLabel`).
- State + subscription: `apps/mobile/src/services/auth/useAuth.ts`,
  `apps/mobile/src/services/samsara/useSamsaraRealtime.ts`.
- Refs used deliberately: `App.tsx` (`startupRecorded`, `initialLoadCompleteRef`),
  `useSamsaraRealtime.ts` (`isConnectedRef`, `appStateRef`, `isMountedRef`).
- Caching + a module-level cache: `apps/mobile/src/services/hooks/useUser.ts`.

## How it works

### The render → effect cycle

```
setState called
   → React marks the component dirty
   → React re-runs the component function (this is "render" — pure, no side effects)
   → React diffs the returned tree against the previous one
   → React applies the minimal changes to native views
   → React runs effects whose dependencies changed
```

Consider `SamsaraVoiceInput.handlePressIn`:

```ts
const handlePressIn = useCallback(() => {
  if (!canSpeak) return;
  pressStartRef.current = Date.now();   // ref: no re-render needed, just remembering
  setIsHolding(true);                   // state: the button must change colour → re-render
  setHasInteracted(true);               // state: status line switches from prompt to states
  setIsProcessing(false);               // state: barge-in cancels "thinking"
  Haptics.impactAsync(...).catch(() => {});
  beginUserTurn();                      // side effect out to the service
}, [canSpeak, beginUserTurn]);
```

Three `setState` calls in one handler cause **one** re-render, not three — React **batches**
them. And `pressStartRef.current` is a ref precisely because the exact millisecond of the
press should not repaint anything.

### State vs ref: the decision rule

Ask: *if this value changes, must the screen change?*

- Yes → `useState`. Example: `isHolding`, `showHelpline`, `hasBegunBreathing`.
- No, but I must remember it → `useRef`. Examples: `pressStartRef`, `helplineTimerRef`
  (a timer handle), `isMountedRef` (a flag read inside an async callback),
  `appStateRef` (previous value, needed to detect a *transition*).

`appStateRef` deserves a note, because it teaches something general: to detect a
**transition** (`active → background`) you need the previous value. State would work but
would cause pointless renders; a ref is the right tool for "remember the last thing I saw".

### Effects and dependency arrays

```ts
useEffect(() => { if (state.isSpeaking) setIsProcessing(false); }, [state.isSpeaking]);
```

Read this as: "whenever `state.isSpeaking` changes, run this." The dependency array is not
decoration — it's the correctness condition. Get it wrong two ways:

- **Too few deps** → the effect closes over stale values (a **stale closure**). It runs with
  the values from the render where it was created.
- **Too many / unstable deps** → the effect re-runs constantly; if it subscribes, you get
  subscribe/unsubscribe churn or an infinite loop.

`SamsaraVoiceInput` has a real, deliberate example of the "too few" case:

```ts
useEffect(() => {
  if (isAvailable) { connect().catch(...) }
  return () => { disconnect(); };
}, [isAvailable]);
```

`connect` and `disconnect` are used but not listed. That's intentional: this effect must run
**once** on mount. Listing them risks reconnecting a live voice session on an unrelated
re-render — which, as Module 4 said, destroys the conversation. This is a case where the lint
rule and the product requirement disagree, and the code chose the product. Knowing *why* you
broke the rule is the difference between a bug and a decision.

Also note the ordering comment in that file:

```ts
// Choose the session script. MUST run before the auto-connect effect below
// (connect() reads the variant to pick which prompt to load), which it does:
// effects fire in declaration order.
```

That's a real React guarantee being used as a mechanism: effects in one component run in the
order they are declared. `setUserName` and `setVariant` effects are declared *above* the
connect effect for exactly that reason. Reorder the code and you change behaviour — the kind
of coupling worth a comment.

### `useCallback` and why it exists here

```ts
const beginUserTurn = useCallback(() => { samsaraRealtimeService.beginUserTurn(); }, []);
```

Every render creates new function objects. If a new function is passed to a child, the child
re-renders; if it's in a dependency array, the effect re-runs. `useCallback` with `[]`
returns the *same* function object every time, making it a stable dependency. In
`useSamsaraRealtime` all the returned methods are wrapped this way, which is what makes the
`[canSpeak, beginUserTurn]` dependency list in the screen actually stable.

### Two-layer caching in `useUser`

```ts
let cachedProfile: UserProfile | null = null;      // module scope: shared by ALL instances
...
const [profile, setProfile] = useState<UserProfile | null>(cachedProfile);
const [isLoading, setIsLoading] = useState(cachedProfile === null);
```

Three tiers: module memory (instant, survives navigation, dies on app kill) → AsyncStorage
(survives app kill) → network. The point is UI stability: several screens call `useUser()`,
and without the module cache each one would start at `null` and flash a placeholder.

The cost of module-level cache is **cache invalidation**, and the code pays it explicitly —
`clearUserProfileCache()` is exported and called from `authService.signOut()`. Miss that and
the next user to log in on the same device sees the previous user's name. Worth internalising:
*every cache creates an invalidation obligation.*

## Under the abstraction

- **Where does state actually live?** Not in your function. React keeps a linked list of hook
  slots per component instance; `useState` returns slot N's value and a setter, advancing N.
  That's *why* hooks can't be called conditionally — the slot order must be identical on every
  render.
- **What is "re-render"?** Calling your function again. It is cheap. It does *not* mean
  touching the screen — that only happens for the differences.
- **What does `setState` return?** Nothing useful, and the update is not applied to your local
  variable. `setIsHolding(true)` then reading `isHolding` in the same function gives the old
  value. This trips everyone once.
- **Functional updates.** `setState((prev) => ...)` exists for when the new value depends on
  the current one. `useSamsaraRealtime` uses it everywhere because updates arrive from a
  service callback, asynchronously, with no idea which render is current:

  ```ts
  onBreathingActiveChange: (breathingActive) => {
    setState((prev) => {
      if (prev.breathingActive === breathingActive) return prev;  // ← identical object = no re-render
      ...
    });
  }
  ```

  Returning `prev` unchanged is a real optimisation: React bails out of the re-render when the
  state object is referentially identical.

## Vocabulary check

- **"state"** in React = data whose change repaints. Note the collision: `samsaraRealtimeService`
  also has "state" (`isConnected`, `isUserSpeaking`) which is *not* React state — it's plain
  class fields, invisible to React until a callback pushes it into `setState`. Two different
  meanings of the same word in one codebase; keep them separate in your head.
- **"active state"** in this app's UI code means "the session is live and the orb is animating"
  — see `const isActive = isListening || isConnecting || state.isSpeaking;`.
- **"listener"** = a function you hand to something so it can call you back when something
  happens. `authService.subscribe(listener)`.
- **"derived state"** = a value computed from other state each render (`buttonMode`) rather
  than stored. Prefer derived; stored copies drift.

## Mental model

```
        service class fields              React state                 screen
  (isConnected, isUserSpeaking,   →   (status, isSpeaking,    →   buttonMode / statusMode
   breathingActive, ...)               breathingPhase, ...)         showMic / phaseLabel
            │  callbacks                    ▲                            │
            └────────────────────────────────┘                            ▼
                                                                    native views
  user input ──► handler ──► setState (repaint)  +  service call (side effect)
```

## Check your understanding

1. `pressStartRef` is a ref and `isHolding` is state, even though both are set in the same
   handler. Explain each choice in terms of "does the screen change".
2. In `useSamsaraRealtime`, `onBreathingActiveChange` returns `prev` unchanged when the value
   matches. What does that achieve, and what would go wrong if it always returned a fresh
   object?
3. The auto-connect effect deliberately omits `connect`/`disconnect` from its deps. Describe
   the bug that including them could cause, and describe the bug the omission could cause.
   Which is worse here, and why?
4. `useUser` keeps `cachedProfile` at module scope. Name two bugs this prevents and one bug it
   creates, and point to the line that handles that one.
5. Why can't you call `useState` inside an `if`?

## Exercise

By hand, add a derived value in `SamsaraVoiceInput.tsx`: a boolean `isDeterministicBreathing`
that is true only when the session is ACTIVE *and* `state.breathingActive` is true. Then use
it in place of one existing `state.breathingActive` check in the `statusMode` chain. Do not
add state or an effect — it must be derived. Afterwards, write down why deriving is safer than
adding `useState` + an effect that syncs it.

---

# Module 6 — Navigation as a state machine

## In plain English

Most apps use a navigation library with a stack of screens. This app doesn't. It keeps a
single variable saying "which screen am I on", and a `switch` that renders it. That is a
**state machine**: a finite set of states, and defined transitions between them.

## The proper terms

- **Finite state machine (FSM)** — states + allowed transitions + the events that trigger them.
- **Router** — the thing that maps current state → rendered screen.
- **Navigation stack** — a history of screens (which this app does *not* keep).
- **Lifting state up** — a parent owning state that several children need.
- **Callback props** — children reporting events upward (`onNext`, `onComplete`, `onExit`).
- **Deep link** — an external URL that opens the app at a particular place.

## Why it exists

The flows in this app are **linear rituals**, not free browsing: onboarding is a fixed
sequence; a Samsara session is voice → feelings-before → feelings-after → care-link → quote.
A state machine expresses "you are at step 3 of 5" much more honestly than a stack, and it
makes illegal states unrepresentable (you cannot be on two steps at once).

The costs are real and you should be able to name them: no free back-stack, no URL routing,
no per-screen memory of scroll position, and a `handleBack` function you maintain by hand.

Delete the machine and you'd need a navigation library; keep it and you own the transitions.

## Where it lives

Three nested machines:

| Machine | File | States |
| --- | --- | --- |
| App root | `src/screens/onboarding/OnboardingFlow.tsx` | `OnboardingStep` ∪ `LoginStep` ∪ `AppStep` |
| Samsara session | `src/screens/SamsaraFlow.tsx` | `FlowScreen` |
| Daily exercises | `src/screens/ManagingAnxietyFlow.tsx` | `MAScreen` |

Note that `OnboardingFlow` is not really "onboarding" — it is the **app's router**. It renders
`home`, `settings`, `helpline`, `managingAnxiety`, `samsara` too. (A naming debt worth
knowing about: the file name understates its job.)

## How it works

### The state and the transition function

```ts
const [currentStep, setCurrentStep] = useState<OnboardingStep | LoginStep | AppStep>(initialStep);
const navigateTo = (step) => setCurrentStep(step);
```

Every screen gets callbacks, never the setter:

```tsx
case "managingAnxiety":
  return <ManagingAnxietyFlow onExit={handleBack} />;
case "samsara":
  return <SamsaraFlow
    onExit={handleBack}
    onComplete={handleBack}
    onStartSession={() => navigateTo("managingAnxiety")}
    onEmergency={() => navigateTo("helpline")} />;
```

This is **inversion of control**: the child knows *that* something finished, the parent decides
*where that goes*. `SamsaraFlow` has no idea a helpline screen exists.

### Transitions triggered by data, not taps

The most interesting part is that some transitions are driven by *auth state*, asynchronously:

```ts
useEffect(() => {
  const justBecameAuthenticated = isAuthenticated && !wasAuthenticatedRef.current;
  wasAuthenticatedRef.current = isAuthenticated;
  if (authLoading) return;

  if (isAuthenticated && currentStep === "splash" && !isInAuthFlowRef.current) {
    if (!splashMinTimeElapsed) return;      // ← wait, don't flash
    navigateTo("home"); return;
  }
  if (!isAuthenticated && currentStep === "splash" && splashMinTimeElapsed) {
    navigateTo("welcome"); return;
  }
  if (justBecameAuthenticated && currentStep === "emailVerification") {
    navigateTo("termsPrivacy"); return;
  }
}, [isAuthenticated, authLoading, currentStep, splashMinTimeElapsed]);
```

Three things to extract from this:

1. **`isInAuthFlowRef`** — a flag meaning "the user is deliberately mid-signup/signin, so
   don't let a becoming-authenticated event teleport them to home." Without it, signing up
   would skip the terms/consent/mic screens, because signup *does* authenticate you.
2. **`splashMinTimeElapsed`** — a minimum 1 s splash so a fast auth check doesn't produce a
   visible flicker. A timer used for *perceived* quality, not correctness.
3. **`wasAuthenticatedRef`** — again, detecting a transition needs the previous value.

### Deep links entering the machine

`App.tsx` owns the deep-link listener and translates a URL into machine input:

```
email link tapped
  → OS opens steadyself://auth/callback#access_token=...
  → setupOAuthUrlListener → handleOAuthCallback (oauth.ts)
  → supabase.auth.setSession(...)
  → result.isRecovery ? setShowResetPassword(true)
                      : setEmailVerificationCompleted(true)
  → App renders a Modal (ResetPassword) OR passes the flag down as a prop
  → OnboardingFlow effect: if (emailVerificationCompleted && currentStep === "emailVerification")
        navigateTo("termsPrivacy"); onEmailVerificationHandled();
```

That last call is important: the child tells the parent to **clear the flag**. Otherwise the
flag stays true forever and re-fires the transition. This pattern — a one-shot signal passed
as a prop, plus an acknowledgement callback — is worth recognising; it's how you get an
"event" through a system that only has "state".

Notice too that `ResetPassword` is shown as a `Modal`, deliberately *outside* the machine. It
can appear over any state, so it isn't a state.

### The Android back button

```ts
const backAction = () => {
  if (currentStep === "splash") return true;   // swallow: don't exit the app
  if (currentStep === "home") return false;    // let the OS handle it (minimise/exit)
  handleBack();
  return true;                                 // we handled it
};
```

`BackHandler` is a native event you subscribe to; the boolean return means "did I handle
this?". `handleBack` is a hand-written reverse-transition table — the maintenance cost of not
having a stack, made visible.

And one nice detail:

```ts
case "managingAnxiety":
case "samsara":
  refetchProgress();     // those flows may have advanced the program day
  navigateTo("home");
```

Leaving a flow **invalidates cached data**. Without it, Home would still say "Day 4 of 33"
after you completed day 4.

## Under the abstraction

- **How does the screen actually change?** `setCurrentStep` → re-render → the `switch` returns
  a different element type → React unmounts the old subtree (running all its cleanups: timers
  cleared, sockets closed) and mounts the new one. **Unmount is your cleanup trigger.** That's
  why `SamsaraVoiceInput`'s unmount calls `disconnect()`.
- **`key={currentStep}` on the animated wrapper** in both `OnboardingFlow` and `SamsaraFlow`:

  ```tsx
  <Animated.View key={currentScreen} entering={FadeIn.duration(200)} exiting={FadeOut.duration(150)}>
  ```

  Changing a `key` tells React "this is a different element" — forcing a real
  unmount/remount so the enter/exit animations run. Without it, React would reuse the view and
  you'd see no transition.
- **State is destroyed on navigation.** Since there's no stack, going `home → samsara → home`
  builds a brand-new `SamsaraFlow` each time. That's why session-scoped data (like the current
  episode) is created in a mount effect and why persistent data must go to Supabase.

## Vocabulary check

- **"flow"** — in this codebase, a component that owns a state machine over several screens
  and the backend calls those screens need.
- **"navigate"** — set one string in one `useState`. No history, no stack.
- **"strand the flow"** — reach a state whose only exit depends on an event that will never
  arrive (e.g. waiting for a voice answer on a screen with no microphone). See
  `SESSION_PHASES_WITH_MIC` in `services/samsara/types.ts`, which declares exactly which phases
  offer a microphone, and `startReframePhase` in the voice service, which drives the one
  transition no user action can trigger.
- **"one-shot"** — a flag that permits exactly one transition then closes.
  `awaitingReadyConfirmation` in the voice service is the clearest example.

## Mental model

```
                     ┌──────────────────── OnboardingFlow (root router) ───────────────────┐
 deep link ─► App ──►│ splash → welcome → signUpOptions → emailSignUp → emailVerification  │
                     │        ↘ (authenticated)                    ↓                       │
                     │          home ◄─ enableNotifications ← enableMic ← subscription ←   │
                     │           │                                       weAreHere ←       │
                     │           │                                       whatBringsYou ←   │
                     │           │                                       termsPrivacy      │
                     │  ┌────────┼────────┬──────────────┬───────────┐                     │
                     │  ▼        ▼        ▼              ▼           ▼                     │
                     │ settings helpline managingAnxiety samsara    (back → home,          │
                     │                    │               │          + refetchProgress)    │
                     └────────────────────┼───────────────┼────────────────────────────────┘
                                          │               │
                        MAScreen machine ─┘               └─ FlowScreen machine:
                        home→breathing→journaling→                voice-input → feelings-before
                        garden→affirmations→littleLights           → feelings-after → care-link
                                                                   → quote
```

## Check your understanding

1. Explain `isInAuthFlowRef` to someone who has never seen this code: what user-visible bug
   does it prevent, and why can't `isAuthenticated` alone tell you the same thing?
2. Why is `ResetPassword` a `Modal` in `App.tsx` rather than a state in `OnboardingFlow`'s
   machine?
3. What breaks if you delete `key={currentStep}` from the animated wrapper? What breaks if you
   delete `refetchProgress()` from `handleBack`?
4. Describe the sequence that makes `emailVerificationCompleted` a *signal* rather than a
   *state*, and what `onEmailVerificationHandled` is for.
5. What are two concrete features you'd have to build by hand here that a navigation library
   would give you?

## Exercise

Add a state to a machine, by hand. In `ManagingAnxietyFlow.tsx`, add `"breathingIntro"` to the
`MAScreen` union, render an existing simple component for it in the `switch` (reuse
`BreathingStart` for now), and wire the home card's breathing action to go
`home → breathingIntro → breathingStart`. Then add the reverse transition wherever this file
handles going back. Write down which files you had to touch and why the compiler helped you
find one of them.

---

# Module 7 — Async JavaScript from first principles

## In plain English

JavaScript runs your code on **one** thread. It cannot do two things at once. What it *can* do
is start something slow (a network request, a timer, reading a file), hand it to the operating
system, and get told later when it's done. "Asynchronous" means exactly that: *I will continue
this later, and meanwhile other code runs.*

Almost every hard bug in this repository is a consequence of "later" — because "later" means
the world may have changed.

## The proper terms

- **Synchronous** — runs to completion before the next line.
- **Asynchronous** — starts now, completes later via a callback.
- **Event loop** — the loop that takes the next completed job off a queue and runs it.
- **Callback** — a function passed in, to be called on completion.
- **Promise** — an object representing a future value, with `.then`/`.catch`.
- **`async`/`await`** — syntax that lets you write promise chains as if they were sequential.
- **Microtask vs macrotask** — promise callbacks run before timers, at each loop turn.
- **Race condition** — the outcome depends on which of two "laters" arrives first.
- **Cancellation** — stopping work whose result is no longer wanted.
- **Fire-and-forget** — starting async work and not awaiting it.
- **Debounce** — wait for quiet before acting. **Throttle** — act at most every N ms.
- **Idempotent** — calling it twice has the same effect as calling it once.

## Why it exists

There's only one UI thread. If `readAsStringAsync` blocked until the file was read, the app
would freeze for that duration — dropped frames, unresponsive taps. Async is the price of a
responsive UI on one thread.

And it's genuinely a *price*. The whole "GUIDED BREATHING" and "PUSH-TO-TALK" machinery in
`samsaraRealtimeService.ts` is, at heart, bookkeeping to survive the fact that events arrive
in an order you don't control.

## Where it lives

Nearly everywhere, but the best study sites:

- `apps/mobile/src/services/samsara/samsaraRealtimeService.ts` — `waitFor`, `completeSession`,
  `handleReadyConfirmation`, `immediateCutoff`, `scheduleSilenceNudge`.
- `apps/mobile/src/services/samsara/breathingController.ts` — `tick`, `generation`,
  `preloadPromise`.
- `apps/mobile/src/services/samsara/sessionPersistence.ts` — debounced writes.
- `apps/cloud/supabase/functions/_shared/retry.ts` — exponential backoff.
- `apps/mobile/src/services/hooks/useUser.ts` — async fetch into React state.

## How it works

### The event loop, concretely

```
[ call stack ]  ← runs one thing at a time
[ microtasks ]  ← resolved promises          (drained fully each turn)
[ macrotasks  ]  ← setTimeout, I/O completion, native events
```

When `handleMessage` is called for an incoming WebSocket frame, it runs to completion before
*any* other message is handled. So the switch in `handleMessage` is atomic with respect to
other socket events — but the moment it `await`s something, that guarantee is gone. This is
why `handleReadyConfirmation` is written the way it is (below).

### Promises and `await`

```ts
const { data: tokenData, error: tokenError } =
  await supabase.functions.invoke("samsara-realtime-token", { body: {} });
```

`await` means: suspend this function, let the event loop run other work, resume here when the
promise settles. Everything after the `await` runs in a *different turn* of the loop — and
possibly seconds later. Hence, all through this repo, the re-check pattern:

```ts
// A disconnect, session end or hard cutoff landed while we waited.
if (!this.pendingBreathingGreeting || !this.isConnected) return;
```

**Rule to internalise: after every `await`, your assumptions may be stale. Re-check them.**

### Polling as a primitive: `waitFor`

There is no event for "the audio finished playing" in the buffered path, so the code polls:

```ts
private async waitFor(predicate: () => boolean, timeoutMs: number): Promise<boolean> {
  let waited = 0;
  while (waited < timeoutMs) {
    if (predicate()) return true;
    if (!this.isConnected || !this.pendingBreathingGreeting) return false;  // bail out
    await new Promise((resolve) => setTimeout(resolve, 100));
    waited += 100;
  }
  return predicate();
}
```

Three lessons in twelve lines:
1. `new Promise(res => setTimeout(res, 100))` is the idiomatic "sleep".
2. Every wait is **bounded** (`timeoutMs`) — an unbounded wait is a hang.
3. It bails early if the world changed — cooperative **cancellation**, because JS cannot kill
   a running function from outside.

Its caller shows why the timeout matters:

```ts
const startedSpeaking = await this.waitFor(() => this.isPlayingAudio, GREETING_START_TIMEOUT_MS);
if (startedSpeaking) {
  await this.waitFor(() => !this.isPlayingAudio, GREETING_MAX_SPEECH_MS);
  await new Promise((resolve) => setTimeout(resolve, 250));
}
...
this.handleReadyConfirmation();
```

Comment in the code: *"a slow or dropped response delays the program, it never strands the user
on a dead screen after they have already tapped."* That's the design rule — **degrade, don't
hang**.

### Timers as state: `setTimeout` handles

```ts
private silenceNudgeTimer: ReturnType<typeof setTimeout> | null = null;
```

`setTimeout` returns a **handle**; keeping it is what lets you cancel it. The pattern appears
dozens of times:

```ts
private clearSilenceNudge() {
  if (this.silenceNudgeTimer) { clearTimeout(this.silenceNudgeTimer); this.silenceNudgeTimer = null; }
}
private scheduleSilenceNudge() {
  this.clearSilenceNudge();          // ← always clear before arming: never two timers
  if (!this.isConnected || this.isSessionEnding) return;
  if (this.deterministicBreathing) return;
  if (this.sessionPhase === "breathe") return;
  if (this.consecutiveSilenceNudges >= MAX_CONSECUTIVE_SILENCE_NUDGES) return;
  this.silenceNudgeTimer = setTimeout(() => {
    this.silenceNudgeTimer = null;
    if (!this.isConnected || this.isSessionEnding) return;      // re-check at FIRE time
    if (this.deterministicBreathing || this.isUserSpeaking) return;
    if (this.hasActiveResponse) return;
    ...send the nudge...
  }, SILENCE_NUDGE_MS);
}
```

Look at the two families of checks: **arm-time** guards (should I even schedule this?) and
**fire-time** guards (is this still appropriate 22 seconds later?). A timer callback is a
message from the past; it must re-validate the present. Forget the fire-time checks and
Samsara talks over the user.

Also note `consecutiveSilenceNudges` — a **bounded retry**. Unbounded nudging would nag
forever; the counter resets in `beginUserTurn` when the user speaks.

### Race conditions, three real ones

**(a) Stop racing start.** In `handleReadyConfirmation`:

```ts
// interruptAI() ends in a GLOBAL ExpoPlayAudioStream.stopSound(), which is not scoped to a
// turnId: if it is left un-awaited it races the controller and can land AFTER the "ready"
// clip is queued, silencing the first cue.
await this.interruptAI().catch(() => {});
if (!this.deterministicBreathing) return;   // a stop landed while we awaited
await breathingController.start(...)
```

Two native calls, no ordering guarantee between them unless you `await`. The symptom was a
*silent* first breathing cue — the orb animating to nothing. The fix costs milliseconds.

**(b) Concurrent loads doing the same work.** `breathingController.preloadClips`:

```ts
if (this.allClipsLoaded()) return;
if (this.preloadPromise) return this.preloadPromise;   // ← dedupe: return the SAME promise
this.preloadPromise = (async () => { ...read 11 WAV files... })()
  .finally(() => { this.preloadPromise = null; });
return this.preloadPromise;
```

Two callers ("Are you ready?" warm-up and `start()`) would otherwise read the same eleven
files twice. Returning the in-flight promise is the standard fix.

**(c) Work finishing after it became irrelevant.** The **generation counter**:

```ts
const gen = this.generation;
... await asset.downloadAsync(); ...
if (gen !== this.generation) return;   // a stop ran mid-load — abort, don't store stale clips
```

`stop()` and `finish()` do `this.generation++`. Any async work that started before then
notices it belongs to a previous generation and discards its result. This is the same idea as
an `AbortController`, hand-rolled — and it's the single most transferable trick in this file.

### Fire-and-forget, deliberately

```ts
breathingController.preloadClips().catch(() => {});
void this.applyLiveSoundConfig();
Haptics.impactAsync(...).catch(() => {});
AsyncStorage.setItem(KEY, JSON.stringify(data)).catch(() => {});
```

Each says: *start this, don't wait, and don't crash if it fails.* The `.catch(() => {})` is
not laziness — an unhandled promise rejection is a real error path. And `void` is an explicit
marker meaning "yes, I know this returns a promise and I'm intentionally not awaiting it".

Compare with `sessionPersistence.saveSession`, which is fire-and-forget **plus debounce**:

```ts
saveSession(data) {
  this.pendingData = { ...data, lastUpdatedAt: Date.now() };
  if (this.saveTimeout) clearTimeout(this.saveTimeout);
  this.saveTimeout = setTimeout(() => this.flushSave(), SAVE_DEBOUNCE_MS);
}
private async flushSave() {
  if (!this.pendingData || this.isSaving) return;    // ← a mutex: never two writes at once
  const dataToSave = this.pendingData; this.pendingData = null; this.isSaving = true;
  try { await AsyncStorage.setItem(...) } finally {
    this.isSaving = false;
    if (this.pendingData) this.flushSave();          // ← something arrived while writing
  }
}
```

That's debounce + a one-slot queue + a re-entrancy guard, in 15 lines, so that saving state
never competes with realtime audio for the JS thread.

### Retry with exponential backoff (server side)

`apps/cloud/supabase/functions/_shared/retry.ts`:

```ts
let delay = config.initialDelayMs * Math.pow(config.backoffMultiplier, attempt);
delay = Math.min(delay, config.maxDelayMs);
if (config.jitter) { const j = delay * 0.25; delay = delay + Math.random()*j*2 - j; }
```

1 s, 2 s, 4 s… capped, ±25% **jitter**. Jitter exists because if a thousand clients all retry
at exactly 1 s you've built a synchronised stampede (a "thundering herd") against a service
that is already struggling. Only some errors are retried (`isRetryable`: 429/5xx, ECONNRESET,
"rate limit") — retrying a 400 just wastes everyone's time.

## Under the abstraction

- **`setTimeout(fn, 100)` does not mean "in 100 ms".** It means "no sooner than 100 ms, once
  the thread is free". If JS is busy upsampling a 10-second audio clip, your timer fires late.
  That is exactly why `breathingController` pre-converts clips at preload time rather than
  during a phase — and why the comment in `tick` says the timer is armed *before* playback is
  kicked off:

  ```ts
  this.timer = setTimeout(this.tick, step.ms);       // arm FIRST
  if (step.clip) this.playClip(step.clip, ...);      // then do the slow thing
  ```

- **A promise is not a thread.** Nothing runs in parallel. `await` just parks a continuation.
- **You cannot cancel a promise.** Hence cooperative patterns: flags, generation counters,
  bailing after `await`.
- **`async` functions always return a promise**, and a throw inside becomes a rejection. An
  un-awaited, un-caught rejection is silent in some environments and a crash in others — which
  is why every fire-and-forget here has `.catch()`.

## Vocabulary check

- **"arm the timer"** — call `setTimeout` and store the handle, so the callback will fire later
  unless cancelled. In `breathingController.tick`, "arm the next step's timer before kicking
  off playback" means the phase clock is independent of how long the audio call takes.
- **"hard cutoff"** (`immediateCutoff`) — synchronously flip all the gate flags, fire the
  native stop calls without awaiting, and close the socket, *before* the slower async
  `cleanup()` runs. So pressing X silences Samsara instantly instead of "soon".
- **"race condition"** here concretely means, e.g.: a global `stopSound()` you didn't await
  arriving after the first breathing clip was enqueued, silencing it.
- **"dedupe"** — return the in-flight promise instead of starting a second identical job.
- **"drop the gate"** — set `awaitingReadyConfirmation = false` so a later "yes"-shaped word
  can't start breathing out of context.
- **"idempotent"** — `stopBreathingVisual()` and `cleanup()` are safe to call twice; every step
  is guarded by `if (x) { ...; x = null; }`.

## Mental model

```
 EVENT SOURCES                  EVENT LOOP (one thread)              STATE
 ─────────────                  ──────────────────────               ─────
 WebSocket frame  ─────┐
 timer expiry     ─────┤
 native audio cb  ─────┼──► [ queue ] ──► run ONE handler to         flags: isConnected,
 touch event      ─────┤                  completion (or to its      isUserSpeaking,
 promise resolved ─────┘                  next await)                deterministicBreathing,
                                                │                    hasActiveResponse,
                          after every await ────┴─► RE-CHECK STATE   generation
```

## Check your understanding

1. Explain, in terms of the event loop, why `handleMessage` can assume no other WebSocket
   message interleaves with it — and exactly where that assumption stops holding.
2. `scheduleSilenceNudge` checks `isConnected` twice: once when arming and once when firing.
   Why isn't once enough? Give a concrete 22-second story.
3. Describe the bug that the `generation` counter in `breathingController` prevents. What would
   the user hear if it were removed?
4. Why does `preloadClips` return the existing `preloadPromise` instead of just letting both
   callers run? What resource is being protected?
5. Why does `retry.ts` add jitter? What failure mode does it prevent, and would jitter matter
   for a single-user app?
6. Explain the difference between `await this.interruptAI()` and `void this.interruptAI()` in
   terms of what the user hears.

## Exercise

By hand, in `samsaraRealtimeService.ts`: add a bounded wait, following the existing style.
Give the class a new private static `HELPLINE_SETTLE_MS = 400`, and in `completeSession`,
replace the hard-coded `await new Promise((resolve) => setTimeout(resolve, 500));` "extra
buffer" with a call that uses your new constant instead. Then, in writing: identify one other
place in the file where a fixed sleep is used where a `waitFor` predicate would be more
correct, and say what predicate you'd use.

---

# Module 8 — Services, singletons, and the observer pattern

## In plain English

Some things in an app are not screens and must outlive screens: the auth session, the voice
connection, the network monitor. This app puts each of those in a class, creates exactly one
instance, and lets screens subscribe to it.

## The proper terms

- **Singleton** — exactly one instance for the whole app.
- **Service layer** — non-UI code owning a domain (auth, api, notifications).
- **Observer / publish–subscribe** — an object keeps a set of listeners and notifies them on
  change; listeners get an unsubscribe function back.
- **Encapsulation** — private internals, a narrow public API.
- **Adapter** — wrapping a foreign interface in the shape you need.
- **Barrel file** — an `index.ts` re-exporting a folder's public surface.
- **Abstract base class** / **template method** — shared behaviour with holes for subclasses.

## Why it exists

React components are ephemeral — they unmount whenever you navigate. A WebSocket to OpenAI or
an auth session cannot be. So the durable state lives outside React and is *projected into*
React via subscriptions.

Delete the service layer and this happens: every screen talks to Supabase directly, error
mapping is copy-pasted, two screens each open their own realtime session, and signing out
leaves stale data on screen.

## Where it lives

| Service | File | Shape |
| --- | --- | --- |
| Auth | `services/auth/authService.ts` | class + `export const authService = new AuthService()` |
| Voice | `services/samsara/samsaraRealtimeService.ts` | same pattern |
| Breathing | `services/samsara/breathingController.ts` | same pattern |
| Text chat | `services/samsara/samsaraTextService.ts` | same pattern |
| Session persistence | `services/samsara/sessionPersistence.ts` | same pattern |
| Network | `services/core/networkMonitor.ts` | same pattern |
| Observability | `services/core/observability.ts` | same pattern |
| API | `services/api/client.ts` | a plain object of namespaced functions |
| Base class | `services/core/baseService.ts` | `abstract class BaseService` |
| Hooks (the bridge) | `services/auth/useAuth.ts`, `services/samsara/useSamsaraRealtime.ts` | React ↔ service |

## How it works

### Observer, written out

`authService` keeps a `Set` of listeners:

```ts
private state: AuthState = INITIAL_AUTH_STATE;
private listeners: Set<AuthStateListener> = new Set();

subscribe(listener: AuthStateListener): () => void {
  this.listeners.add(listener);
  listener(this.state);                      // ① push current state immediately
  return () => { this.listeners.delete(listener); };   // ② unsubscribe
}

private updateState(partial: Partial<AuthState>): void {
  this.state = { ...this.state, ...partial };          // ③ replace, don't mutate
  this.listeners.forEach((l) => {
    try { l(this.state); } catch (e) { logger.error("updateState", "Listener error", e); }
  });                                                  // ④ one bad listener can't break others
}
```

Four decisions worth naming:
① **Immediate emit** on subscribe — a late subscriber isn't blind until the next change.
② **Returning the unsubscribe function** — the subscriber can't forget *how* to detach, and it
composes perfectly with React (`useEffect(() => authService.subscribe(setState), [])`).
③ **Immutable update** — a fresh object each time, so React sees a new reference and re-renders.
Mutating `this.state.user = x` would change nothing on screen.
④ **Try/catch per listener** — isolation.

`useAuth` is then almost nothing:

```ts
const [state, setState] = useState<AuthState>(INITIAL_AUTH_STATE);
useEffect(() => authService.subscribe((newState) => setState(newState)), []);
```

(Read the real file; the shape is: subscribe on mount, return the unsubscriber as cleanup.)

### The callback-slot variant

`samsaraRealtimeService` uses a different flavour: a fixed set of **single** callbacks, not a
set of listeners.

```ts
setCallbacks(callbacks: { onStatusChange?, onTranscriptionUpdate?, onSpeakingChange?,
                          onSessionComplete?, onBreathingActiveChange?,
                          onBreathingPhaseChange?, onSessionPhaseChange? }) { ... }
clearCallbacks() { ...all null... }
```

That is a deliberate constraint: **only one screen may own the voice session at a time**. Two
subscribers would mean two orbs fighting over one microphone. `useSamsaraRealtime` calls
`setCallbacks` on mount and `clearCallbacks` on unmount. Note the optional-call syntax used to
invoke them: `this.onSpeakingChange?.(true)` — no-op if nobody is listening, which is what
makes the service safe to run during teardown.

### Hooks as adapters

`useSamsaraRealtime` is the clearest example of the pattern "translate service events into
React state":

```ts
onBreathingPhaseChange: (breathingPhase, breathingPattern, durationMs) => {
  setState((prev) => ({
    ...prev,
    breathingPhase, breathingPattern,
    breathingCount: 0,
    breathingTotal: breathingPhase && breathingPattern
      ? BREATHING_PHASE_TOTALS[breathingPattern][breathingPhase] : 0,
    breathingPhaseDurationMs: durationMs ?? 0,
  }));
},
```

The service knows nothing about React. The hook knows nothing about WebSockets. The screen
knows nothing about either. Each layer is independently understandable — that's the payoff.

### The API object: a different shape for a different job

`services/api/client.ts` is not a class, because there's no state to keep:

```ts
async function rpc<T>(functionName: string, params?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(functionName, params);
  if (error) {
    const errorCode = mapSupabaseDatabaseError(error.code || "", error.message);
    throw new AppError(errorCode, error, { functionName, params });
  }
  return data as T;
}

export const api = {
  user: { getProfile, updateProfile, updateContext, updateConsent, updateLastSeen },
  program: { start, completeDay, getProgress },
  episodes: { create, update, end, list, get },
  activities: { start, complete, list, getCompletedForDay },
  journal: { ... }, preferences: { ... }, safetyPlan: { ... },
  exercises: { ... }, garden: { ... },
};
```

Two things generalise here. First, **one funnel**: every RPC goes through `rpc()`, so logging
and error translation exist in exactly one place. Second, **naming translation at the boundary**
— the app speaks `camelCase`, the database speaks `snake_case`, and the conversion happens
here and nowhere else:

```ts
return rpc<Activity>("start_activity", {
  p_activity_type: params.activityType,
  p_context: params.context,
  p_exercise_id: params.exerciseId,
  ...
});
```

### `BaseService`: shared machinery for classes that talk to the DB

`services/core/baseService.ts` is an `abstract class` — it cannot be instantiated, only
extended. It offers `handleError`, `requireAuth`, `executeQuery`, `executeQueryOptional`,
`executeMutation`. It's worth reading as an example of the **template method** idea: the
subclass supplies the query, the base class supplies the try/catch/log/map wrapper.

Note honestly: much of the app now uses `api` + hooks instead, so `BaseService` is partly
vestigial. Recognising dead or half-migrated abstractions is a real engineering skill — the
question to ask is "is this the current path or the previous one?"

### Graceful degradation via `require` in a `try`

`networkMonitor.ts`:

```ts
try { NetInfo = require('@react-native-community/netinfo').default; }
catch { logger.warn('initialize', 'NetInfo not available, network monitoring disabled'); }
```

and later `if (!NetInfo) { this.initialized = true; return; }` — the monitor works in "stub
mode", assuming online. The same defensive shape appears in `App.tsx` for gesture-handler and
in `ManagingAnxietyFlow` for Little Lights. The principle: **a missing optional native module
should cost you one feature, not the app.** `import` is hoisted and static; `require` inside a
`try` is evaluated where it sits, which is what makes this possible.

## Under the abstraction

- **What makes it a singleton?** ES modules are cached: the first `import` evaluates the file,
  every later `import` gets the same exports. `export const authService = new AuthService()`
  therefore constructs once per app run. There is no framework involved.
- **Cost of singletons**: hidden global state, awkward to test (no injection point), and
  construction-order coupling. `authService`'s constructor starting async work on import is
  convenient and also means you can't easily create a second, clean instance in a test.
- **`Set` for listeners** gives you free de-duplication and O(1) delete by identity — which is
  why the unsubscribe closure works.
- **`?.()`** is optional call: only invokes if not null/undefined.

## Vocabulary check

- **"singleton"** — one shared instance; `samsaraRealtimeService` is the app's only voice
  session, so a second screen mounting it would fight the first.
- **"listener" / "callback" / "subscriber"** — same idea, three words. This repo uses
  "listener" for the `Set`-based auth pattern and "callback" for the fixed-slot voice pattern.
- **"barrel"** — `services/index.ts`, `services/auth/index.ts` etc., existing so screens can
  `import { useAuth, useUser, useProgram } from "../../services"`.
- **"clear callbacks"** — detach the screen from the service so a service event arriving during
  teardown can't call `setState` on an unmounted component.

## Mental model

```
   ┌─────────────── React (ephemeral) ───────────────┐
   │  screens ──props/callbacks──► child screens      │
   │     ▲                                            │
   │     │ useState                                   │
   │  hooks: useAuth, useUser, useSamsaraRealtime      │
   └─────▲──────────────────────────┬─────────────────┘
         │ callbacks / listeners     │ method calls
   ┌─────┴──────────────────────────▼─────────────────┐
   │  services (app-lifetime singletons)              │
   │  authService · samsaraRealtimeService            │
   │  breathingController · networkMonitor            │
   │  observability · sessionPersistence               │
   │  api (stateless namespaced functions)            │
   └─────────────────────┬────────────────────────────┘
                         ▼
              supabase client · WebSocket · native modules
```

## Check your understanding

1. Why does `subscribe()` call the listener immediately with the current state? Describe the
   bug if it didn't.
2. `authService.updateState` spreads into a new object instead of mutating. Explain what
   mutating would break, in React terms.
3. Why does the voice service use single callback slots instead of a `Set` of listeners, while
   auth does the opposite? Give a user-visible reason.
4. What exactly makes `authService` a singleton? Which language feature does the work?
5. `api` is a plain object; `authService` is a class instance. What property of each domain
   justifies the difference?
6. Explain the `try { require(...) } catch` idiom and why a top-level `import` couldn't achieve
   the same thing.

## Exercise

Wire an existing service into a screen, by hand. Using `networkMonitor` (already written,
currently unused by UI), add to `SamsaraVoiceInput.tsx` a `useEffect` that subscribes to
network status on mount, stores `isOnline` in local state, and unsubscribes on cleanup. Don't
render anything with it yet. Then write down: what would you do with that state, and why is
`subscribe`'s return value the right thing to put in the cleanup?

---

# Module 9 — Networking: HTTP, REST, RPC

## In plain English

Two programs on different computers exchange messages over the network. The formats and rules
for those messages are a **protocol**. This app uses three: ordinary HTTP request/response,
Server-Sent Events (a one-way stream), and WebSockets (a two-way stream, Module 13).

## The proper terms

- **HTTP** — request/response over TCP: method, URL, headers, body; response has a status code.
- **TLS/HTTPS** — encrypted HTTP.
- **REST** — an API style where URLs are resources and methods are verbs.
- **RPC (remote procedure call)** — an API style where you call a named function on the server.
- **JSON** — the text format for structured data used everywhere here.
- **Status codes** — 2xx ok, 4xx your fault (400 bad request, 401 unauthenticated, 403
  forbidden, 404 missing, 429 too many requests), 5xx server's fault.
- **CORS** — browser rule about cross-origin requests; the reason for those headers in every
  edge function.
- **SSE (Server-Sent Events)** — a long-lived HTTP response streamed as `data: ...` lines.
- **Idempotency**, **timeout**, **retry**, **rate limiting**, **backpressure**.

## Why it exists

The phone has no data and no secrets. Everything durable or privileged is on the other side of
a network call. But networks are slow, lossy, and adversarial — so the code needs timeouts,
retries, error classification, and rate limits.

Remove error classification and every failure looks the same to the user ("something went
wrong") when in fact "you're offline", "your session expired", and "that email is taken" need
three different responses.

## Where it lives

- Client, database calls: `services/api/client.ts` via `supabase.from(...)` and `supabase.rpc(...)`.
- Client, function calls: `supabase.functions.invoke("samsara-realtime-token")` in
  `samsaraRealtimeService.connect()`; `invoke("samsara-chat")` in `samsaraTextService.ts`.
- Client, streaming: `react-native-sse` `EventSource` in `samsaraTextService.ts`.
- Client, raw fetch inside a native SDK: `@react-native-google-signin`.
- Server: `apps/cloud/supabase/functions/*/index.ts` (Deno `serve`).
- Error translation: `services/types/errors.types.ts`.
- Server resilience: `_shared/retry.ts`, `_shared/rate-limiter.ts`, `_shared/request-cache.ts`.

## How it works

### Two different call styles to the same database

**Table query (REST-ish, via PostgREST):**

```ts
const { data, error } = await supabase
  .from("episodes").select("*")
  .order("started_at", { ascending: false })
  .limit(limit);
```

That builder produces a URL like
`GET /rest/v1/episodes?select=*&order=started_at.desc&limit=20`
with headers `apikey: <anon key>` and `Authorization: Bearer <user JWT>`. **PostgREST** turns
the URL into SQL. Filtering happens in Postgres, not on the phone.

**RPC (call a function):**

```ts
return rpc<ProgramProgress>("complete_program_day", { p_day_number: dayNumber });
```

→ `POST /rest/v1/rpc/complete_program_day` with body `{"p_day_number": 5}`. The server runs
the SQL function in `apps/cloud/supabase/migrations/20260206000000_business_logic_functions.sql`.

**When to use which** — and this repo has a clear rule, stated in the header of `client.ts`
("All business logic is on the server side"): reads that are just filtering use `.from()`;
anything that *decides* something uses an RPC. Compare:

- `api.episodes.list()` — a read, `.from()`.
- `api.program.completeDay(n)` — must update `program_progress`, recompute `streak`,
  `longestStreak`, `totalExercisesCompleted`. If the client did that arithmetic, two devices
  could compute conflicting values, and a modified client could set `streak: 9999`. So it's an
  RPC.

That's the general principle: **the client is untrusted, so invariants belong on the server.**

### Calling an edge function

```ts
const { data: tokenData, error: tokenError } =
  await supabase.functions.invoke("samsara-realtime-token", { body: {} });
```

`invoke` is a thin wrapper over `fetch`: `POST https://<project>.supabase.co/functions/v1/samsara-realtime-token`,
with the user's JWT attached automatically, body JSON-encoded. The double error check that
follows is worth copying:

```ts
if (tokenError || tokenData?.error) {
  throw new Error(tokenData?.error || tokenError?.message || "Failed to get token");
}
```

Two error channels exist: **transport** failure (`tokenError` — couldn't reach it, 500) and
**application** failure (a 200 response whose body says `{error: "..."}`). Checking only one is
a common bug.

### Streaming with SSE

`samsara-chat` supports `stream: true` and responds with:

```ts
return new Response(readable, {
  headers: { ...CORS_HEADERS, "Content-Type": "text/event-stream",
             "Cache-Control": "no-cache", Connection: "keep-alive" },
});
```

The body is written incrementally:

```ts
for await (const chunk of result.stream) {
  const text = chunk.text();
  fullResponse += text;
  controller.enqueue(encoder.encode(`data: ${JSON.stringify({ chunk: text })}\n\n`));
}
...
controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true, sessionId, episodeId, sessionComplete })}\n\n`));
```

Concepts on display: an HTTP response doesn't have to be complete before it's sent
(**chunked transfer**); `for await (const x of stream)` iterates an **async iterable**; the
protocol is literally `data: <json>\n\n` per event; and the last event carries metadata the
client needs. The client uses `react-native-sse` because React Native has no browser
`EventSource`.

Why stream at all? **Perceived latency.** First word in ~300 ms instead of a whole paragraph in
3 s. Same reason the voice path streams audio (Module 14).

### Errors: from wire to human

`errors.types.ts` defines the vocabulary once:

```ts
export enum ErrorCode { AUTH_INVALID_CREDENTIALS, ..., NETWORK_OFFLINE, DB_NOT_FOUND, ... }
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  [ErrorCode.AUTH_INVALID_CREDENTIALS]: "Incorrect email or password. Please try again.", ... };
export class AppError extends Error {
  constructor(code, originalError?, context?) { super(ERROR_MESSAGES[code]); ... }
}
```

and translates provider-specific noise into it:

```ts
export function mapSupabaseDatabaseError(code: string, message: string): ErrorCode {
  if (code === 'PGRST116' || message.includes('not found')) return ErrorCode.DB_NOT_FOUND;
  if (code === '23505' || message.includes('duplicate'))     return ErrorCode.DB_DUPLICATE;
  if (code === '23503' || code === '23514')                  return ErrorCode.DB_CONSTRAINT_VIOLATION;
  if (code === '42501' || message.includes('permission denied')) return ErrorCode.DB_PERMISSION_DENIED;
  return ErrorCode.UNKNOWN;
}
```

Those are **PostgreSQL error codes** (`23505` unique violation, `42501` insufficient privilege
— what an RLS denial looks like) and **PostgREST** codes (`PGRST116` = "no rows returned by
`.single()`"). You'll see `PGRST116` handled inline too, where "no row" is legitimate:

```ts
if (error && error.code !== "PGRST116") throw new AppError(ErrorCode.DB_NOT_FOUND, error);
return data || null;         // safetyPlan.get(): "no safety plan yet" is normal
```

There's also a nice severity distinction in `authService`:

```ts
if (errorCode === ErrorCode.UNKNOWN) logger.error("signInWithEmail", "Sign in failed", error);
else logger.warn("signInWithEmail", appError.userMessage);
```

A wrong password is a `warn` — expected, not a defect. An unmapped error is `error` — it means
*we* don't understand something. Don't let expected user errors pollute your alerting.

### Rate limiting, deduplication (server)

`samsara-chat` keeps `rateLimitMap: Map<string, {requests: number[], inFlight: boolean}>`,
allows 15 requests/minute, and rejects concurrent requests from the same session, returning
**429** with a soft fallback message so the user still sees something kind:

```ts
return new Response(JSON.stringify({ error: "Too many requests", response: FALLBACK_RESPONSE, sessionId }),
  { status: 429, headers: ... });
```

Note the honest limitation, documented in `CLAUDE.md`: edge functions keep state in an
in-memory `Map`, which is **per instance**. Scale to three instances and your "15/min" is
effectively 45/min. Correct fixes are Redis or a Postgres table. Knowing the limitation is the
point.

## Under the abstraction

- **What `fetch` really does**: DNS lookup → TCP connect → TLS handshake → send request bytes →
  read response bytes → parse. Each stage can fail differently and each has its own timeout.
- **`.from("x").select()` does not run on the phone.** It builds a URL. All the filtering,
  ordering and RLS enforcement happen in Postgres.
- **`await supabase.rpc(...)` returns `{ data, error }`, it does not throw.** Supabase chose
  Go-style returns; that's why `rpc()` in `client.ts` converts to a throw, so callers can use
  ordinary try/catch.
- **CORS**: those `Access-Control-Allow-*` headers and the `OPTIONS` branch in every function
  exist for *browser* callers. A React Native app isn't subject to CORS — but the same function
  may be called from a browser during development, so the headers stay.

## Vocabulary check

- **"invoke"** — POST to an edge function through the Supabase client, with auth attached.
- **"RPC"** in this repo — a Postgres function called by name, with `p_`-prefixed arguments.
- **"stream"** — send a response in pieces so the client can start using it early.
- **"fallback response"** — a canned, kind reply used when the AI call fails, so the user is
  never left with nothing (`FALLBACK_RESPONSE`, `FALLBACK_RESPONSES` in `samsaraTextService`).
- **"429"** — you're calling too often; back off.

## Mental model

```
 phone                                    Supabase                        third party
 ─────                                    ────────                        ───────────
 api.episodes.list() ──GET /rest/v1/episodes?…──► PostgREST ──SQL──► Postgres (RLS)
 api.program.completeDay(5) ──POST /rest/v1/rpc/complete_program_day──► plpgsql function
 supabase.functions.invoke("samsara-chat") ──POST /functions/v1/…──► Deno ──► Gemini
                                    ◄── SSE: data:{chunk} … data:{done}
 supabase.functions.invoke("samsara-realtime-token") ─► Deno ─► OpenAI (mint token)
                                    ◄── { token, model }
 new WebSocket("wss://api.openai.com/v1/realtime?model=…") ─────────────► OpenAI (Module 13)
```

## Check your understanding

1. `api.episodes.list()` uses `.from()`; `api.program.completeDay()` uses an RPC. State the
   rule that decides, and explain what a malicious client could do if `completeDay` were a
   plain table update.
2. Why does the token request check both `tokenError` and `tokenData?.error`? Construct a
   scenario for each.
3. Explain `if (error && error.code !== "PGRST116")` in `safetyPlan.get()`. What is PGRST116,
   and why isn't it an error here?
4. Why is a wrong password logged at `warn` and an unmapped error at `error`? What does that
   distinction buy you in production?
5. The rate limiter lives in a `Map` in the function's memory. Describe precisely how it fails
   under load, and name one correct fix.
6. What does streaming actually improve? Is the total time faster?

## Exercise

By hand, add one API method following the existing conventions. In `services/api/client.ts`,
inside `api.journal`, add:

```ts
/** Delete a journal entry */
async remove(entryId: string): Promise<void> { /* use rpc(...) */ }
```

calling a (hypothetical) `delete_journal_entry` RPC with the right `p_`-prefixed parameter
name, in the same style as its neighbours. Then answer in writing: why should this be an RPC
rather than `supabase.from("journal_entries").delete()`, and which existing SQL file would you
have to change to make your method actually work?

---

# Module 10 — Authentication and sessions

## In plain English

Authentication is proving who you are. A **session** is the app remembering that proof so you
don't log in on every screen. The proof is a signed piece of text (a token) that the app
attaches to every request; the server can verify it wasn't forged without looking anything up.

## The proper terms

- **Authentication** (who are you) vs **authorization** (what may you do).
- **JWT (JSON Web Token)** — `header.payload.signature`, base64url-encoded, signed by the
  server. Contains claims like `sub` (the user id) and `exp` (expiry).
- **Access token** — short-lived (here `jwt_expiry = 3600` — one hour, see
  `apps/cloud/supabase/config.toml`).
- **Refresh token** — long-lived, exchanged for a new access token. `enable_refresh_token_rotation = true`.
- **Bearer token** — sent as `Authorization: Bearer <jwt>`.
- **OAuth 2.0 / OIDC** — delegated sign-in; you get an **ID token** from Google.
- **PKCE** — the code-exchange flow safe for public clients (no client secret).
- **Deep link / custom URL scheme** — `steadyself://auth/callback`.
- **Keychain / Keystore** — OS-encrypted storage for secrets.
- **RLS (row-level security)** — Postgres enforcing per-row access (Module 11).

## Why it exists

Without sessions, users log in constantly. Without token expiry, a stolen token is valid
forever. Without secure storage, any app that can read your files reads the token. Without
RLS, a valid token for *any* user could read *everyone's* journal entries.

## Where it lives

| Concern | File |
| --- | --- |
| Client creation + storage adapter | `apps/mobile/lib/supabase.ts` |
| URL/key resolution + prod validation | `apps/mobile/constants/supabase.ts` |
| Auth operations + state machine | `src/services/auth/authService.ts` |
| React binding | `src/services/auth/useAuth.ts` |
| Google native sign-in, deep links | `src/services/auth/oauth.ts` |
| Input validation | `src/services/auth/validators.ts` |
| Server-side auth config | `apps/cloud/supabase/config.toml` (`[auth]`) |
| Profile bootstrap | `migrations/20260206000001_auth_trigger.sql` |
| Reading identity server-side | `functions/_shared/supabase-client.ts` |

## How it works

### Where tokens are stored, and why it's complicated

```ts
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: getSecureAuthStorage(),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
```

- `persistSession: true` — write the session somewhere so it survives app restarts.
- `storage` — *where*. The header comment states the choice: expo-secure-store (iOS Keychain /
  Android encrypted SharedPreferences) rather than AsyncStorage, which is a plain unencrypted
  file.
- `detectSessionInUrl: false` — that's browser behaviour (reading tokens from `window.location`);
  meaningless here, and this app handles the URL itself in `oauth.ts`.
- `autoRefreshToken: true` — a background timer swaps the refresh token for a new access token
  before expiry.

Then a genuinely instructive piece of engineering: **SecureStore has a ~2048-byte limit per
value, and a Supabase session (two JWTs plus user metadata) can exceed it.** So the adapter
implements chunking:

```ts
const CHUNK_SIZE = 1800;                       // leave room for overhead
setItem: async (key, value) => {
  // 1. delete any previous chunks and any previous non-chunked value
  // 2. if (value.length <= CHUNK_SIZE) store it directly
  // 3. else split into chunks, store key_0..key_n, then store key_chunks = n
}
getItem: async (key) => {
  const chunkCountStr = await SecureStore.getItemAsync(`${key}_chunks`);
  if (chunkCountStr) { /* read key_0..key_n, bail to null if ANY is missing, join */ }
  return await SecureStore.getItemAsync(key);   // non-chunked path
}
```

Three sub-lessons:
1. **Cleanup before write.** Writing 2 chunks over an old 5-chunk value would leave `key_2..key_4`
   behind; a later read of `key_chunks = 2` would silently ignore them — but if the count file
   ever mismatched you'd reassemble garbage. Deleting first is what keeps this consistent.
2. **Partial data is invalid data.** `if (chunk === null) return null;` — better to be logged out
   than to hand a corrupt JWT to the client.
3. **Fallback storage.** Every operation is wrapped in try/catch falling back to an in-memory
   object, so on web or a dev build without SecureStore the app still runs (session lost on
   restart, but nothing crashes).

And the foreground refresh hook:

```ts
AppState.addEventListener("change", (state) => {
  if (state === "active") supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
```

Why: a timer that fires while the app is suspended is unreliable, and refreshing while
backgrounded is pointless. Stop when hidden, resume (and immediately refresh if stale) when
shown.

### The auth state machine

`authService` holds:

```ts
export interface AuthState { status: 'loading'|'authenticated'|'unauthenticated'|'error';
  user: User | null; session: Session | null; error: string | null; isLoading: boolean; }
```

`initialize()` runs once (guarded by `this.initialized`): `getSession()` reads storage → sets
`authenticated`/`unauthenticated` → then subscribes to Supabase's own event stream:

```ts
supabase.auth.onAuthStateChange(this.handleAuthChange.bind(this));
```

`.bind(this)` matters: passing `this.handleAuthChange` bare would lose `this`. It's a JS
fundamental worth internalising — a method is just a function; `this` is decided by *how it's
called*, not where it's defined.

`handleAuthChange` maps provider events onto app state:

```ts
case "SIGNED_IN": case "TOKEN_REFRESHED":
  this.updateState({ status: "authenticated", user: session?.user ?? null, session, ... });
  if (session?.user) identifyUser(session.user.id, { createdAt: session.user.created_at });
  break;
case "SIGNED_OUT": this.updateState({ status: "unauthenticated", user: null, session: null, ... });
  resetUser(); break;
case "USER_UPDATED": ...
case "PASSWORD_RECOVERY": /* the reset link signs them in */ ...
```

Note the privacy decision in the analytics call, spelled out in a comment: only the user id
and creation date go to Amplitude — *"email and displayName intentionally excluded for
privacy"*. For a mental-health app that is not a minor detail; it's the kind of choice you
should be able to defend in a review.

And `signOut` is defensive:

```ts
async signOut(): Promise<void> {
  clearUserProfileCache();                       // ① local cache first
  try { await supabase.auth.signOut(); track("Auth_SignOut_Completed"); }
  catch (error) {
    this.updateState({ status: "unauthenticated", user: null, session: null, ... });  // ② force local
    track("Auth_SignOut_Completed");
  }
}
```

If the network call fails, the user is still signed out **locally**. Getting this backwards —
refusing to sign out because the server is unreachable — is a real bug pattern, and here it
would mean a user unable to hide their data on a borrowed phone.

### Two email flows

**Sign up** (`signUpWithEmail`): validate locally first (`validateSignUpForm`) so an obviously
bad password never costs a round trip; then

```ts
await supabase.auth.signUp({ email: email.trim(), password,
  options: { data: { display_name: displayName },
             emailRedirectTo: "steadyself://auth/callback" } });
const requiresEmailVerification = !authData.session;
```

That last line is the interesting inference: with email confirmation enabled
(`enable_confirmations = true` in `config.toml`), signup returns a user but **no session** —
so "no session" *means* "check your email". `options.data` becomes `raw_user_meta_data` in
Postgres, which the trigger reads (below).

**Password reset**: `resetPasswordForEmail(email, { redirectTo: "steadyself://auth/reset-password" })`,
then the deep link arrives, `PASSWORD_RECOVERY` fires, `App.tsx` shows the modal, and
`updatePassword` calls `supabase.auth.updateUser({ password })`.

### Google sign-in: the native ID-token flow

`oauth.ts` does **not** open a browser for Google. It uses the native SDK:

```ts
GoogleSignin.configure({ webClientId, scopes: ["profile","email"], offlineAccess: true, iosClientId });
await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
const response = await GoogleSignin.signIn();
const idToken = response.data.idToken;
await supabase.auth.signInWithIdToken({ provider: "google", token: idToken });
```

What's happening underneath: Google's SDK shows the system account picker, and returns a
**signed JWT asserting "Google says this is user X with email Y"**. Supabase verifies that
signature against Google's public keys and against the configured client ids, then issues *its
own* session. No password ever passes through your app, and no browser round-trip is needed —
faster and less spoofable than the redirect flow. Note `webClientId` is required even on iOS,
because that's the audience Supabase expects in the token.

Errors are mapped from SDK codes to human strings — `SIGN_IN_CANCELLED` becomes
`"Sign in cancelled"`, which `OnboardingFlow` then treats as "not an error, show nothing":

```ts
} else if (result.error !== "Sign in cancelled") { Alert.alert("Sign In Failed", ...); }
```

Cancelling is a normal user action, not a failure. Small thing, big difference in feel.

### Deep-link security

```ts
const VALID_URL_SCHEMES = ["steadyself://", "exp://"] as const;
function isValidAuthUrl(url: string): boolean {
  const hasValidScheme = VALID_URL_SCHEMES.some((s) => url.toLowerCase().startsWith(s));
  if (!hasValidScheme) return false;
  const hasValidPath = url.includes("auth/callback") || url.includes("auth/reset-password");
  if (!hasValidPath) return false;
  return true;
}
```

**Why this exists:** any app can fire a URL at your scheme, and any web page can link to it.
Without validation you'd be feeding attacker-controlled strings into `setSession`. This is
**input validation at a trust boundary** — the same discipline as validating an HTTP body.

Then the callback handles both token-delivery styles:

```ts
const hashIndex = url.indexOf("#");             // implicit flow: tokens in the fragment
if (hashIndex !== -1) { new URLSearchParams(url.substring(hashIndex + 1)).forEach(...) }
if (parsed.queryParams) { ... }                  // PKCE: ?code=...

if (params.access_token) await supabase.auth.setSession({ access_token, refresh_token });
if (params.code)         await supabase.auth.exchangeCodeForSession(params.code);
```

Fragments (`#...`) historically exist because browsers never send them to servers — a
privacy-motivated design detail that survives into mobile deep links.

Also note the pragmatic `checkIfNewUser()`: it compares `user.created_at` to now with a
10-second window to decide whether OAuth just created the account. It's a **heuristic**, and
you should be able to say why (there's no "isNewUser" flag in the session) and where it could
be wrong (a very slow network could push you past 10 s, and an existing user would be routed
into onboarding).

### Server side: identity from the token

`functions/_shared/supabase-client.ts`:

```ts
export function getUserIdFromAuth(authHeader?: string): string | null {
  const token = authHeader.replace("Bearer ", "");
  const payload = JSON.parse(atob(token.split(".")[1]));   // ← decode only, NOT verify
  return payload.sub || null;
}
```

Read that comment carefully, because it is an important distinction: this **decodes** the JWT;
it does not **verify** the signature. Anyone could hand-craft a token with any `sub`. It is
acceptable *only* because of what it's used for here — attributing analytics/episode rows —
and because the `createSupabaseClient()` next door uses the **service role key**, which
bypasses RLS entirely. Treating a decoded-but-unverified claim as identity for anything
privileged would be a genuine vulnerability. A stricter version calls
`supabase.auth.getUser(token)` and lets Supabase verify. Being able to spot this pattern is
exactly the skill this module is for.

### Profile bootstrap via a database trigger

```sql
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.users (id, email, display_name, auth_provider) VALUES (
    NEW.id, NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'full_name'),
    COALESCE(NEW.raw_app_meta_data->>'provider', 'email'));
  INSERT INTO public.user_preferences (user_id) VALUES (NEW.id);
  INSERT INTO public.subscriptions (user_id, tier, status, started_at) VALUES (NEW.id,'free','active',NOW());
  INSERT INTO public.safety_plans (user_id) VALUES (NEW.id);
  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

Every new auth user *automatically* gets a profile, preferences, a free subscription, and an
empty safety plan — atomically, in the same transaction as the signup. The alternative (the
client creating them after signup, which the migration explicitly drops:
`DROP FUNCTION IF EXISTS public.create_user_profile(...)`) fails whenever the app is killed
between the two calls, leaving a user with no profile — an inconsistency you'd then have to
detect and repair forever.

## Under the abstraction

- **A JWT is not encrypted.** Paste one into a decoder and read it. It's *signed*: you can't
  change it without invalidating the signature, but you shouldn't put secrets in it.
- **Why refresh tokens?** So a leaked access token expires in an hour, while the user stays
  logged in for weeks. Rotation (`enable_refresh_token_rotation`) means each refresh issues a
  new refresh token, so a stolen one has a short useful life.
- **What is the anon key?** A JWT with `role: anon`. It identifies the *project*, not a user,
  and grants only what RLS allows anonymously — which is why shipping it in the app is fine by
  design, and why `eas.json` containing it is not a leak. The **service role key** is the
  opposite: it bypasses RLS and must never leave the server.
- **`constants/supabase.ts` fails loudly in production**:

  ```ts
  if (!__DEV__ && !cleanUrl.startsWith("https://")) throw new Error("[Supabase] Production URL must use HTTPS...");
  if (!__DEV__) throw new Error("[Supabase] EXPO_PUBLIC_SUPABASE_URL ... required for production builds.");
  ```

  A production build with missing config crashes at startup rather than silently pointing at
  `127.0.0.1`. **Fail fast on misconfiguration** — a debuggable crash beats a mystery.
- **Android emulator `10.0.2.2`** is the emulator's alias for the host machine's localhost;
  `127.0.0.1` inside the emulator means the emulator itself.

## Vocabulary check

- **"session"** — the `{access_token, refresh_token, user}` object; "signed in" means one exists
  in storage and hasn't expired.
- **"ephemeral token"** (`samsara-realtime-token`) — a short-lived credential for one purpose,
  so the long-lived secret stays on the server. Different from your auth session.
- **"chunking"** — splitting one value across several storage keys because of a size limit, plus
  a count key to reassemble.
- **"bootstrap"** — creating the rows a new user needs before they do anything.
- **"trust boundary"** — the line where data stops being yours and starts being someone else's.
  Deep-link URLs, HTTP bodies and AI transcripts all cross one.

## Mental model

```
 SIGN UP (email)                         SIGN IN (Google)
 ───────────────                         ────────────────
 validators → supabase.auth.signUp       GoogleSignin.signIn() → Google ID token (JWT)
   → no session ⇒ verify email                → supabase.auth.signInWithIdToken
   → mail with steadyself://auth/callback      → Supabase verifies vs Google keys
        │                                           │
        └───────────────► deep link ◄───────────────┘
                              │ isValidAuthUrl (scheme + path)
                              ▼
                 setSession / exchangeCodeForSession
                              │
                 supabase.auth.onAuthStateChange("SIGNED_IN")
                              ▼
   authService.updateState ──► listeners ──► useAuth ──► OnboardingFlow routes
                              │
                 session persisted (SecureStore, chunked)
                              │
       every later request: Authorization: Bearer <access token>
                              ▼
       Postgres: auth.uid() → RLS decides which rows you can touch

 AND, once, at the very beginning:
   INSERT INTO auth.users ──trigger──► users + user_preferences + subscriptions + safety_plans
```

## Check your understanding

1. Why does the SecureStore adapter chunk values, and why does it delete old chunks *before*
   writing new ones? What would a stale-chunk bug look like to a user?
2. Explain `const requiresEmailVerification = !authData.session;`. Why is the absence of a
   session the right signal?
3. Compare the Google native ID-token flow with a browser redirect flow. Name two advantages
   and one thing you now depend on.
4. `getUserIdFromAuth` decodes but does not verify the JWT. Describe an attack this would enable
   if the value were used for authorization, and explain why the current usage is (arguably)
   safe.
5. Why is shipping the anon key in `eas.json` acceptable? What single database feature makes it
   acceptable, and what would happen if that feature were disabled on one table?
6. Argue for the database trigger over client-side profile creation, using a specific failure
   sequence.
7. Why does `signOut` force local state to unauthenticated when the network call fails?

## Exercise

By hand, tighten deep-link validation. In `src/services/auth/oauth.ts`, `isValidAuthUrl`
currently accepts any URL containing `auth/callback` anywhere in the string. Change it so the
path check applies to the part **after** the scheme and host only (hint: `steadyself://auth/callback`
— compare against a small list of exact allowed paths instead of using `includes`). Keep the
existing `__DEV__` warnings. Then write down one URL that the old version accepted and yours
rejects, and explain why that matters.

---

# Module 11 — The database as the source of truth

## In plain English

Postgres isn't a bucket you dump JSON into. It's a program that enforces rules: which columns
must exist, which values are legal, who may read which rows, and what a business operation
means. This app pushes a lot of logic *into* the database on purpose.

## The proper terms

- **Relational database**, **table**, **row**, **column**, **primary key**, **foreign key**.
- **Constraint** — `CHECK`, `NOT NULL`, `UNIQUE`, `REFERENCES`.
- **Index** — a lookup structure making some queries fast.
- **JSONB** — Postgres's binary JSON type: schemaless data inside a schemaful table.
- **Migration** — an ordered, immutable script that evolves the schema.
- **RLS (row-level security)** — per-row access policies, enforced by the database.
- **Stored procedure / function** — code that runs inside the database (`plpgsql`).
- **`SECURITY DEFINER`** — run the function with the *definer's* privileges, not the caller's.
- **Trigger** — a function that fires automatically on insert/update/delete.
- **Transaction / atomicity** — all of it happens, or none of it.
- **`ON DELETE CASCADE`** — deleting a parent row deletes its children.

## Why it exists

- **RLS** is why a stolen anon key isn't a data breach. The key gets you to the door; the JWT
  says who you are; RLS decides which rows exist for you.
- **Constraints** are why `peak_intensity` can never be 11 — and note `SamsaraFlow` clamps to
  match: `Math.min(10, Math.max(1, 10 - value * 2))`. Client validation is UX; the
  `CHECK (peak_intensity BETWEEN 1 AND 10)` is the *guarantee*.
- **Server-side functions** are why streaks can't be forged and why "complete a day" means the
  same thing on every client version, forever.
- **Migrations** are why the schema on your laptop matches production.

Remove RLS and every user can read every journal entry. Remove the CHECK constraints and your
analytics silently fill with impossible values. Remove migrations and nobody can recreate the
database.

## Where it lives

```
apps/cloud/supabase/migrations/
  20251223040934_initial_schema.sql          tables, indexes, RLS policies
  20260206000000_business_logic_functions.sql  ~20 RPCs (all SECURITY DEFINER)
  20260206000001_auth_trigger.sql            new-user bootstrap
  20260206000002_observability.sql           logs/analytics/metrics/crash tables
  20260206000003_exercise_seed_data.sql      content
  2026031800000{0,1,2}_*.sql                 meditation type, 33-day content, fn rewrites
  2026032010000{0,1,2}_*.sql                 day progression + a schema-cache refresh
  20260325000000_fix_day_progression_calendar.sql
  20260820000000_confidence_garden.sql       newest feature (tables + RPCs)
apps/cloud/supabase/config.toml              local ports, auth rules, storage limits
```

The file names are worth reading as history: `fix_day_progression`, `fix_day_progression`
again, then `fix_day_progression_calendar`. That's a real feature being got right in three
passes — normal, and visible forever because migrations are append-only.

## How it works

### A table, fully annotated

```sql
CREATE TABLE public.episodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ,
  duration_ms INTEGER,
  peak_intensity INTEGER NOT NULL CHECK (peak_intensity BETWEEN 1 AND 10),
  initial_intensity INTEGER CHECK (initial_intensity BETWEEN 1 AND 10),
  final_intensity INTEGER CHECK (final_intensity BETWEEN 1 AND 10),
  intensity_timeline JSONB,
  trigger_tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  time_of_day TEXT NOT NULL CHECK (time_of_day IN ('morning','afternoon','evening','night')),
  interventions JSONB NOT NULL DEFAULT '[]'::jsonb,
  ai_interaction JSONB,
  ...
);
```

- `UUID` primary keys, not auto-incrementing integers: a client can generate one offline, and
  ids leak no information about how many users you have.
- `TIMESTAMPTZ` not `TIMESTAMP` — stores an instant, not a wall-clock reading. For an app that
  computes "did you miss a day?" across time zones, this is the difference between correct and
  subtly wrong.
- `TEXT[]` — a real array column, not a comma-joined string.
- `ON DELETE CASCADE` — delete the user, their episodes vanish. This is how the
  `delete-account` function can be short.
- `CHECK (time_of_day IN (...))` — an enum by constraint. Cheap, readable, and enforced.

### JSONB: the deliberate escape hatch

```sql
program_progress JSONB NOT NULL DEFAULT '{
  "currentDay": 1, "completedDays": [], "startedAt": null, "streak": 0,
  "longestStreak": 0, "totalExercisesCompleted": 0, "favoriteExerciseType": null }'::jsonb,
user_context JSONB NOT NULL DEFAULT '{ "preferredName": null, "voiceTone": "gentle",
  "keyTriggers": [], "effectiveCopingStrategies": [], ... }'::jsonb,
```

**The tradeoff, stated plainly.** JSONB gets you: add a field without a migration; store shapes
that vary. It costs you: no type checking, no constraints, no foreign keys, and drift between
what the DB holds and what TypeScript claims.

You can watch that cost being paid in `OnboardingFlow.tsx`:

```ts
await updateContext({ motivations: options } as Record<string, unknown>);
await updateContext({ micEnabled: allPermissionsGranted } as Record<string, unknown>);
await updateContext({ subscription: { plan, billing, selectedAt } } as Record<string, unknown>);
```

Those `as Record<string, unknown>` casts exist because `motivations`, `micEnabled` and
`subscription` are **not** in the `UserContext` interface in `services/api/client.ts`. The cast
silences the type error. So the database now holds fields your types don't know about — that is
schema drift, live, in your repo. Not a catastrophe; just a debt you should be able to name and
decide about (either add them to the interface, or accept `user_context` as untyped).

Good rule of thumb: **structured, queried, constrained data → columns. Sparse, evolving,
whole-object data → JSONB.** `peak_intensity` is a column because you'll aggregate it;
`intensity_timeline` is JSONB because you only ever read it whole.

### RLS, the security model

```sql
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile"   ON public.users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.users FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can manage own preferences" ON public.user_preferences FOR ALL USING (auth.uid() = user_id);
```

`auth.uid()` is a function returning the `sub` claim from the **verified** JWT on the current
request. `USING` is appended to every query as an invisible `WHERE`. So this:

```ts
supabase.from("users").select("*").single()
```

with no filter at all is safe — Postgres adds `WHERE auth.uid() = id`. That is why
`api.user.getProfile()` can be one line with no `.eq("id", ...)`.

Two things to notice:
- `ENABLE ROW LEVEL SECURITY` without any policy means **deny all**. Forgetting the policy is a
  fail-closed mistake (annoying), while forgetting `ENABLE` is fail-open (dangerous).
- There's no INSERT policy on `users` — because users are only ever created by the trigger,
  which is `SECURITY DEFINER` and therefore not subject to RLS. The security model and the
  bootstrap design fit together.

### `SECURITY DEFINER` functions: the app's write API

Every mutation goes through one of these:

```sql
CREATE OR REPLACE FUNCTION public.update_user_profile(
  p_display_name TEXT DEFAULT NULL, p_timezone TEXT DEFAULT NULL, p_region TEXT DEFAULT NULL)
RETURNS public.users
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE v_user public.users;
BEGIN
  UPDATE public.users SET
    display_name = COALESCE(p_display_name, display_name),
    timezone     = COALESCE(p_timezone, timezone),
    region       = COALESCE(p_region, region),
    updated_at   = NOW()
  WHERE id = auth.uid()
  RETURNING * INTO v_user;
  IF v_user IS NULL THEN RAISE EXCEPTION 'User not found'; END IF;
  RETURN v_user;
END; $$;
```

Five patterns in one function:
1. **`COALESCE(p_x, x)`** = partial update. Omitted parameters leave the column alone — this is
   what makes `api.user.updateProfile({ displayName })` work without wiping `timezone`.
2. **`WHERE id = auth.uid()`** — the caller cannot name a victim. There is no `p_user_id`
   parameter *anywhere* in these functions, by design.
3. **`SECURITY DEFINER`** — the function runs with the privileges of whoever created it, so it
   can touch tables the caller can't reach directly. That is why it must be written carefully:
   it is a deliberate, narrow hole in RLS.
4. **`SET search_path = ''`** — a security hardening. Without it, an attacker who can create a
   schema earlier in the search path could shadow `users` with their own table and hijack the
   function. Fully-qualifying everything (`public.users`) plus an empty search path closes that.
5. **`RETURNS public.users` / `RETURNING *`** — the function hands back the whole updated row,
   so the client needs no second read. Look at `useUser.updateProfile`: it takes the returned
   object straight into state and cache. One round trip.

Then permissions are granted explicitly:

```sql
GRANT EXECUTE ON FUNCTION public.update_user_profile TO authenticated;
```

`authenticated` is a Postgres role Supabase maps a valid JWT to (versus `anon`). Anonymous
callers cannot execute these at all.

### Business logic that must be server-side

`complete_program_day`, `start_program`, `get_program_progress`, `complete_confidence_action`,
`get_daily_confidence_actions`. Read `get_program_progress` and the day-progression migrations
and you'll see why they're SQL: they compare "today" in the user's `timezone` against
`lastActivityAt`, decide whether a day was missed, and possibly reset to Day 1. Doing that on
the client means every device's clock and time zone is part of your correctness argument, and a
user could skip to Day 33 by editing a value.

Also note `get_time_of_day()`:

```sql
hour_now := EXTRACT(HOUR FROM NOW() AT TIME ZONE
  COALESCE((SELECT timezone FROM public.users WHERE id = auth.uid()), 'UTC'));
```

The server computes "is it morning for *this user*" from their stored timezone. Time zones are
one of the two or three genuinely hard things in software; centralising them is the right call.

### Migrations as an append-only log

Filenames are timestamps, so ordering is total and stable. Rules that follow from that:

- **Never edit a migration that has run somewhere.** Write a new one. That's why
  `recreate_exercise_functions`, `fix_start_activity_enum` and `refresh_schema_cache` exist as
  separate files.
- `CREATE OR REPLACE FUNCTION` makes function changes idempotent; `DROP ... IF EXISTS` guards
  removals.
- `20260320100001_refresh_schema_cache.sql` is a genuinely instructive one: PostgREST caches the
  schema, so a new function is invisible over HTTP until the cache reloads. A migration whose
  only job is to poke a cache — the kind of thing you only learn by hitting it.

## Under the abstraction

- **What does `supabase.from("episodes").select("*")` become?** An HTTP GET to PostgREST, which
  builds `SELECT * FROM episodes` and lets Postgres apply RLS using the JWT it was handed. Your
  phone never sees other users' rows because they were never selected.
- **What is an index, physically?** A B-tree keyed on some columns. `idx_users_email` means
  looking up by email is a tree descent instead of a full table scan. Indexes cost write speed
  and disk; that's why you add them for the lookups you actually do
  (`idx_preferences_user`, `idx_safety_plans_user`).
- **What is a transaction?** A function body is one; if `handle_new_user` fails on the third
  insert, the first two roll back and the auth user isn't created either. No half-made users.
- **`plpgsql`** is Postgres's procedural language — variables, `IF`, exceptions — living next to
  the data, which is why it's the cheapest place to enforce multi-row invariants.

## Vocabulary check

- **"RLS"** — invisible `WHERE` clauses derived from your JWT, applied by the database.
- **"RPC"** — one of these `SECURITY DEFINER` functions, called by name from the client.
- **"migration"** — an immutable, timestamped schema change; the log of how the DB got here.
- **"seed data"** — content rows (the 33 days of exercises, the confidence actions) inserted by
  migration rather than typed in by hand.
- **"cascade"** — the delete propagating down foreign keys.
- **"source of truth"** — the one place a value is authoritative. Here: Postgres. Everything on
  the phone (`cachedProfile`, AsyncStorage) is a **cache**, and may be stale.

## Mental model

```
              phone (untrusted)                      Postgres (trusted)
  ──────────────────────────────────      ───────────────────────────────────────────
  api.episodes.list()  ────────────────►  RLS: WHERE auth.uid() = user_id   (READS)
  api.program.completeDay(5) ──RPC────►   SECURITY DEFINER fn
                                            ├ WHERE id = auth.uid()
                                            ├ recompute streak / completedDays
                                            ├ CHECK constraints enforce ranges
                                            └ RETURNING * ──► client state + cache
  supabase.auth.signUp ───────────────►   INSERT auth.users
                                            └─trigger─► users, preferences,
                                                        subscriptions, safety_plans
                                                        (one transaction)
```

## Check your understanding

1. Explain how `supabase.from("users").select("*").single()` returns *your* profile with no
   filter in the query. Which two pieces cooperate?
2. `SamsaraFlow` clamps intensity to 1–10 and the table has `CHECK (... BETWEEN 1 AND 10)`. Are
   both needed? What does each one protect against?
3. Why do none of the RPCs take a `p_user_id` parameter? What would change if one did?
4. Explain `SET search_path = ''` in a `SECURITY DEFINER` function as if to a colleague, and
   describe the attack it prevents.
5. Name three fields in `user_context` that the TypeScript `UserContext` interface doesn't
   declare, find the code that writes them, and propose how you'd resolve the drift.
6. Why must `complete_program_day` be a server function rather than a client-side update? Give
   two independent reasons.
7. What would happen if a table had `ENABLE ROW LEVEL SECURITY` and no policies? What if it had
   policies but you forgot to enable RLS?

## Exercise

Write a migration by hand (do not run it). Create
`apps/cloud/supabase/migrations/20260821000000_add_journal_word_count.sql` that:
1. adds a nullable `word_count INTEGER` column to `public.journal_entries` with a
   `CHECK (word_count >= 0)`;
2. adds a comment on the column in the style of the existing files.
Then write down: (a) why you must not instead edit `20251223040934_initial_schema.sql`, and
(b) which existing SQL function would also need changing before the app could populate the new
column, and why the client can't just write it directly.

---

# Module 12 — Edge functions and server-side secrets

## In plain English

An "edge function" is a small program that runs on someone else's server when an HTTP request
arrives, and stops when it answers. You don't manage a machine. Its main jobs here: hold
secrets, and do things the client must not be trusted to do.

## The proper terms

**Serverless function**, **cold start**, **stateless**, **environment variable**, **secret**,
**CORS preflight**, **request handler**, **in-memory cache** (and its perils),
**graceful degradation**, **fallback**.

## Why it exists

Exactly one reason dominates: **`OPENAI_API_KEY` and `GEMINI_API_KEY` must never be on a
phone.** Anything in the app bundle is readable by anyone holding the device. So the phone
holds a *user* credential (its JWT), and asks the server to use the *service* credential on
its behalf.

Secondary reasons: you can change the AI model or provider without shipping an app update; you
can rate-limit centrally; you can enrich prompts with server-side user history.

Remove these functions and either you leak keys, or you lose AI features.

## Where it lives

- `functions/samsara-realtime-token/index.ts` — mints an ephemeral OpenAI credential.
- `functions/samsara-chat/index.ts` — the text-chat brain (Gemini), streaming + non-streaming.
- `functions/delete-account/index.ts` — privileged deletion.
- `functions/_shared/` — `ai-provider.ts`, `rate-limiter.ts`, `request-cache.ts`, `retry.ts`,
  `supabase-client.ts`, `episode-service.ts`, `constants.ts`.

## How it works

### The shape of every function

```ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const CORS_HEADERS = { "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  try {
    const key = Deno.env.get("OPENAI_API_KEY");
    if (!key) throw new Error("OPENAI_API_KEY not configured");
    ...
    return new Response(JSON.stringify(payload), { headers: { ...CORS_HEADERS, "Content-Type": "application/json" } });
  } catch (error) {
    return new Response(JSON.stringify({ error: ... }), { status: 500, headers: {...} });
  }
});
```

Two things that will look odd if you've only used Node:
- **Imports by URL.** `https://deno.land/std@0.168.0/...`, `npm:@google/generative-ai@0.21.0`,
  `https://esm.sh/@supabase/supabase-js@2.39.3`. Deno has no `node_modules`; the version is in
  the URL. That's why `apps/cloud` has no `package.json`.
- **Web standard APIs.** `Request`, `Response`, `fetch`, `ReadableStream`, `TextEncoder`,
  `crypto.randomUUID()` — the same objects a browser has.

### Minting an ephemeral token

```ts
const REALTIME_MODEL = "gpt-realtime-2.1";
const response = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
  method: "POST",
  headers: { Authorization: `Bearer ${openaiKey}`, "Content-Type": "application/json" },
  body: JSON.stringify({ session: { type: "realtime", model: REALTIME_MODEL,
                                    audio: { output: { voice: "marin" } } } }),
});
const data = await response.json();
return new Response(JSON.stringify({
  token: data.value, expires_at: data.expires_at,
  session_id: data.session?.id, model: data.session?.model || REALTIME_MODEL,
  voice: data.session?.audio?.output?.voice || "marin" }), ...);
```

The security design in one sentence: **the long-lived key never leaves the server; the phone
gets a credential that is short-lived and scoped to one realtime session.** If someone
intercepts it, they get a few minutes of one session, not your billing account.

Note also what the comments record: the endpoint *moved* (`/v1/realtime/sessions` →
`/v1/realtime/client_secrets`) and the response shape changed (`data.value`, not nested under
`client_secret`). This is the normal condition of depending on someone else's API — and it's an
argument for keeping that dependency in *one small file* rather than in your app.

The `|| REALTIME_MODEL` and `|| "marin"` fallbacks are defensive reads: if the provider omits a
field, return something sane rather than `undefined` (which would produce
`wss://...?model=undefined`).

### The abstraction that isn't used yet

`_shared/ai-provider.ts` defines a clean interface:

```ts
export interface AIProvider { name: string; complete(o: AICompletionOptions): Promise<AICompletionResult>; isAvailable(): boolean; }
class GeminiProvider implements AIProvider { ... }
class OpenAIProvider implements AIProvider { ... }
class AnthropicProvider implements AIProvider { ... }

export class AIService {
  async complete(options) {
    const primary = this.providers.find((p) => p.name === this.primaryProvider);
    if (primary?.isAvailable()) { try { return await primary.complete(options); } catch { /* fall through */ } }
    for (const provider of this.providers) { if (...) try { return await provider.complete(options); } catch {} }
    throw new Error("All AI providers failed or unavailable");
  }
}
```

That's the **strategy pattern** plus **failover**, keyed by an env var (`AI_PROVIDER`), with
`isAvailable()` meaning "an API key exists for me". `complete()` normalises three different
request/response shapes into one `AICompletionResult` including token usage.

**But `samsara-chat/index.ts` doesn't use it** — it imports `GoogleGenerativeAI` directly and
has its *own* copies of retry, rate-limit and model selection. So you have two parallel
implementations: a good abstraction, and the code that actually runs. Worth being able to see
that clearly. It is a normal state for a fast-moving codebase; the engineering judgement is
knowing that the duplication is where bugs will diverge (fix retry in one place, the other
keeps the old behaviour).

Also `_shared/rate-limiter.ts` (a real class with cleanup intervals and jitter-free windows) is
unused by `samsara-chat`, which reimplements a simpler version inline. Same lesson.

### Model selection that survives deprecation

```ts
const PREFERRED_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash-001", "gemini-1.5-flash-002", ...];

async function getAvailableModel(apiKey: string): Promise<string> {
  if (cachedModelId && now - modelCacheTime < MODEL_CACHE_TTL_MS) return cachedModelId;  // 1h cache
  const listResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
  const modelNames = (modelsData.models || []).map((m) => m.name.replace("models/", ""));
  for (const preferred of PREFERRED_MODELS) if (modelNames.includes(preferred)) { ...cache...; return preferred; }
  const fallback = modelNames.find((m) => m.includes("gemini") && !m.includes("vision") && !m.includes("embedding"));
  ...
  throw new Error("No suitable Gemini model available");
}
```

This is **runtime capability discovery**: instead of hard-coding a model that will one day be
switched off, ask the provider what exists and take the best available. The 1-hour cache stops
you paying for a list call on every message. (`CLAUDE.md` notes `gemini-2.0-flash` may be
deprecated — this function is why that wouldn't take the app down.)

### Sessions in memory: the honest limitation

```ts
const sessions = new Map<string, ChatSession>();
const SESSION_TIMEOUT_MS = 30 * 60 * 1000;
const MAX_SESSIONS = 100;

function getOrCreateSession(sessionId, episodeId = null, userId = null): ChatSession {
  // expire stale sessions (and end their episode)
  // create if missing
  // if (sessions.size > MAX_SESSIONS) evict the least-recently-active (and end its episode)
}
```

This is a hand-rolled **LRU-ish cache with TTL**. It's neat code, and its limitation is
structural: **each function instance has its own `Map`.** Two instances = two session stores;
a user whose second request lands elsewhere loses their cached context, and the rate limiter's
"15/min" becomes "15/min *per instance*". The fix is external state (Redis, or a Postgres
table). The reason it's tolerable today: the client sends `history` with every request, so the
server-side history is an optimisation, not the source of truth. That's the right way to
survive statelessness — **make the client's request self-sufficient.**

### Prompt assembly with server-side context

```ts
let systemInstruction = BASE_SYSTEM_INSTRUCTION;
if (userId) { systemInstruction += await getCachedOrFreshUserContext(session, userId); }
```

`buildAIContext(userId)` (in `_shared/episode-service.ts`) reads the user's history from
Postgres and turns it into text appended to the prompt, cached for 10 minutes per session.
This is only possible server-side — the client could send its own "context", but then the
prompt would be user-controlled, which is a **prompt-injection** surface.

### Writing history back

`episode-service.ts` shows a read-modify-write on a JSONB column:

```ts
const { data: episode } = await supabase.from("episodes").select("ai_interaction").eq("id", episodeId).single();
const aiInteraction = episode.ai_interaction || { entries: [] };
aiInteraction.entries.push({ role, text, timestamp: new Date().toISOString() });
await supabase.from("episodes").update({ ai_interaction: aiInteraction }).eq("id", episodeId);
```

Be able to name the flaw: read-modify-write is **not atomic**. Two concurrent calls both read
the old array, both push, and the second write erases the first entry — a **lost update**. In
practice one user's turns are sequential, so it rarely bites; the robust fixes are a Postgres
`jsonb` append expression (`ai_interaction = jsonb_set(...)`) done server-side, or a child
table with one row per message. Notice also the calls are fire-and-forget from the handler
(`addConversationEntry(...).catch(console.error)`) — logging must never delay the user's reply.

## Under the abstraction

- **Cold start**: the first request after idle pays for booting Deno and fetching those URL
  imports. Module-level `const sessions = new Map()` is therefore also "reset on cold start".
- **Where do secrets come from?** `supabase secrets set OPENAI_API_KEY=...`. They land in the
  function's process env; `Deno.env.get` reads them. They are not in your repo and not in the
  bundle. (Your local `.env` also holds an `OPENAI_API_KEY` for the audio-rendering script;
  `.gitignore` has `.env*`, so it isn't committed — verify that before you ever change the
  ignore rules.)
- **`serve()`** starts an HTTP listener and calls your handler per request. Return a `Response`
  or the caller hangs.
- **Streaming from a handler**: return `new Response(readableStream)`. The connection stays open
  and you `controller.enqueue()` bytes as they're produced.

## Vocabulary check

- **"ephemeral token"** — short-lived, single-purpose credential minted server-side.
- **"stateless"** — the function keeps nothing you can rely on between requests.
- **"fallback response"** — `FALLBACK_RESPONSE = "I'm here with you. Take a moment to breathe..."`
  returned when the AI call fails, so a mental-health user is never met with an error dialog.
  That is a product decision expressed in error handling.
- **"deduplication window"** — `request-cache.ts`, 5 s: identical `(sessionId, content)` returns
  the cached answer instead of paying for the model again.

## Mental model

```
 phone (has: user JWT, anon key)          server (has: OPENAI_API_KEY, GEMINI_API_KEY,
                                                  SUPABASE_SERVICE_ROLE_KEY)
 invoke("samsara-realtime-token") ─────►  POST /v1/realtime/client_secrets ──► OpenAI
        ◄──── { token, model } ───────────  (long-lived key stays here)
 new WebSocket(...,[realtime, openai-insecure-api-key.<token>]) ─────────────► OpenAI

 invoke("samsara-chat", {message, history}) ─► rate limit → session → buildAIContext(Postgres)
                                                 → Gemini (model discovered at runtime)
        ◄──── {response} or SSE chunks ─────────  → episodes.ai_interaction (fire-and-forget)
```

## Check your understanding

1. The phone connects to OpenAI directly anyway. Explain precisely what security property
   `samsara-realtime-token` buys, and what an attacker gets from a stolen ephemeral token.
2. Why does `apps/cloud` have no `package.json`? Where are dependency versions pinned?
3. Describe two distinct failures caused by session state living in a per-instance `Map`, and
   explain why the app still works today.
4. `_shared/ai-provider.ts` and `_shared/rate-limiter.ts` exist but `samsara-chat` reimplements
   both. What is the concrete risk of that duplication? What would you do about it?
5. Walk through `getAvailableModel`. What does it protect against, and what does the 1-hour
   cache trade away?
6. Explain the lost-update bug in `addConversationEntry` with a two-request timeline, and give
   one fix.

## Exercise

By hand, make one function fail more informatively. In
`functions/samsara-realtime-token/index.ts`, the error branch returns a 500 with the raw error
message. Change it so that a missing `OPENAI_API_KEY` returns HTTP **503** with
`{ error: "Voice temporarily unavailable" }`, while other errors keep the current behaviour —
and keep `console.error` for both. Then write down which mobile code path consumes this
response, and what the user will see (trace it into `samsaraRealtimeService.connect` and up to
`SamsaraVoiceInput`'s `Alert.alert`).

---

# Module 13 — Voice, part 1: the WebSocket protocol and turn-taking

## In plain English

For the live voice session, the app opens a **permanent two-way pipe** to OpenAI and both sides
send small JSON messages down it whenever they like. The app sends microphone audio and
instructions; the server sends back transcripts and audio. Nobody "requests" and "responds" —
it's a conversation of events.

## The proper terms

- **WebSocket** — a long-lived, bidirectional, full-duplex connection over TCP (`wss://` = TLS).
- **Event-driven protocol** — named messages, not request/response pairs.
- **Turn** — one participant's contribution; **turn detection** decides when a turn ends.
- **VAD (voice activity detection)** — automatic detection of speech.
- **Push-to-talk / manual turn detection** — the client decides.
- **Barge-in** — the user interrupting while the assistant speaks.
- **Cancellation** — telling the server to stop generating.
- **Subprotocol** — a string negotiated during the WebSocket handshake.

## Why it exists

HTTP request/response can't express "talk to me continuously for five minutes with 300 ms
latency". You'd be polling. A WebSocket has one handshake and then near-zero per-message
overhead in both directions.

## Where it lives

`apps/mobile/src/services/samsara/samsaraRealtimeService.ts`:

| Concern | Function (approx. line) |
| --- | --- |
| Open the socket | `connect()` ~547 |
| Route every inbound event | `handleMessage()` ~637 |
| Configure the session | `configureSession()` ~911, `audioConfig()` ~940 |
| Session clock | `startSessionTimer()` ~996 |
| Push-to-talk | `beginUserTurn()` ~1212, `commitUserTurn()` ~1252, `cancelUserTurn()` ~1293 |
| Interruption | `interruptAI()` ~1974 |
| Dead-air guard | `scheduleSilenceNudge()` ~2265 |
| Phase injection | `startBodyPhase()` ~2140, `startReframePhase()` ~2185, `continueAfterBreathing()` ~2326 |
| Teardown | `immediateCutoff()` ~2632, `cleanup()` ~2513, `disconnect()` ~2719 |

## How it works

### Opening the connection

```ts
const wsUrl = `wss://api.openai.com/v1/realtime?model=${model}`;
this.ws = new WebSocket(wsUrl, ["realtime", `openai-insecure-api-key.${token}`]);
```

That second argument is the **subprotocol** array. React Native's WebSocket can't set arbitrary
headers, so OpenAI accepts the credential as a subprotocol string instead — a workaround baked
into the API. ("insecure" refers to the transport-of-credential mechanism, which is why the
token is ephemeral.)

Then four **event handlers**, which is the whole surface of a WebSocket:

```ts
this.ws.onopen    = () => { this.isConnected = true; this.onStatusChange?.(SessionStatus.ACTIVE); };
this.ws.onmessage = (event) => { this.handleMessage(event.data); };
this.ws.onerror   = (error) => { this.onStatusChange?.(SessionStatus.ERROR); };
this.ws.onclose   = (event) => { this.cleanup(); };
```

Note the ordering discipline in `connect()` before any of this: reset all breathing state,
`await this.initializeAudio()`, `await loadSamsaraPrompt(this.variant)` (so
`configureSession()` can be synchronous later), warm the breathing clips, *then* fetch the
token, *then* open the socket. Everything that can be prepared in advance is, because once
`session.created` arrives there's no time to do file I/O.

### The event switch

```ts
switch (msg.type) {
  case "session.created":  /* configure, start timers, start recording, maybe greet */
  case "session.updated":
  case "response.created":
  case "response.audio_transcript.delta":  case "response.output_audio_transcript.delta":
  case "response.audio_transcript.done":   case "response.output_audio_transcript.done":
  case "response.audio.delta":             case "response.output_audio.delta":
  case "response.audio.done":              case "response.output_audio.done":
  case "response.done":
  case "conversation.item.input_audio_transcription.completed":
  case "input_audio_buffer.speech_started": case "input_audio_buffer.speech_stopped":
  case "error":
  default: if (__DEV__) console.warn("Unhandled event type:", msg.type);
}
```

Three general lessons:

1. **Handle both old and new event names.** OpenAI renamed `response.audio.*` →
   `response.output_audio.*` at GA. Accepting both means the app works before and after the
   provider's rename — cheap insurance when you don't control the other end.
2. **A `default` that logs.** Unknown events are visible in dev rather than silently dropped.
3. **`try { JSON.parse } catch`** around the whole thing: a malformed frame must not kill the
   session.

And error classification is not binary:

```ts
const nonFatal = /cancellation failed|no active response|input audio buffer/i.test(errMsg)
  || errCode === "cancel_failed" || errCode === "invalid_request_error";
if (!nonFatal) this.onStatusChange?.(SessionStatus.ERROR);
```

"You cancelled when nothing was running" and "you committed an empty buffer" are *routine* in a
push-to-talk design — showing the user an error screen for them would be wrong. Distinguishing
recoverable from fatal is one of the most valuable habits in this file.

### Configuring the session

```ts
private configureSession() {
  this.sendEvent({ type: "session.update", session: {
    type: "realtime",
    output_modalities: ["audio"],
    instructions: this.buildInstructions(),
    audio: this.audioConfig(OPENING_VOICE_SPEED),
  }});
}

private audioConfig(speed: number) {
  return {
    input: { format: { type: "audio/pcm", rate: 24000 },
             transcription: { model: "whisper-1" },
             turn_detection: null },                  // ← the critical line
    output: { format: { type: "audio/pcm", rate: 24000 }, voice: "marin", speed },
  };
}
```

`turn_detection: null` **disables server-side VAD**. The server will not decide when you've
stopped talking and will not answer on its own. The client is now responsible for saying "this
is a turn, please answer". Everything about push-to-talk follows from that one line.

The comment on `audioConfig` teaches something important about partial updates:

> Sent WHOLE both times, deliberately. A `session.update` carrying just
> `audio: { output: { speed } }` would drop the sibling blocks — and the input block's
> `turn_detection: null` is the ONLY thing keeping the server from auto-committing audio.

So this API's `update` **replaces** the object rather than merging it. Sending a partial update
to change one field would silently re-enable server VAD and break push-to-talk. When you touch
someone else's API, know whether an update is a merge or a replace.

### The push-to-talk turn lifecycle

```ts
beginUserTurn() {                         // finger down
  if (!this.isConnected || !this.ws) return;
  if (this.deterministicBreathing) return;         // muted phase: ignore
  this.clearSilenceNudge(); this.consecutiveSilenceNudges = 0;
  if (this.isPlayingAudio)    this.interruptAI();          // barge-in: stop local playback
  if (this.hasActiveResponse) this.sendEvent({ type: "response.cancel" });  // and server work
  this.sendEvent({ type: "input_audio_buffer.clear" });    // start clean
  this.isUserSpeaking = true;
  this.userTurnStartMs = Date.now();
}

commitUserTurn() {                        // finger up
  const heldMs = Date.now() - this.userTurnStartMs;
  this.isUserSpeaking = false;
  if (heldMs < MIN_USER_TURN_MS) {        // 250 ms: an accidental tap
    this.sendEvent({ type: "input_audio_buffer.clear" }); return;
  }
  this.sendEvent({ type: "input_audio_buffer.commit" });
  if (this.awaitingReadyConfirmation) { this.handleReadyConfirmation(); return; }  // no AI reply wanted
  this.sendEvent({ type: "response.create" });
}

cancelUserTurn() { this.isUserSpeaking = false; this.sendEvent({ type: "input_audio_buffer.clear" }); }
```

`isUserSpeaking` is a **gate**: microphone bytes are only appended while it's true (see the
early-return in the Android `onAudioStream` callback and in `streamAudioToOpenAI`). So the
socket carries no room noise when nobody is holding the button — cheaper, more private, and no
accidental interruptions.

Then note the two-flag subtlety in barge-in:

```ts
// Local playback (isPlayingAudio) can outlive the server response while we flush buffered
// audio, so we stop playback independently.
```

`hasActiveResponse` = the *server* is generating. `isPlayingAudio` = the *speaker* is producing
sound. They are different clocks and they overlap imperfectly: the server can finish while
seconds of audio are still queued locally. Sending `response.cancel` when nothing is active
gets rejected — hence the guard, and hence the `nonFatal` regex as a second line of defence.
**When you have two systems with independent notions of "busy", you need two flags.**

### The session clock, with a conditional extension

```ts
const wrapUpTime = SESSION_DURATION_MS - 30000;                 // 300s - 30s
this.wrapUpTimer = setTimeout(() => {
  const shouldExtend = !this.hasExtendedSession &&
    (!this.hasReachedCognitivePhase ||
     (this.hasReachedCognitivePhase &&
      Date.now() - this.cognitivePhaseStartTime < MIN_COGNITIVE_PHASE_MS));
  if (shouldExtend) {
    this.hasExtendedSession = true;
    if (this.sessionTimer) clearTimeout(this.sessionTimer);      // cancel the old end
    this.sessionTimer = setTimeout(() => { ...end... }, 90000);  // reschedule
    return;
  }
}, wrapUpTime);

this.sessionTimer = setTimeout(() => { this.isSessionEnding = true; this.endSessionSilently(); },
                               SESSION_DURATION_MS);
```

This is **timer rescheduling**: at T-30s, decide whether the therapeutic goal was met; if not,
cancel the pending end and arm a later one. `hasExtendedSession` makes it happen at most once
(otherwise a stubborn session could extend forever). Both timers are stored so `cleanup()` can
clear them.

How does it know the phase was reached? By pattern-matching the transcript:

```ts
private static readonly COGNITIVE_PHASE_INDICATORS = [
  "what's been on your mind", "body is calmer", "cognitive", "what's weighing on you", ...];
```

Be honest about what that is: a **heuristic on generated text**. It works because the prompt
asks for those phrases, and it fails if the model paraphrases. Module 21 returns to this.

There's also an instructive *deleted* mechanism, preserved as a comment: a `CLOSING_INDICATORS`
list used to end the session 8 s after any goodbye-shaped phrase — until "take care" and "thank
you for sharing" turned out to be ordinary warm lines mid-session, ending sessions early. The
fix was to remove the trigger entirely and end on the clock. Keeping the explanation in the code
is how you stop someone re-adding it.

### Ending

Three different endings, and the differences matter:

- **`endSessionSilently()`** → `completeSession()`: no goodbye is requested; wait (bounded,
  polling every 200 ms up to 10 s) for in-flight audio to finish, small buffer, stop sound,
  delete temp file, `disconnect()`, then fire `onSessionComplete` → aftercare.
- **`immediateCutoff()`** (user pressed X): synchronous. Flip `isConnected = false` first so
  every in-flight callback no-ops, fire-and-forget the native stops, clear the mic, clear the
  queue, `ws.close()`. *Then* the async `cleanup()` finishes the tidying.
- **Crisis** (`checkForEmergencyContent`): let her finish the crisis message (poll up to 12 s),
  small buffer, then `disconnect()` and fire `onEmergencyDetected` — which the screen wires to
  navigate the user to the hotlines list. And `isEmergencyEnding` guards against the phrase
  appearing across multiple events triggering two disconnects.

The general principle: **gate flags first, then loud stops, then slow cleanup.** If you tidy up
before gating, an event that arrives mid-teardown will happily restart something.

## Under the abstraction

- **A WebSocket is a hijacked HTTP request.** It starts as `GET` with `Upgrade: websocket`; the
  server answers `101 Switching Protocols` and both sides then exchange framed messages on the
  same TCP connection. No polling, no repeated headers.
- **`ws.send()` is buffered, not delivered.** `sendEvent` guards on
  `this.ws?.readyState === WebSocket.OPEN` — sending on a closing socket throws. And it silently
  no-ops when `ws` is null, which is deliberate: after `immediateCutoff` sets `ws = null`, every
  straggler send becomes harmless.
- **Ordering is guaranteed within one direction, but not across directions.** Your `commit` and
  their `response.created` are on independent timelines — which is the entire reason for the
  flag bookkeeping.
- **Why no reconnect logic?** Because an OpenAI realtime session is not resumable. There is no
  "reattach"; a drop is the end of that conversation. `sessionPersistence.buildContextSummary`
  exists as a partial answer (replay a summary into a fresh session) but the primary strategy is
  *don't drop* — hence the careful `AppState` handling in Module 4.

## Vocabulary check

- **"turn"** — one contribution. "Turn detection" = deciding when it's finished. Here: a finger
  lifting off a button.
- **"turn ID"** — in `ExpoPlayAudioStream`, a label for one audio stream so you can clear or
  replace exactly that stream (`currentResponseId` for the live AI, `breathing-deterministic-…`
  for cue clips). Module 14.
- **"response done"** — the `response.done` event: the server has finished *generating*. It does
  **not** mean the user has finished *hearing* it.
- **"barge-in"** — the user starts talking over Samsara; the app stops playback and cancels the
  server response.
- **"dead air"** — nobody is speaking and nothing is scheduled to change that. With server VAD
  off, waiting is unbounded, so `scheduleSilenceNudge` exists to break it.
- **"gate"** — a boolean that must be true for an action to be allowed (`isUserSpeaking`,
  `deterministicBreathing`, `awaitingReadyConfirmation`).

## Mental model

```
 CLIENT                                                       SERVER (OpenAI)
 ──────                                                       ───────────────
 connect(): token from Supabase, ws open ───────────────────►
                                          ◄──── session.created
 session.update {instructions, audio{turn_detection:null}} ─►
                                          ◄──── session.updated
 [finger down] response.cancel? / buffer.clear ─────────────►
 input_audio_buffer.append (base64 PCM, only while held) ───►
 [finger up]   input_audio_buffer.commit ───────────────────►
               response.create ────────────────────────────►
                                          ◄──── response.created          → orb: speaking
                                          ◄──── transcript.delta ×N       → cue scanning
                                          ◄──── output_audio.delta ×N     → playback (Mod 14)
                                          ◄──── output_audio.done
                                          ◄──── response.done             → arm dead-air timer
                                          ◄──── input_audio_transcription.completed (user text)

 timers running throughout: session end (300s, extendable +90s), dead-air nudge (22s, max 2)
```

## Check your understanding

1. What does `turn_detection: null` do, and name three separate pieces of client code that only
   exist because of it.
2. Why must `session.update` be sent with the whole `audio` object? What would a partial update
   silently break?
3. Explain the difference between `hasActiveResponse` and `isPlayingAudio` with a timeline where
   one is true and the other false. Why do both exist?
4. `MIN_USER_TURN_MS = 250`. What does it protect against, and what's the cost of setting it to
   1000?
5. Walk through what happens if the user presses X while Samsara is mid-sentence. Name the order
   of operations in `immediateCutoff` and why gating comes first.
6. Why does the app accept both `response.audio.delta` and `response.output_audio.delta`?
7. Why is there no automatic reconnect after a dropped socket? What's the closest thing the repo
   has to a recovery strategy?
8. `COGNITIVE_PHASE_INDICATORS` matches on generated text. Describe how the session
   misbehaves if the model paraphrases every one of those phrases.

## Exercise

By hand, add one protocol event handler. In `handleMessage`, add a case for
`"conversation.item.created"` that, in `__DEV__` only, logs the item id — matching the file's
existing logging style, and placed with the other conversation-item cases. Then answer in
writing: why is it safe to add a case that does nothing but log, and what did the `default`
branch do with this event before your change?

---

# Module 14 — Voice, part 2: audio for real

## In plain English

Sound is air pressure over time. A microphone measures it thousands of times a second; each
measurement is a number. Playing sound back is pushing those numbers at a speaker at exactly
the right rate. Everything hard about this module comes from three facts: the numbers must
arrive on time, both ends must agree on the rate, and the phone's operating system has opinions
about who gets the microphone and speaker.

## The proper terms

- **Sample** — one measurement. **Sample rate** — samples per second (24000 Hz, 48000 Hz).
- **Bit depth** — 16-bit here, so each sample is a signed integer −32768…32767.
- **PCM (pulse-code modulation)** — raw uncompressed samples. **`pcm_s16le`** = 16-bit signed
  little-endian.
- **Channels** — mono (1) here.
- **Little-endian** — low byte first.
- **WAV** — a container: a 44-byte-ish RIFF header describing the PCM that follows.
- **Base64** — encoding binary as text (4 chars per 3 bytes), needed because JSON has no bytes.
- **Resampling / upsampling** — converting between rates. **Linear interpolation** — one way.
- **Audio session / category / mode** — iOS's declaration of what your app does with audio.
- **Echo cancellation**, **AGC (automatic gain control)**, **RMS** (loudness measure).
- **Buffer / queue / underrun**, **latency**, **glitch/click**.

## Why it exists

The API sends 24 kHz PCM as base64 inside JSON events. The iOS playback library won't accept
24 kHz. The phone's audio hardware wants 48 kHz. The microphone gives you a WAV file (iOS) or
raw PCM chunks (Android). Something has to reconcile all of that, in real time, without blocking
the UI thread. That something is this code.

Remove the resampling and iOS plays nothing. Remove the streaming path and every reply starts
with a two-second gap. Remove the audio-session configuration and Samsara comes out of the
earpiece at a volume nobody can hear.

## Where it lives

- `services/samsara/pcmAudio.ts` — the resampler and a fast base64 encoder.
- `services/samsara/samsaraRealtimeService.ts` — recording, streaming playback, buffered
  playback, WAV writing, echo gate, `initializeAudio`.
- `services/samsara/breathingController.ts` — WAV parsing, chunked enqueue.
- `patches/@mykin-ai__expo-audio-stream@0.3.5.patch` — the iOS audio-session fix.
- `apps/mobile/app.config.js` — `UIBackgroundModes: ["remote-notification","audio"]`,
  microphone permission strings.
- `src/polyfills.ts` — `atob`/`btoa`, without which none of this runs.

## How it works

### The audio session (iOS's rules of the road)

```ts
const audioConfig = { allowsRecordingIOS: true, playsInSilentModeIOS: true,
                      staysActiveInBackground: false };
if (Platform.OS === "android") { audioConfig.shouldDuckAndroid = true;
                                 audioConfig.playThroughEarpieceAndroid = true; }
await Audio.setAudioModeAsync(audioConfig);
```

Underneath, this sets `AVAudioSession` properties. An **audio session category** tells iOS what
you are: playback-only, record-only, or `playAndRecord`. The **mode** refines it
(`voiceChat`, `videoChat`, `measurement`…) and changes which signal processing iOS applies —
echo cancellation, gain control, and crucially **which speaker is the default output**.

`playsInSilentModeIOS: true` means: play even if the ringer switch is off. For a breathing
exercise, that's a product requirement.

Now the patch, which is the best single lesson in this module:

```diff
-        try audioSession.setCategory(.playAndRecord, mode: .voiceChat,
+        try audioSession.setCategory(.playAndRecord, mode: .videoChat,
             options: [.defaultToSpeaker, .allowBluetooth, .allowBluetoothA2DP])
```

The library requested `.defaultToSpeaker`, but `.voiceChat` mode **ignores** it and forces the
receiver (the earpiece you hold to your ear) — so Samsara was inaudible at arm's length.
`.videoChat` implies speaker output while keeping system echo cancellation. Two things to take
away: (1) native platform APIs have interactions the docs bury, and (2) since the app is
push-to-talk, playback and recording never overlap much, so losing the earpiece's natural
isolation costs little. **The fix depended on a property of the product design.**

### Recording: two completely different implementations

**iOS** (`startIOSRecording`) records to a **WAV file** and tails it:

```ts
const { recording } = await Audio.Recording.createAsync({ ios: {
  extension: ".wav", outputFormat: Audio.IOSOutputFormat.LINEARPCM,
  sampleRate: 24000, numberOfChannels: 1, linearPCMBitDepth: 16,
  linearPCMIsBigEndian: false, linearPCMIsFloat: false, ... }});
this.audioStreamInterval = setInterval(() => { this.streamAudioToOpenAI(); }, 50);
```

`streamAudioToOpenAI` is worth reading line by line because it is a file-tailing loop:

```ts
const fileInfo = await FileSystem.getInfoAsync(uri);
if (!fileInfo.exists || fileInfo.size === this.lastFileSize) return;    // nothing new
const base64Data = await FileSystem.readAsStringAsync(uri, { encoding: Base64 });
const binaryStr = global.atob(base64Data);
// first read only: find "fmt " → real sample rate; find "data" → where PCM starts
const startPos = this.lastFileSize > this.wavDataStart ? this.lastFileSize : this.wavDataStart;
if (fileSize > startPos + 480) {
  let audioData = binaryStr.substring(startPos, fileSize);
  audioData = audioData.substring(0, audioData.length - (audioData.length % 2));   // whole samples only
  if (this.actualSampleRate !== 24000) audioData = this.resamplePCM16(audioData, this.actualSampleRate, 24000);
  ...
  this.sendEvent({ type: "input_audio_buffer.append", audio: global.btoa(audioData) });
  this.lastFileSize = fileSize;
}
```

Concepts stacked here: **polling** (50 ms), **incremental reads** (only the new tail),
**parsing a binary format** by scanning for chunk ids rather than trusting a fixed offset,
**sample alignment** (`% 2` — half a 16-bit sample is garbage), **resampling if the OS gave you
a different rate than you asked for**, and a **minimum chunk size** (480 bytes = 10 ms) so you
don't spam tiny messages.

And the **echo gate**:

```ts
if (this.isPlayingAudio && Platform.OS === "ios") {
  const rms = this.calculateRMS(audioData);
  if (rms < 2500) { this.lastFileSize = fileSize; return; }   // quiet: probably our own voice
}
```

`calculateRMS` computes root-mean-square amplitude — a loudness number. Quiet audio arriving
while Samsara is speaking is most likely her voice leaking back through the mic; loud audio is
the user interrupting. Note it still advances `lastFileSize`, so skipped audio is *dropped*, not
re-examined later. A threshold-based heuristic, and you should be able to say what it gets
wrong: a soft-spoken user during playback gets ignored.

**Android** (`startAndroidRecording`) uses a native PCM callback instead:

```ts
const { subscription } = await ExpoPlayAudioStream.startRecording({
  sampleRate: 16000, channels: 1, encoding: "pcm_16bit", interval: 250,
  onAudioStream: async (event) => {
    if (!this.isConnected || !this.isUserSpeaking) return;      // the push-to-talk gate
    if (typeof event.data === "string" && event.data.length > 0)
      this.sendEvent({ type: "input_audio_buffer.append", audio: event.data });
  },
});
```

Push (callback) instead of pull (polling), 16 kHz instead of 24 kHz, 250 ms chunks instead of
50 ms. The comments state the reasoning: fewer, smaller callbacks reduce memory pressure on
low-RAM Android devices. **Platform divergence driven by hardware reality** — and a reminder
that "cross-platform" rarely means "identical".

### Playback path A: streaming (iOS)

```ts
private useStreamingPlayback = Platform.OS === "ios";
```

On `response.created`, `startStreamingPlayback(responseId)` resets state and, critically,
resets the resampler:

```ts
this.upsampleState = createPcm16StreamState();   // a new response is a NEW stream
await this.applyLiveSoundConfig();               // 48kHz + voiceProcessing
```

On each `output_audio.delta`:

```ts
const resampled48k = upsample24kTo48k(base64Audio, this.upsampleState);
await ExpoPlayAudioStream.playSound(resampled48k, this.currentResponseId, "pcm_s16le");
```

Now the heart of it — `pcmAudio.ts`. Its header comment is one of the best pieces of
documentation in the repo, and it names three real bugs:

**(1) Interpolation state must cross chunk boundaries.**

```ts
export interface Pcm16StreamState { prevSample: number; carryByte: number | null; }

const interp = (prevSample + sample) >> 1;   // the new in-between sample
```

Upsampling 24 k → 48 k means inserting one sample between every pair. Linear interpolation
needs the *previous* sample. If each chunk restarts at `prevSample = 0`, the first inserted
sample of every chunk is halfway to **silence** — an audible click roughly ten times a second.
That's the "breaking up" the comment describes. The fix is threading `state` through every
chunk of one response, and starting fresh for the next.

**(2) Odd byte lengths.**

```ts
if (state.carryByte !== null) { binary = String.fromCharCode(state.carryByte) + binary; state.carryByte = null; }
const srcSamples = binary.length >> 1;
if (binary.length & 1) state.carryByte = binary.charCodeAt(binary.length - 1) & 0xff;
```

Nothing guarantees a network chunk contains a whole number of 2-byte samples. Dropping the odd
byte doesn't just lose half a sample — it **shifts the byte parity of everything after it**, so
low bytes are read as high bytes: a burst of noise. Carrying the byte forward is the fix. This
is exactly the class of bug you cannot find by reading; you find it by knowing the format.

**(3) Encoding cost, honestly reported.**

```
encodeBase64 ... writes 4 characters per 3 bytes straight out of the buffer ...
Measured, that is only ~1.15x faster per delta — it is NOT the fix for glitching, so don't
remember it as one. What it does buy is one less full copy of every chunk.
```

Two engineering virtues in one comment: the optimisation was **measured**, and the note
explicitly prevents a future reader from mis-attributing the glitch fix to it. Also note
`B64_FLUSH_CHARS = 8192` — accumulate into a bounded string, push into an array, `join("")` at
the end, because repeatedly `+=`-ing onto a megabyte-long string is quadratic.

**Turn IDs and one-shot streams.** From `breathingController`'s comment, which applies to both
paths:

> A turnId is a ONE-SHOT stream: once its audio has played (and especially once it has been
> cleared), re-enqueueing to that SAME id fails … Sharing one fixed id across all phases
> therefore played the "ready" cue and then silently muted every cue after it — the orb kept
> perfect time to no voice at all.

Hence `currentResponseId` per response, and `breathing-deterministic-<name>-<seq>` per clip.
`clearSoundQueueByTurnId(id)` then means "drop exactly that utterance", which is what makes
barge-in surgical instead of global.

**Payload ceilings.** A single `playSound` call rejects ~1 MB payloads. So clips are fed in
0.5-second slices:

```ts
const PCM_CHUNK_BYTES = 48000;                       // 0.5s @ 48kHz mono 16-bit
const BASE64_CHUNK_CHARS = (PCM_CHUNK_BYTES / 3) * 4;  // 64000, a multiple of 8
```

Read the arithmetic: 48000 is divisible by 3 (so the base64 slice length is an integer) and by 6
(so the slice is sample-aligned), and 64000 chars is a multiple of 4 so each slice is *valid
base64 on its own*. That's the difference between "chunking" and "chunking correctly".

**Reconfiguring the engine is not free:**

```ts
private async applyLiveSoundConfig(): Promise<void> {
  const key = "live:48000:voiceProcessing";
  if (this.appliedSoundConfig === key) return;
  this.appliedSoundConfig = key;                  // optimistic, so a concurrent caller no-ops
  try { await ExpoPlayAudioStream.setSoundConfig({ sampleRate: 48000, playbackMode: "voiceProcessing" }); }
  catch { this.appliedSoundConfig = null; }       // forget it so the next call retries
}
```

`setSoundConfig` re-plumbs the native `AVAudioEngine`, and doing it just before the first chunk
of a response is *heard* as a glitch. So the code caches what's applied, and
`continueAfterBreathing` calls it during the **silence** after the last cue clip rather than
when grounding's first audio arrives. Also note the optimistic set-then-clear-on-failure — a
tiny concurrency-safe cache with correct error handling.

### Playback path B: buffered (Android)

Accumulate deltas, then build a WAV and play the file:

```ts
const maxChunks = Platform.OS === "android" ? 600 : 800;
if (this.audioChunks.length < maxChunks) this.audioChunks.push(msg.delta);
...
const chunks = this.audioChunks; this.flushAudioQueue();      // take ownership immediately
let combinedAudio = chunks.join(""); chunks.length = 0;
const wavBase64 = this.createWavFile(combinedAudio); combinedAudio = "";
const tempFile = `${FileSystem.cacheDirectory}samsara_${Date.now()}.wav`;
await FileSystem.writeAsStringAsync(tempFile, wavBase64, { encoding: Base64 });
const { sound } = await Audio.Sound.createAsync({ uri: tempFile }, { shouldPlay: true, volume: 1.0 });
sound.setOnPlaybackStatusUpdate((status) => { if (status.isLoaded && status.didJustFinish) this.cleanupPlayback(tempFile); });
```

Why the memory theatre (`chunks.length = 0`, `combinedAudio = ""`, a bounded `maxChunks`)? On a
low-RAM Android device, several megabyte-sized strings alive at once is an OOM kill — the app
just vanishes. The comment above `isStreamingPlayback` says streaming was disabled on Android
for exactly this reason. Dropping references promptly is a hint to the garbage collector, and a
cap on `audioChunks` means a runaway stream degrades (truncated audio) instead of crashing.

`createWavFile` writes the 44-byte header by hand:

```ts
writeStr(0, "RIFF"); write32(4, 36 + dataLength); writeStr(8, "WAVE");
writeStr(12, "fmt "); write32(16, 16); write16(20, 1);   // 1 = PCM
write16(22, numChannels); write32(24, sampleRate); write32(28, byteRate);
write16(32, blockAlign); write16(34, bitsPerSample);
writeStr(36, "data"); write32(40, dataLength);
```

And `breathingController.parseWavBase64` reads one back — deliberately by **walking the chunk
list** rather than assuming 44 bytes:

```ts
while (offset + 8 <= binary.length) {
  const id = binary.substr(offset, 4);
  const size = ...little-endian 4 bytes...;
  if (id === "fmt ") { numChannels = ...; sampleRate = ...; bitsPerSample = ...; }
  else if (id === "data") { dataStart = offset + 8; dataSize = size; break; }
  offset = offset + 8 + size + (size % 2);      // chunks are word-aligned
}
const totalSamples = dataSize / (bytesPerSample * numChannels);
const durationMs = (totalSamples / sampleRate) * 1000;
```

That last line is why the app knows a clip's exact length **without asking the audio player** —
duration is arithmetic on the header. It's what lets the breathing steps be sized to the audio
(Module 15). Writing a parser tolerant of unexpected metadata chunks is the difference between
"works with my renderer" and "works".

### Why not just use expo-av for the clips?

The header comment answers it:

> expo-av's `Audio.Sound.createAsync` DEADLOCKS when the live AI's AVAudioEngine is actively
> streaming (it hangs → clips never load → no voice). Loading the WAV bytes via
> `expo-file-system` instead touches no audio session, so it can't hang.

Two audio subsystems contending for one hardware session is a **deadlock**, and the fix is to
take one of them out of the contest: read the bytes with a plain file API (which knows nothing
about audio) and play through the engine that already owns the session.

## Under the abstraction

- **What does "24 kHz" cost?** 24000 samples × 2 bytes = 48 KB/s of PCM; base64 inflates it by
  4/3 to ~64 KB/s; JSON adds a little. That's your uplink while the button is held.
- **What is a "glitch"?** The speaker needs a sample every 1/48000 s. If the next buffer is late
  (JS thread busy) you get silence — a click. If a sample is wrong (bad interpolation, byte
  misalignment) you get a click too. Same symptom, different causes — which is why the
  `pcmAudio.ts` comment is careful about which fix solved which.
- **`>> 1` and `& 0xff`** are integer arithmetic on purpose: dividing by two and masking a byte
  without floating point, in the hot loop.
- **Sign conversion**: `if (sample >= 0x8000) sample -= 0x10000;` converts an unsigned 16-bit
  read into a signed value; the reverse on the way out. Skip it and loud audio wraps into
  distortion.
- **`voiceProcessing` vs `regular` playback mode**: voiceProcessing applies AGC/echo
  cancellation — good for conversation, bad for pre-rendered clips (AGC ducks them). That's why
  the breathing controller sets `"regular"` on iOS and the service re-applies its own config
  afterwards.

## Vocabulary check

- **"upsample"** — insert samples to raise the rate; here 24 k → 48 k by averaging neighbours.
- **"stream state"** — `{prevSample, carryByte}` carried across chunks of one utterance so the
  seams are inaudible.
- **"turn id"** — a name for one queued utterance in the native player; one-shot.
- **"echo gate"** — an RMS threshold that ignores quiet mic input while Samsara is speaking, so
  she doesn't interrupt herself.
- **"flush the queue"** — `this.audioChunks = []` plus `length = 0`, dropping references so the
  GC can reclaim megabytes.
- **"hard-cut playback"** (`stopAudio` on the hold step) — clear the in-flight stream and stop
  the engine *before* playing the next cue, because starting a clip does not stop what's already
  speaking; it queues behind it.

## Mental model

```
 MIC  iOS: expo-av → .wav file ──poll 50ms──► tail bytes → align → resample → RMS gate → base64
      Android: native PCM callback (16k, 250ms) ─────────────────────────────────────► base64
                                                                                        │
                                                        input_audio_buffer.append ──────┘

 SPEAKER (iOS, streaming)                              SPEAKER (Android, buffered)
 output_audio.delta (base64 24k)                       collect ≤600 deltas
   → upsample24kTo48k(chunk, state)  ← state carries    → join → createWavFile(header+PCM)
     prevSample + carryByte                             → write temp file
   → playSound(b64, turnId, "pcm_s16le")                → Audio.Sound.createAsync(shouldPlay)
   → native AVAudioEngine (.videoChat → loudspeaker)    → didJustFinish → delete temp file
```

## Check your understanding

1. Explain why restarting the resampler at each chunk produces a click, in terms of what
   `prevSample` is used for.
2. A chunk arrives with an odd number of bytes. Describe exactly what goes wrong if you ignore
   the last byte, and what `carryByte` does instead.
3. Why is `PCM_CHUNK_BYTES = 48000` rather than 50000? Give both divisibility reasons.
4. iOS streams playback and Android buffers it. Give the reason, and name the code that caps
   Android's memory use.
5. What is the echo gate, what heuristic does it use, and which real user does it fail?
6. Why does `applyLiveSoundConfig` cache the applied config, and why is it called during silence
   rather than at the first chunk of a response?
7. Explain the expo-av deadlock and why reading WAV bytes with `expo-file-system` avoids it.
8. The patch changes `.voiceChat` to `.videoChat`. What does that change, and which product
   decision makes the tradeoff acceptable?

## Exercise

By hand, in `pcmAudio.ts`: add a small exported helper
`pcm16DurationMs(byteLength: number, sampleRate: number): number` that returns the duration in
milliseconds of a raw PCM16 mono buffer, with a doc comment in the file's existing style. Then
use it *mentally* (don't wire it up) to answer: how many milliseconds of audio is one
`BASE64_CHUNK_CHARS` slice at 48 kHz, and does your function agree with the 0.5 s the comment
claims?

---

# Module 15 — Voice, part 3: determinism and the breathing controller

## In plain English

A language model is creative by design. Creativity is wrong for a breathing exercise: "inhale
for four" must last four seconds, every time, or the exercise doesn't work. So at one specific
moment the app **mutes the AI** and takes over: it plays pre-recorded lines on a fixed clock it
controls. This module is about that handover, and about the state machine that runs afterwards.

## The proper terms

**State machine** (states, transitions, a step list), **clock-driven scheduling**,
**precomputation / warming**, **cancellation via generation counter**, **handover / mutual
exclusion** (only one thing owns the audio engine), **determinism**, **idempotence**,
**graceful degradation**.

## Why it exists

The commit history and the code comments record the failure this replaced: asking the model to
count aloud produced a "4-7-8" that actually ran 6 / 10.5 / 12 seconds, drifting between runs,
with the orb animating to a different rhythm than the voice. You cannot fix that with a better
prompt, because the model has no clock.

So: **anything that must be exact should not be generated.** Pre-render the words once, measure
them, and drive the timing from code.

## Where it lives

- `apps/mobile/src/services/samsara/breathingController.ts` — the machine.
- `samsaraRealtimeService.handleReadyConfirmation()` (~2165) — the handover in.
- `samsaraRealtimeService.finishDeterministicBreathing()` (~2236) / `continueAfterBreathing()`
  (~2326) — the handover out.
- `apps/mobile/scripts/render-breathing-audio.mjs` — the offline renderer that makes the clips.
- `apps/mobile/assets/audio/breathing-*.wav` — the artefacts.
- `SamsaraVoiceInput.tsx` — the ambient beds driven off `breathingPhase`.

## How it works

### The plan (current values, read from the file)

```ts
export const DEFAULT_BREATHING_PLAN: BreathingPlan = {
  preRollMs: 2000,   // silent settling beat after the tap
  readyMs: 2500,     // fits the ~2.15s "Let's breathe together" clip
  cycles: 4,
  inhaleMs: 4000,
  holdMs: 6000,      // 6s, not the textbook 7 — 7 on top of a 4s inhale felt like strain
  exhaleMs: 8000,
  endMs: 2500,
};
```

Two things worth noticing as a reader of code:

- The **prescribed** breath lengths are the timing, not a fallback. The clips only say
  "Breathe in" (~1 s); the orb and these constants are the pacer.
- There is **naming drift** in the repo right now: this plan runs 4-6-8 over 4 cycles, while the
  service still labels the pattern `"4-7-8"` (`BreathingPattern`, the regexes,
  `BREATHING_PHASE_TOTALS`, and the system message sent in `continueAfterBreathing` which says
  "the guided 4-7-8 breathing just finished"). Nothing breaks — `BREATHING_PHASE_TOTALS` only
  feeds a count total the orb no longer uses when an exact duration is supplied — but the names
  now describe the old design. This is exactly the kind of thing to notice and decide about
  rather than trust. (See the exercise.)

### Building the step list

The machine is a **flat array of steps**, computed up front:

```ts
private buildSteps(plan: BreathingPlan): Step[] {
  const steps: Step[] = [];
  const shuffled = shuffle(AFFIRMATION_POOL);                 // one shuffle per program
  if (plan.preRollMs > 0) steps.push({ phase: "ready", clip: null, ms: plan.preRollMs });
  steps.push({ phase: "ready", clip: "ready", ms: plan.readyMs });
  for (let cycle = 0; cycle < plan.cycles; cycle++) {
    steps.push({ phase: "inhale",    clip: "inhale", ms: plan.inhaleMs });
    steps.push({ phase: "hold",      clip: "hold", stopAudio: true, ms: plan.holdMs });
    steps.push({ phase: "exhale",    clip: "exhale", ms: plan.exhaleMs });
    steps.push({ phase: "holdEmpty", clip: shuffled[cycle % shuffled.length], ms: AFFIRMATION_PAD_MS });
  }
  steps.push({ phase: null, clip: "end", ms: plan.endMs });     // null = orb → ambient
  return steps;
}
```

Design points:
- **The whole program is data.** Changing the exercise means changing this list, not editing
  control flow. That is what makes it auditable.
- `phase: null` on the last step is a **sentinel**: the orb returns to ambient *while* the
  closing line plays, so the visual transition leads the audio slightly.
- `stopAudio: true` on the hold exists because *queueing a clip does not stop the previous one*.
  The hold must be silent except its own one-word cue, so it force-stops first.
- **Affirmations are shuffled once per program**, so a session never repeats one until the pool
  is exhausted. And the renderer's comment explains why that's safe: the lines are written to be
  **position-independent** ("You're doing beautifully", never "one more"). Content and code
  constraints agreeing with each other.

### Sizing steps from real audio

```ts
private applyMeasuredDurations(): void {
  for (const step of this.steps) {
    if (!step.clip) continue;
    if (step.phase && BREATH_PHASES.has(step.phase)) {
      const cue = this.clips[step.clip];
      if (__DEV__ && cue && cue.durationMs > step.ms) {
        console.warn(`[Breathing] cue "${step.clip}" (${...}ms) is longer than its ${step.ms}ms ${step.phase} phase — shorten the line ... or lengthen the phase.`);
      }
      continue;                                    // breath length is PRESCRIBED
    }
    const clip = this.clips[step.clip];
    if (clip && Number.isFinite(clip.durationMs) && clip.durationMs > 0) {
      step.ms = Math.round(clip.durationMs) + (step.phase === "holdEmpty" ? AFFIRMATION_PAD_MS : 0);
    }
  }
}
```

Two categories, two rules: **cue** steps (inhale/hold/exhale) keep the prescribed breath length;
**speech** steps (ready, affirmations, end) are sized to *exactly* how long the recording takes,
read from the WAV header (Module 14). The dev-only warning is a nice touch: it makes a content
mistake (writing too long a cue line) fail loudly at runtime instead of subtly clipping audio.

### The tick

```ts
private tick = () => {
  if (!this.running) return;
  if (this.stepIndex >= this.steps.length) { this.finish(); return; }
  const step = this.steps[this.stepIndex];
  this.stepIndex++;
  this.timer = setTimeout(this.tick, step.ms);              // ① arm the clock FIRST
  if (step.clip) this.playClip(step.clip, step.stopAudio === true);   // ② then the slow thing
  else if (step.stopAudio) void this.stopPlayback();
  this.callbacks?.onPhase(step.phase, step.ms);             // ③ tell the orb: phase + exact ms
};
```

- ① **Arm before acting.** If you scheduled the next tick *after* awaiting playback, every step
  would drift later by however long the native call took, and 4 cycles later the orb and audio
  would be visibly apart.
- ② `playClip` is not awaited — deliberately fire-and-forget, so a slow enqueue can't stall the
  clock.
- ③ The orb is given the **exact duration**, so it tweens over the same interval the audio
  occupies (`breathingPhaseDurationMs` → `ActiveSamsaraOrb`). One clock, two consumers.

Note `tick = () => {...}` is an **arrow-function class property**, so `this` is bound and it can
be passed straight to `setTimeout` without `.bind`.

### Warming: doing the expensive work off the clock

```ts
async preloadClips(): Promise<void> {
  if (this.allClipsLoaded()) return;
  if (this.preloadPromise) return this.preloadPromise;        // dedupe concurrent callers
  this.preloadPromise = (async () => {
    const gen = this.generation;
    for (const [name, mod] of Object.entries(CLIPS)) {
      if (this.clips[name]) continue;
      const asset = Asset.fromModule(mod); await asset.downloadAsync();
      const base64 = await FileSystem.readAsStringAsync(asset.localUri ?? asset.uri, { encoding: Base64 });
      if (gen !== this.generation) return;                    // a stop ran mid-load
      const parsed = parseWavBase64(base64);
      if (parsed) this.clips[name] = {
        payloadBase64: Platform.OS === "android" ? parsed.pcmBase64
                        : upsample24kTo48k(parsed.pcmBase64, createPcm16StreamState()),
        durationMs: parsed.durationMs };
    }
  })().finally(() => { this.preloadPromise = null; });
  return this.preloadPromise;
}
```

The **platform conversion happens here, once**, not inside a phase. The comment gives the
reason: upsampling a ~10-second clip is ~1M string operations and would block the JS thread
mid-phase, "lagging the cue audio behind the orb and pushing the next step's timer late". This
is the single clearest example in the repo of *why* single-threaded JS forces you to think about
where CPU work happens.

Warming is triggered twice, opportunistically: on `connect()` for the test variant, and the
moment Samsara says "Are you ready?" in the live variant (`scanForBreathingCues`). By the time
the user says yes, the files are parsed and converted — zero load delay.

### The handover in

```ts
private handleReadyConfirmation() {
  if (!this.awaitingReadyConfirmation) return;      // gate
  if (this.breathingActive) return;                  // idempotent
  this.awaitingReadyConfirmation = false;            // one-shot: close the gate
  this.breathingActive = true;
  this.deterministicBreathing = true;                // ← the mute switch

  this.onBreathingActiveChange?.(true);                          // emitted SYNCHRONOUSLY
  this.onBreathingPhaseChange?.("ready", this.breathingPattern, 0);

  void (async () => {
    if (this.hasActiveResponse) this.sendEvent({ type: "response.cancel" });
    await this.interruptAI().catch(() => {});        // MUST be awaited (see Module 7)
    if (!this.deterministicBreathing) return;        // a stop landed while we awaited
    this.appliedSoundConfig = null;                  // the controller sets its OWN config
    await breathingController.start(DEFAULT_BREATHING_PLAN, {
      onPhase: (phase, durationMs) => this.onBreathingPhaseChange?.(phase, this.breathingPattern, durationMs),
      onComplete: () => this.finishDeterministicBreathing(),
    });
  })();
}
```

Five distinct techniques in twenty lines:

1. **Synchronous UI feedback, async work after.** The orb reacts the instant the finger lifts;
   the audio plumbing happens in the background. Users judge responsiveness by the first frame.
2. **`deterministicBreathing` is a mute gate** read in `handleMessage`:

   ```ts
   case "response.audio.delta": if (this.deterministicBreathing) { msg.delta = undefined; break; }
   ```

   Leftover audio from the cancelled response is *dropped* rather than played over the clips.
   It also blocks `beginUserTurn`, so a stray press can't stream mic audio into the exercise.
3. **Ordered teardown** — cancel the server response, await the local stop, *then* start.
4. **Re-check after await.**
5. **Explicit config invalidation** (`appliedSoundConfig = null`) so the live config is genuinely
   re-applied at the handover *out*, rather than assumed. Two owners of one engine must each
   declare when they take it.

And the failure path degrades:

```ts
} catch (e) { if (__DEV__) console.warn(...); this.finishDeterministicBreathing(); }
```

If the controller can't start, the session moves on to grounding rather than sitting in
breathing mode forever.

### The handover out

```ts
private finishDeterministicBreathing() {
  const wasActive = this.breathingActive;
  this.breathingActive = false; this.deterministicBreathing = false; this.breathingArmedPattern = null;
  if (wasActive) this.onBreathingActiveChange?.(false);
  this.setSessionPhase("grounding");
  this.continueAfterBreathing();
}

private continueAfterBreathing() {
  if (!this.isConnected || !this.ws) return;
  void this.applyLiveSoundConfig();     // reconfigure DURING the silence after the last clip
  this.slowVoiceForGrounding();
  this.sendEvent({ type: "conversation.item.create", item: { type: "message", role: "system",
    content: [{ type: "input_text", text:
      "[SYSTEM: breathing complete] ... Ask ONLY the first grounding question: \"Look around. Tell me 5 things you can see.\" " +
      "Then STOP and end your turn ... From now on, every turn is ONE question or ONE short reflection, then silence. ..." }]}});
  this.sendEvent({ type: "response.create" });
}
```

The **system-message injection** pattern is how the app steers a stateless-ish model: rather than
re-sending the whole prompt, it appends a message describing the new situation and requests one
response. Note the comment explaining a real regression: an earlier version of this nudge said
"continue into grounding… then move into cognitive restructuring", and the model did all five
grounding steps *and answered them itself* in one unbroken turn. The insight recorded there is
worth memorising:

> A model turn cannot pause mid-response to listen (there is no server VAD here — the user holds
> a button to reply), so "wait for an answer" can only mean "end the turn". One question per turn
> is that rule.

`startBodyPhase()` is the same technique applied to a second bug: the standing "one question per
turn" rule *forbade* PMR (which is instructions, not questions), so Phase 3 never ran and the
dead-air nudge pinned her there. The fix restates the turn contract in PMR's terms. Two lessons:
(a) instructions to a model interact, and can contradict; (b) an injection must be fired on
`response.done`, not at cue-detection time, because `response.create` while a response is in
flight is rejected.

That design has since moved one step further, and it is worth reading as an example of a state
machine being simplified once the problem was understood. Phase 3 (body relaxation) is now a
**monologue**: Samsara names a few places to soften and asks nothing, so the microphone is hidden
there — `SESSION_PHASES_WITH_MIC` is now `["grounding", "reframe"]`, and its comment spells out
the consequence:

> Note this means nothing the user does can end Phase 3, which is why the app drives Phase 4
> itself (see `startReframePhase`).

So `startBodyPhase()` arms `pendingReframeHandoff`, and the next `response.done` fires
`startReframePhase()`, which injects the cognitive-restructuring opener and hands the mic back:

```ts
"[SYSTEM: relaxation complete] ... Move into the final phase NOW. " +
'Say very close to exactly this, softly: "Your body is so much calmer now. What\'s been on your mind?" ' +
"Then STOP and end your turn and WAIT. The user has a microphone again from here ..."
```

The generalisable point: when a phase has **no user event that can end it**, the app must own the
transition. A phase whose only exit is "the user does something" plus a UI that offers nothing to
do is precisely the stranded state Module 6 warned about — and the fix is either give the user a
control, or drive the transition yourself. This code now does the latter, explicitly, in two
symmetric injections fired from the same `response.done` handler.

### Cancellation, three levels

```ts
private softStop() { /* clear timer, drop steps — KEEP clips (a restart reuses warm clips) */ }
private finish()  { /* stop engine, generation++, drop clips, fire onComplete */ }
stop()            { /* generation++, clear timer, drop steps, drop callbacks, stop engine, drop clips */ }
```

Three different "stops" for three different intentions, and the `generation++` in two of them is
what makes in-flight async work harmless. `stop()` is called from `connect()` (reset),
`stopBreathingVisual()` (disconnect, hard cutoff, session complete) — i.e. it must be safe at any
moment. It is, because every step is guarded.

### The visual and ambient layers ride the same phase

`SamsaraVoiceInput` drives two looping background sounds purely off `breathingPhase`:

```ts
setBed(ambientSoundRef.current,        active && state.breathingPhase === "inhale", 0.18);
setBed(exhaleAmbientSoundRef.current,  active && state.breathingPhase === "exhale", 0.35);
```

Loaded once on mount (so the first inhale has no load delay), volume-0 and paused when not
wanted. The hold owns no bed — so after its one-word cue it is genuinely silent, held by the orb
frozen at full size. **One state value (`breathingPhase`) drives three independent outputs:**
scripted voice, ambient beds, orb scale. That's the payoff of having a single source of truth.

## Under the abstraction

- **Why does pre-rendering sound like the live voice?** Because `render-breathing-audio.mjs`
  opens a **real Realtime WebSocket session** with the same model and voice (`gpt-realtime-2.1`,
  `marin`), sends each line as a conversation item with a "repeat exactly" instruction, captures
  `response.output_audio.delta`, and writes a 24 kHz mono WAV. Same engine ⇒ same timbre. It even
  checks the returned transcript and warns when the model drifted from the requested text, and if
  `OPENAI_API_KEY` is unset it writes **silent placeholder WAVs** so the app still builds. That
  last detail is a build-system courtesy: a missing secret must not break the bundle.
- **What is "deterministic" here, precisely?** Same steps, same durations, same audio bytes,
  every run — except the affirmation *choice*, which is randomised on purpose. Determinism is a
  property you apply where it matters, not everywhere.
- **`Asset.fromModule(mod).downloadAsync()`** — in a release build the WAV is inside the app, so
  this resolves a local URI; in development it may download it from Metro. Same code, two
  behaviours.

## Vocabulary check

- **"mute the AI"** — set `deterministicBreathing = true`, which (a) drops incoming audio deltas,
  (b) blocks push-to-talk, and (c) is checked after every await as a cancellation signal.
- **"warm the clips"** — call `preloadClips()` early so parsing and upsampling are already done.
- **"generation"** — a counter bumped on stop; async work compares its captured value and aborts
  if it changed. A hand-rolled `AbortController`.
- **"one-shot gate"** — `awaitingReadyConfirmation`: exactly one "yes" can start breathing, and a
  non-yes reply closes it so a stray "okay" later can't.
- **"hand-off"** — transferring ownership of the audio engine (and of the session's pacing)
  between the live model and the controller, with explicit config invalidation on both sides.
- **"pre-roll"** — the deliberate 2 s of silence after the tap, so the user can settle.

## Mental model

```
 tap "Let's regulate together"
   → startBreathingNow() → (test) speakGreetingThenBreathe → waitFor(playing) → waitFor(!playing)
   → handleReadyConfirmation()
        ├ gates: awaitingReadyConfirmation ✓ , breathingActive ✗
        ├ orb: breathingActive=true, phase="ready"        (SYNCHRONOUS)
        ├ mute: deterministicBreathing=true → audio deltas dropped, PTT blocked
        ├ response.cancel  →  await interruptAI()  →  appliedSoundConfig=null
        └ breathingController.start(DEFAULT_BREATHING_PLAN)
              steps: [ready 2000] [ready+clip 2500]
                     ×4: [inhale 4000] [hold 6000 stopAudio] [exhale 8000] [affirm ~measured]
                     [end 2500, phase=null]
              each tick: arm timer → play clip → onPhase(phase, ms)
                                                   ├─► orb tween (exact ms)
                                                   └─► ambient bed on/off
   → onComplete → finishDeterministicBreathing()
        ├ unmute, sessionPhase="grounding"
        └ continueAfterBreathing(): applyLiveSoundConfig (in silence) → system msg → response.create
```

## Check your understanding

1. Why is the breathing program a data array rather than a sequence of `await sleep()` calls?
   Name two things the array makes possible.
2. `tick` arms the next timer *before* playing the clip. Construct the drift that the opposite
   order would cause over four cycles.
3. Why is the platform conversion (`upsample24kTo48k`) done at preload rather than at playback?
   What single-threaded fact makes this necessary?
4. Explain the difference between `softStop()`, `finish()` and `stop()`, and why only two bump
   `generation`.
5. `deterministicBreathing` is checked in three unrelated places. Name them and say what each
   prevents.
6. Why must `startBodyPhase()` and `startReframePhase()` fire on `response.done` instead of when
   the cue is detected mid-stream?
6b. Phase 3 offers no microphone. Explain why that makes `startReframePhase` mandatory rather
   than optional, and what the user would experience without it.
7. The renderer writes silent placeholder WAVs when no API key is present. Argue for and against
   that choice.
8. Which parts of this flow are deliberately *not* deterministic, and why is that acceptable?

## Exercise

Resolve the naming drift, by hand and without changing behaviour. The plan now runs 4-6-8 over
4 cycles, but `BREATHING_PHASE_TOTALS['4-7-8']` in `services/samsara/types.ts` still declares
`{ inhale: 4, hold: 7, exhale: 8 }`. Update that entry's `hold` to `6` and add a one-line comment
explaining that these totals are only a fallback when no exact duration is supplied. Then answer
in writing: (a) trace whether this value can affect what the user sees today — follow
`breathingTotal` from `useSamsaraRealtime` into `ActiveSamsaraOrb` and say which prop actually
drives the tween; and (b) name every other place in the repo that still says "4-7-8" and decide,
with reasons, which of them should change.

---

# Module 16 — A catalogue of concurrency hazards, with this app's vocabulary

This module is a reference. Every phrase below appears in this codebase; each entry says what it
means *here*, the mechanism, and the user-visible symptom when it's wrong.

## 1. Race condition

**Meaning here:** two asynchronous things whose relative order isn't guaranteed, where one order
is wrong.
**Example:** a global `ExpoPlayAudioStream.stopSound()` from `interruptAI()` landing *after* the
first breathing clip was queued.
**Mechanism of the fix:** `await this.interruptAI()` before `breathingController.start(...)`.
**Symptom if wrong:** the orb animates in silence; the first cue never plays.

## 2. Stale state after `await`

**Meaning here:** by the time your continuation runs, flags may have flipped.
**Example:** `startBreathingAfterGreeting` awaits up to 15 s of playback checks, then
`if (!this.pendingBreathingGreeting || !this.isConnected) return;`
**Symptom if wrong:** breathing starts after the user has already pressed X and left.

## 3. Cancellation of un-cancellable work — the generation counter

**Meaning here:** `preloadClips` is reading eleven files; a stop happens; those reads can't be
aborted, so they must be *ignored*.
**Mechanism:** capture `const gen = this.generation` at the start; `stop()`/`finish()` do
`this.generation++`; after each await, `if (gen !== this.generation) return;`.
**Symptom if wrong:** clips from an abandoned session get stored and played into the next one.

## 4. Duplicate concurrent work — promise dedupe

**Mechanism:** `if (this.preloadPromise) return this.preloadPromise;` plus
`.finally(() => { this.preloadPromise = null; })`.
**Symptom if wrong:** eleven files parsed twice, on the JS thread, right when audio must be
smooth.

## 5. Re-entrancy

**Meaning here:** a function being called again before its first call finished.
**Examples:** `isSaving` in `sessionPersistence.flushSave` (with a one-slot queue afterwards);
`isSessionCompleting` in `completeSession`; `initialized` in `AuthService.initialize`;
`isEmergencyEnding` in `checkForEmergencyContent`.
**Symptom if wrong:** two aftercare navigations, two disconnects, doubled analytics.

## 6. Timer discipline: arm, store, clear, re-check

**Rules this codebase follows:** always store the handle; always `clear` before arming a second
one; always re-validate state inside the callback; always clear in `cleanup()`.
**Counter-example to look for in other code:** `setTimeout` whose handle is discarded — you can
never cancel it.
**Symptom if wrong:** Samsara nudging the user 22 s after the session ended.

## 7. Bounded everything

**Instances:** `MAX_CONSECUTIVE_SILENCE_NUDGES = 2`; `waitFor(..., timeoutMs)`;
`maxWait = 10000` in `completeSession`; `maxWait = 12000` for the crisis message; a 30 s safety
timeout in `finalizeStreamingPlayback`; `maxChunks` on `audioChunks`; `MAX_SESSIONS = 100`
server-side; 50-entry cap on transcriptions.
**Principle:** every wait, queue and retry has a ceiling, so a stuck dependency degrades instead
of hanging.

## 8. Two clocks for one concept

**Example:** `hasActiveResponse` (server generating) vs `isPlayingAudio` (speaker producing
sound). They overlap but neither implies the other.
**Symptom if conflated:** `response.cancel` sent when nothing is active → server error; or
playback not stopped on barge-in → Samsara talks over the user.

## 9. Ownership / mutual exclusion of a device

**Meaning here:** exactly one component may configure and feed the native audio engine at a time.
**Mechanism:** `appliedSoundConfig` as a claim token, invalidated at each handover;
`deterministicBreathing` as the mute gate; per-utterance `turnId`s.
**Symptom if wrong:** clip and live audio overlapping, or an `AVAudioEngine` deadlock.

## 10. Ordering during teardown: gate → stop → clean

`immediateCutoff()` sets `isConnected = false` **first**, so every in-flight callback becomes a
no-op, then fires stops without awaiting, then nulls the socket. Only afterwards does async
`cleanup()` unload sounds and delete files.
**Symptom if reversed:** you tidy up, then a late event restarts recording or playback.

## 11. Idempotence

**Meaning here:** safe to call twice. `cleanup()`, `stopBreathingVisual()`,
`clearSilenceNudge()`, `setSessionPhase()` (returns early if unchanged),
`FileSystem.deleteAsync(f, { idempotent: true })`.
**Why it matters:** teardown paths overlap (`onclose` → `cleanup`, and `disconnect()` →
`cleanup`), so double-calls are normal.

## 12. Debounce vs throttle

**Debounce** (wait for quiet): `sessionPersistence.saveSession` (2 s); Android's 1 s background
debounce in `useSamsaraRealtime`.
**Throttle-ish** (act at most every N): the iOS 50 ms streaming interval; Android's 250 ms
recording interval.

## 13. Backpressure and memory pressure

**Meaning here:** producer (network audio) faster than consumer (playback/JS), so buffers grow.
**Mechanisms:** `maxChunks` cap; `flushAudioQueue()`; `startAndroidMemoryMonitor` trimming
transcripts and partial text every 15 s after 2 minutes; streaming disabled on Android.
**Symptom if wrong:** the OS kills the app mid-session with no JS error.

## 14. Forward-only state transitions

```ts
private scanForSessionPhaseCues() {
  if (this.variant !== "test") return;
  if (this.sessionPhase !== "grounding") return;   // ← can only move grounding → body
  ...
}
```
The guard is on the *current phase*, not a one-shot boolean, so the same cue words appearing
later ("that tension you released") can't drag a reframe session back to body.

## 15. Deadlock

**Instance:** `expo-av`'s `Audio.Sound.createAsync` hanging while the live AI's `AVAudioEngine`
streams. Two subsystems each waiting on a resource the other holds.
**Fix used:** remove one from the contest — read WAV bytes with `expo-file-system` (no audio
session involvement) and play through the engine that already owns the session.

## 16. Fail-open vs fail-closed

**Fail-closed (good for security):** RLS enabled with no policy → nothing readable.
**Fail-open (good for UX):** missing NetInfo → assume online; missing gesture-handler → render a
plain `View`; font load error → proceed anyway.
**The judgement:** fail closed on access to data, fail open on optional features.

## 17. Heuristics on untrusted or generated input

**Instances:** `COGNITIVE_PHASE_INDICATORS`, `BREATHING_SETUP_LINE_RE`,
`USER_READY_CONFIRMATION_RE`, `PMR_HANDOFF_RE`, `EMERGENCY_PHRASES`, `checkIfNewUser()`'s
10-second window, the RMS echo gate.
**Discipline that makes them survivable:** each one is *narrow* (`EMERGENCY_PHRASES` requires the
exact phrase "contact emergency services"), *guarded* (one-shot gates, phase guards), and
*non-fatal* when it misses (there's always a clock or a nudge behind it).

## Check your understanding

1. For each of hazards 1, 3, 5 and 10, name the file and function in this repo where it's
   handled, and the symptom if it weren't.
2. Explain why `MAX_CONSECUTIVE_SILENCE_NUDGES` and `waitFor`'s `timeoutMs` are the same idea.
3. Give an example from the repo of a deliberate fail-open and a deliberate fail-closed, and
   justify each.
4. Why is a phase guard better than a one-shot boolean in `scanForSessionPhaseCues`?
5. Pick any heuristic in item 17 and describe a realistic input that defeats it, plus what
   catches the failure.

## Exercise

Audit for hazard 6 (timer discipline), by hand. Search the mobile codebase for `setTimeout(` and
`setInterval(` and list every call site where the returned handle is **not** stored. For each,
write one sentence on whether that's safe and why. (There are legitimate cases — a short sleep
inside an `await` chain needs no handle.) Do not change any code; produce the list.

---

# Module 17 — Rendering and animation: three drawing systems

## In plain English

This app draws in three different ways: normal UI views, vector shapes, and a real graphics
canvas. And it animates in two ways: on the JS thread, and on the UI thread. Knowing which is
which explains why some things stay smooth while JS is busy and others don't.

## The proper terms

- **View hierarchy** — native views (`UIView` / `android.view.View`) in a tree.
- **Fabric** — the New Architecture renderer; **shadow tree**; **JSI**.
- **Reconciliation** — React diffing and applying changes.
- **Declarative animation**, **shared value**, **worklet**, **UI thread**, **native driver**.
- **SVG** — declarative vector graphics. **Skia** — an immediate-mode 2D graphics library
  (Chrome's renderer).
- **Frame budget** — 16.7 ms at 60 fps (8.3 ms at 120).
- **Interpolation**, **easing**, **`useNativeDriver`**.

## Why it exists

You cannot draw an orb with soft noise and swirling wisps out of `<View>`s. You cannot animate
smoothly at 60 fps if every frame requires the JS thread — which, in this app, is periodically
busy converting audio. So the app picks a system per job.

## Where it lives

| System | Used for | Files |
| --- | --- | --- |
| Views + Flexbox | all layout | `src/primitives/{Box,Flex,Screen,Typography}.tsx`, `src/components/**` |
| `react-native-svg` | icons, the box-breathing track, gradients | `src/primitives/icon/**`, `screens/managingAnxiety/BreathingAnimation.tsx`, `HomeScreen.tsx` |
| Skia | the orb, aurora, garden sky, lanterns | `primitives/orb/ActiveSamsaraOrb.tsx`, `components/AuroraWaveBackground.tsx`, `components/garden/GardenSkyBackground.tsx`, `features/little-lights/canvas/**` |
| `Animated` (RN core) | box breathing | `screens/managingAnxiety/BreathingAnimation.tsx` |
| Reanimated | orb, screen transitions, lanterns | `ActiveSamsaraOrb.tsx`, flows' `Animated.View` + `FadeIn/FadeOut`, `features/little-lights/animations/**` |

## How it works

### Layout is Flexbox on native views

`primitives/Flex.tsx`, `Box.tsx`, `Screen.tsx` wrap `View` with a token vocabulary
(`px="default"`, `gap="lg"`, `bgColor="black"`) sourced from `primitives/{colors,spacing,radius}.ts`.
That's a **design system in code**: screens don't contain raw numbers, so a spacing change is
one edit. `primitives/responsive.ts` adds `getResponsiveOrbSize()` and `scaleVertical()` so a
small phone isn't a broken layout.

### RN `Animated` — the box-breathing screen

```ts
const logoScale = useRef(new Animated.Value(0)).current;
const progressAnim = useRef(new Animated.Value(0)).current;

const strokeDashoffset = progressAnim.interpolate({
  inputRange: [0, 1, 2, 3, 4],
  outputRange: [perimeter, perimeter * 0.75, perimeter * 0.5, perimeter * 0.25, 0],
  extrapolate: "clamp",
});

Animated.timing(settledOpacity, { toValue: 1, duration: 800, useNativeDriver: true,
                                  easing: Easing.out(Easing.ease) });
```

- `Animated.Value` is a number that lives (with `useNativeDriver: true`) on the **native** side,
  so the animation continues even if JS is busy.
- `interpolate` maps one driving value onto many outputs — here a 0→4 progress value becomes a
  stroke dash offset that walks around a rounded rectangle. That's how the "line drawing a
  square" effect works: not four animations, one.
- `useRef(new Animated.Value(0)).current` — created once, not per render.
- **Caveat:** the native driver only supports certain props (transform, opacity). Animating
  `strokeWidth` on an SVG element goes through JS.

And a lovely bit of product maths — haptics fire at the *centre of each corner*, not at the edge:

```ts
const SIDE_LENGTH = BOX_SIZE - BORDER_RADIUS * 2;              // 240
const CORNER_ARC = (Math.PI * BORDER_RADIUS) / 2;              // ~62.8
const HAPTIC_DELAY_FRACTION = (SIDE_LENGTH + CORNER_ARC / 2) / (SIDE_LENGTH + CORNER_ARC);  // ~0.897
const timeout = setTimeout(() => { if (isMounted) triggerHaptic(phase); }, phaseDuration * HAPTIC_DELAY_FRACTION);
hapticTimeouts.push(timeout);
```

Geometry deciding when a buzz happens — and note `hapticTimeouts` is an array so cleanup can
clear all of them, plus an `isMounted` flag (hazard 6 and hazard 2 from Module 16, in a screen).

### Reanimated + Skia — the orb

```ts
const generateBlobPath = (centerX, centerY, baseRadius, time, seed): string => {
  "worklet";
  const breathe = Math.sin(time * 0.6 + seed) * 0.04;
  const morph1 = Math.sin(time * 0.5 + seed * 0.7) * 0.12;
  ...
};
```

`"worklet"` is the marker the Babel plugin (Module 3) looks for. A worklet is compiled so it can
run in a **second JS runtime on the UI thread**, with its own copy of the values it captured.
Consequences worth understanding:
- It runs at display refresh rate, independent of the main JS thread. Audio work in
  `pcmAudio.ts` cannot stutter the orb.
- It can't touch the main runtime's mutable state. Data crosses via **shared values**
  (`useSharedValue`), which both runtimes can read.

Skia then draws with `<Canvas>`, `<Circle>`, `<Path>`, `<RadialGradient>`, `<BlurMask>`,
`<FractalNoise>`, `<Mask>` — the same primitives a browser uses internally: GPU-backed paths,
shaders, blurs. That's why an organic, grainy, blurred orb is possible at all; it would be
impossible with views.

The breathing integration is the key link back to Module 15:

```ts
breathingPhase?: BreathingOrbPhase | null;
breathingPhaseDurationMs?: number;   // when >0, tween over THIS duration exactly
const BREATHING_MIN_SCALE = 0.6, BREATHING_MAX_SCALE = 1.3;
const BREATHING_READY_SCALE = 0.55, BREATHING_READY_DURATION_MS = 1400;
const BREATHING_HOLD_PULSE = 0.04, BREATHING_HOLD_PULSE_MS = 2000;
```

Read the reasoning in the comments: the scale range is *wide* because a narrow range spread over
an 8-second exhale "reads as static", and the hold gets a small ±0.04 pulse so a 6-second freeze
looks alive rather than broken. Also note the legacy path (`BREATHING_COUNT_MS = 2500`,
`BREATHING_CUE_BREAK_MS = 1000`) with comments saying "MUST stay in sync with … in
samsaraRealtimeService.ts" — a coupling that the newer `breathingPhaseDurationMs` prop exists to
*remove*. Preferring "pass the exact number" over "keep two constants in sync" is a
generalisable lesson.

### Layout animations for navigation

```tsx
<Animated.View key={currentStep} entering={FadeIn.duration(300)} exiting={FadeOut.duration(200)}
               layout={LinearTransition.duration(250)} style={{ flex: 1, position: "absolute", ... }}>
```

Declarative enter/exit, driven by the `key` change (Module 6). `position: "absolute"` with all
insets 0 lets the outgoing and incoming screens overlap during the crossfade instead of pushing
each other around.

## Under the abstraction

- **What is a `<View>`?** A real `UIView`/`android.view.View`. Fabric keeps a C++ **shadow tree**,
  diffs it, and mutates the native tree — which is why deep trees cost more than flat ones.
- **Why does the JS thread matter for animation at all?** Because a JS-driven animation computes
  each frame's value in JS. If JS is blocked for 100 ms you drop ~6 frames. Native-driver and
  worklet animations don't ask JS anything per frame.
- **What is Skia actually doing?** Building GPU draw calls (paths, shaders, blurs) into a texture
  composited with the rest of the view tree. `FractalNoise` is a shader — the "grain" is computed
  per pixel on the GPU, not an image.
- **SVG vs Skia:** SVG is declarative and cheap for icons; Skia is imperative-ish and suited to
  per-frame procedural drawing. Using SVG for the orb's noise would mean thousands of elements.

## Vocabulary check

- **"worklet"** — a function compiled to run on the UI thread's separate JS runtime.
- **"shared value"** — the cross-runtime mutable box (`useSharedValue`) both threads read.
- **"native driver"** — hand an `Animated` timeline to the native side so JS isn't consulted per
  frame.
- **"interpolate"** — map an input range to an output range (progress → dash offset, scale → px).
- **"tween"** — animate smoothly between two values over a duration.
- **"canvas"** — a Skia drawing surface, not a view tree.

## Mental model

```
        JS THREAD                          UI THREAD                        GPU
 ─────────────────────────      ────────────────────────────      ────────────────────
 React render / reconcile        Reanimated worklet runtime        Skia draw calls
 audio upsampling  ← blocks      shared values ↔ animations        blurs, gradients,
 network events    ← blocks      native-driver Animated            fractal noise
        │                                  │
        └── setState / shared value ───────┴──► frames keep coming even if JS is busy
```

## Check your understanding

1. Why can the orb keep animating smoothly while `upsample24kTo48k` runs? Name the two mechanisms
   involved.
2. What does `"worklet"` do, and which build-time tool makes it work?
3. Explain the box-breathing `interpolate` from 0→4 into stroke dash offsets. Why one value
   instead of four animations?
4. Why does the navigation wrapper use `position: "absolute"` with `FadeIn`/`FadeOut`?
5. The orb has both `breathingTotal` (counts) and `breathingPhaseDurationMs` (exact ms). Which
   should win, and what class of bug does the exact-ms prop eliminate?
6. When would you choose SVG over Skia in this codebase?

## Exercise

By hand, in `ActiveSamsaraOrb.tsx`: change `BREATHING_HOLD_PULSE` from `0.04` to `0.02` and
`BREATHING_READY_DURATION_MS` from `1400` to `900`, then write down (a) exactly which moments of
a breathing session look different, and (b) whether either change can affect *audio* timing, with
the reasoning that lets you be sure. Then revert.

---

# Module 18 — Native modules and platform capabilities

## In plain English

A "native module" is compiled Swift/Kotlin exposed to your JavaScript under a name. Every
capability the phone has and JS doesn't — microphone, keychain, haptics, notifications, GPU
canvas — arrives this way.

## The proper terms

**Native module**, **Expo module**, **autolinking**, **JSI/TurboModule**, **permission**,
**usage description string**, **background mode**, **entitlement**, **patching**,
**graceful degradation**.

## Why it exists

JS has no syscalls. And these capabilities are also *governed*: the OS requires you to declare
intent (usage strings), ask at runtime (permission prompts), and sometimes obtain entitlements
(Apple Sign-In, push).

## Where it lives

- Declared: `apps/mobile/app.config.js` (`plugins`, `ios.infoPlist`, `android.permissions`).
- Generated: `ios/steadyself/Info.plist`, `ios/steadyself/steadyself.entitlements`,
  `android/app/src/main/AndroidManifest.xml`.
- Linked: `ios/Podfile` autolinking, `android/app/build.gradle` `autolinkLibrariesWithApp()`.
- Patched: `patches/@mykin-ai__expo-audio-stream@0.3.5.patch`.
- Guarded at runtime: `App.tsx` (`GestureRoot`), `ManagingAnxietyFlow.tsx` (`loadLittleLights`),
  `networkMonitor.ts`, `observability.ts` (`getDeviceModule`, `getConstants`), `oauth.ts`
  (`loadExpoModules`).

## How it works

### Declaring, requesting, and using — three separate steps

**Declare** (build time):

```js
infoPlist: {
  NSMicrophoneUsageDescription: "steadyself needs microphone access so you can speak with Samsara during voice sessions.",
  NSSpeechRecognitionUsageDescription: "...",
  NSPhotoLibraryUsageDescription: "...",
  UIBackgroundModes: ["remote-notification", "audio"],
}
android: { permissions: ["android.permission.RECORD_AUDIO", "android.permission.POST_NOTIFICATIONS",
                         "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK", ...] }
```

Miss the usage string and iOS **terminates your app** the instant you touch the mic — not an
exception you can catch. App Review also reads these strings, so they are user-facing copy.

**Request** (runtime):

```ts
const { granted } = await Audio.requestPermissionsAsync();
if (!granted) throw new Error("Microphone permission denied");
```

and in onboarding, a more forgiving version that never blocks the flow:

```ts
try { const { requestRecordingPermissionsAsync } = require("expo-audio");
      const { granted } = await requestRecordingPermissionsAsync(); micPermissionGranted = granted; }
catch { /* expo-audio not available */ }
try { const ESR = require("expo-speech-recognition");
      if (ESR && typeof ESR.requestPermissionsAsync === "function") { ... }
      else { speechPermissionGranted = true; }   // ← don't block onboarding
} catch { speechPermissionGranted = true; }
```

Note the philosophy: onboarding **must not** be a dead end because an optional module is missing.
The user is told what's missing via an `Alert` and moves on.

**Use:** only then can `Audio.Recording.createAsync` or `ExpoPlayAudioStream.startRecording`
succeed.

### `UIBackgroundModes: ["audio"]` is load-bearing

Without it, iOS suspends your process when the screen locks and audio stops. With it, audio
continues. Related: `expo-audio` is configured with `enableBackgroundPlayback: true`, and
`expo-keep-awake` exists in the dependency list for keeping the screen on. Also note
`staysActiveInBackground: false` in `initializeAudio` — the app deliberately *doesn't* keep the
session alive in background for the voice session, which is consistent with
`useSamsaraRealtime` disconnecting on real backgrounding.

### Defensive module loading, the pattern

```ts
const GestureRoot: React.ComponentType<...> = (() => {
  try { return require("react-native-gesture-handler").GestureHandlerRootView; }
  catch {
    if (__DEV__) console.warn("[App] react-native-gesture-handler is missing from this build — rebuild the native app to enable Little Lights.");
    return View;
  }
})();
```

The comment states the exact failure this handles: an OTA JS update can reference a native module
that isn't in the installed binary, and *at the app root* that import failure takes down the
whole app. Fallback: render a plain `View`, lose one feature. `ManagingAnxietyFlow` does the same
for the feature screen and even renders a user-facing explanation component
(`NativeRebuildNeeded`) telling them a rebuild is needed.

This is the crisp rule: **JS-only changes ship instantly; native changes need a store build.
Code that straddles the line must degrade.**

### Patching a dependency

Covered in Modules 2 and 14; the thing to retain is the decision procedure. Options were: fork
the library (maintenance forever), file an upstream issue (slow), or patch (fast, versioned,
brittle on upgrade). The repo chose patch, pinned to `0.3.5`, with the *reasoning* in the diff
itself so the next reader knows why.

## Under the abstraction

- **How does `ExpoPlayAudioStream.playSound(...)` reach Swift?** The Expo modules system registers
  a native class with a name and typed function signatures; JSI installs a host object so calling
  it invokes the Swift function (mostly) synchronously, without the old JSON bridge.
- **What does autolinking scan?** Installed packages' `expo-module.config.json` / podspecs. If a
  package isn't installed *where the script looks* (see pnpm, Module 2), it isn't linked — which
  is exactly what `fix-expo-symlinks.js` fixes.
- **Where do runtime permission prompts come from?** The OS, once, per permission. Your call
  either resolves from a cached answer or triggers the system dialog. Hence
  `expo-intent-launcher` in the dependency list — Android needs a way to send the user to
  Settings after a denial.

## Vocabulary check

- **"native module"** — compiled platform code callable from JS by name.
- **"autolinking"** — build-time discovery of which installed packages contain native code.
- **"usage description"** — the sentence iOS shows in the permission dialog; missing ⇒ crash.
- **"background mode"** — a declared exception to the OS suspending your app.
- **"stale binary"** — an installed app older than the JS bundle it's running, so a native module
  the JS expects doesn't exist.

## Mental model

```
 app.config.js (declare)  ──prebuild──►  Info.plist / AndroidManifest (+ entitlements)
 package.json (install)   ──autolink──►  Podfile/Gradle include native code
                                             │
 JS: Audio.requestPermissionsAsync() ────────┼──► OS dialog ──► granted?
 JS: ExpoPlayAudioStream.startRecording() ───┴──► Swift/Kotlin ──► hardware
 JS: require("optional-module") in try/catch ────► missing? degrade to a fallback
```

## Check your understanding

1. Three things must line up before the mic works. Name them and the failure mode of each.
2. Why is a missing `NSMicrophoneUsageDescription` worse than a denied permission?
3. Explain the `GestureRoot` pattern and the exact deployment situation it defends against.
4. What does `UIBackgroundModes: ["audio"]` change, and why does `initializeAudio` still set
   `staysActiveInBackground: false`?
5. Describe the tradeoff of patching a dependency versus forking it, using this repo's patch as
   the example.

## Exercise

By hand: `app.config.js` lists `android.permissions` including `RECORD_AUDIO` and
`POST_NOTIFICATIONS`. Pick one Android permission in that list that you believe is **not** needed
by any code you can find in `apps/mobile/src`, and write a short justification: which feature
would have needed it, what you searched for, and what you'd verify before removing it. Do not
remove it.

---

# Module 19 — Error handling, observability, analytics

## In plain English

Three different questions, three different systems: *What do I show the user when something
fails?* (error handling) *What happened in production?* (observability) *What are people
actually doing?* (analytics).

## The proper terms

**Error boundary**, **error taxonomy**, **error mapping**, **structured logging**, **log level**,
**breadcrumb**, **crash reporting**, **source maps**, **event taxonomy**, **PII**, **sampling**,
**graceful degradation**.

## Why it exists

You cannot attach a debugger to a stranger's phone. Everything you will ever know about a
production failure is what you decided in advance to record. And the *user* needs a sentence
they can act on, not a stack trace.

## Where it lives

- User-facing errors: `services/types/errors.types.ts`, `components/ErrorBoundary.tsx`,
  `SamsaraFlow`'s `SamsaraErrorFallback`.
- Structured logging: `services/core/logger.ts`.
- Crash reporting: `lib/sentry.ts` + `@sentry/react-native/expo` plugin.
- Product analytics: `lib/amplitude.ts` (a typed event union).
- Aggregation: `services/core/observability.ts` + `migrations/20260206000002_observability.sql`.

## How it works

### Three layers of user-facing failure

**1. Recover in place.** Most service calls swallow and continue where the failure isn't fatal:

```ts
try { await updateEpisode({ currentIntensity: intensity }); } catch { /* Update failed - continue anyway */ }
```

Losing an intensity data point must not block a user in distress from reaching the next screen.
The judgement is: *is this write essential to the user's goal?*

**2. Map to a sentence.** `AppError` + `ERROR_MESSAGES` (Module 9) so every surfaced message is
written once, deliberately.

**3. Contain a crash.** `ErrorBoundary` catches render-time exceptions in its subtree.
`SamsaraFlow` wraps voice and text screens with a *custom* fallback:

```tsx
<ErrorBoundary fallback={<SamsaraErrorFallback
    onRetry={() => setCurrentScreen("voice-input")}
    onSwitchToText={() => { track("Samsara_SwitchedToText", { from: "error_fallback" }); navigateTo("text-input"); }} />}>
  <SamsaraVoiceInput ... />
</ErrorBoundary>
```

That fallback is a *product* answer, not an apology: "Try Again" or "Use Text Chat". A crash in
the voice path becomes a route to the text path. Note also that the boundary is placed *inside*
the flow, so the flow itself survives — boundary placement determines how much of the app dies.

(Worth knowing the limit: error boundaries catch render/lifecycle errors, **not** async
rejections in timers or promises. Those need `.catch()` — which is why they're everywhere.)

### Logging with levels and structure

```ts
const entry: LogEntry = { level, service, operation, message, data, error, timestamp };
debug(...)  // dev only, returns immediately in production
info/warn/error(...)  // console in dev; queueLog(entry) in production
```

Structured (`service`/`operation`/`message` fields, not one string) so logs are filterable. The
production queue is bounded:

```ts
const MAX_QUEUE_SIZE = 100;
logQueue.push(entry); if (logQueue.length > MAX_QUEUE_SIZE) logQueue.shift();
```

An unbounded log buffer is a memory leak; dropping the oldest is the standard answer. And
`flushLogs()` is a `// TODO: Send to external service` — worth being honest about: production
logs are currently collected and discarded. Sentry covers crashes; the `observability` service
covers events/metrics to Supabase; this queue is the unfinished third path.

### Crash reporting

```ts
Sentry.init({ dsn: SENTRY_DSN, sendDefaultPii: true, enableLogs: false,
  environment: __DEV__ ? "development" : "production", enabled: !__DEV__,
  ignoreErrors: ["Network request failed", "Failed to fetch", "AbortError"] });
export const withSentryErrorBoundary = Sentry.wrap;
```

- `enabled: !__DEV__` — don't pollute production dashboards with your laptop.
- `ignoreErrors` — **noise reduction**. Transient network failures are expected on mobile; if
  they page you, you'll stop reading alerts. (Tradeoff: you also lose the signal if network
  errors spike.)
- `sendDefaultPii: true` deserves a hard look in a mental-health app: it attaches IP address and
  user context. Compare with the deliberate *exclusion* of email and display name from Amplitude
  in `authService`. The two decisions point in opposite directions, and that inconsistency is
  worth a decision rather than an accident.
- The Expo plugin uploads **source maps** at build time, which is what turns a Hermes bytecode
  stack trace back into `SamsaraVoiceInput.tsx:213`.

### Analytics as a typed contract

```ts
export type AmplitudeEvent =
  | "Auth_SignUp_Started" | "Auth_SignUp_Completed" | "Auth_SignUp_Failed"
  | "Samsara_SessionStarted" | "Samsara_SessionEnded" | "Samsara_SwitchedToText"
  | "mobile_breathing_exercises_started" | "mobile_confidence_action_completed"
  | ...;
```

A **string union**, so `track("Samsra_SessionStarted")` is a compile error. Analytics data is
famously ruined by typos and drift; the type system is the cheapest possible fix. Two more
things visible here:

- Two naming conventions coexist (`PascalCase_Verb` and `mobile_snake_case`). That's real
  organisational history (probably dashboards built against one scheme). Worth documenting, since
  a third convention would make it worse.
- A comment records that a *renamed feature kept its old event name* on purpose:

  > CONFIDENCE GARDEN (the exercise that replaced guided meditation; its start event is still
  > `mobile_guided_meditation_started` so the funnel keeps its history)

  That's analytics maturity: continuity of measurement beats naming tidiness.

### The observability service

`observability.ts` initialises Amplitude, keeps a bounded 50-item **breadcrumb** trail, collects
device info lazily (`getDeviceModule()` in a try/catch — Module 18's pattern again), records
performance metrics (`recordStartupTime` from `App.tsx`), and writes events to Supabase tables
defined in `migrations/20260206000002_observability.sql`. Breadcrumbs matter because "the crash"
is rarely informative; "the last 20 things that happened before the crash" usually is.

## Under the abstraction

- **How does an error boundary work?** React catches exceptions thrown during a child's render or
  lifecycle, calls `componentDidCatch`, and renders the fallback instead of the subtree.
- **What is a source map?** A mapping from minified/compiled positions back to original file and
  line. Without the upload, production stack traces are unreadable.
- **What does `track()` cost?** A queued network call, batched by the SDK. It is fire-and-forget
  and must never block UI — check that any `track` you add isn't awaited in a hot path.
- **Where does PII enter?** Anything derived from user content. Note this codebase never sends
  journal text or transcripts to analytics — only counts, ratings and event names. That's the
  right default for this domain.

## Vocabulary check

- **"breadcrumb"** — a small recorded step kept in a rolling buffer to give a crash context.
- **"log level"** — severity: `debug` (dev only), `info`, `warn` (expected problems),
  `error` (we don't understand this).
- **"ignoreErrors"** — a deny-list so known-noisy failures don't drown real ones.
- **"funnel"** — the ordered sequence of events you measure conversion across; renaming an event
  breaks it, hence the comment above.
- **"fallback UI"** — what renders when a subtree crashed.

## Mental model

```
 failure happens
   ├─ non-essential write?      → try/catch, continue           (user unaffected)
   ├─ user must be told?        → AppError → ERROR_MESSAGES     (one sentence, actionable)
   ├─ render exception?         → ErrorBoundary → fallback UI   (offer text chat instead)
   └─ unexpected?               → Sentry (+source maps, breadcrumbs, env, ignoreErrors)

 behaviour happens
   └─ track("Typed_Event", { props }) → Amplitude → funnels
                                      → observability → Supabase tables
```

## Check your understanding

1. Give an example from this repo of each: a swallowed error, a mapped error, and a contained
   crash. Justify each choice.
2. Why is `AmplitudeEvent` a string union rather than `string`? What class of bug does it kill?
3. What does `ignoreErrors: ["Network request failed", ...]` buy, and what does it cost?
4. `sendDefaultPii: true` in Sentry vs excluding email/name from Amplitude — reconcile these two
   decisions, and say what you'd do.
5. Why is the log queue capped at 100, and what is currently missing from that pipeline?
6. What does an error boundary *not* catch, and which convention in this codebase compensates?

## Exercise

By hand: add one analytics event correctly, end to end. In `lib/amplitude.ts`, add
`"mobile_breathing_phase_completed"` to the `AmplitudeEvent` union in the BREATHING section
(matching the neighbouring naming convention). Then find the place in `SamsaraVoiceInput.tsx`
where you could fire it once per completed breathing program (hint: an existing effect already
watches `state.breathingActive`) and write the `track(...)` call in a comment there — but do not
enable it. Then write down: what property would you include to make the event useful, and why
firing it per *phase* rather than per *program* would be a bad idea.

---

# Module 20 — Notifications and scheduling

## In plain English

The app can ask the OS to show a message at a future time, even when it isn't running. Those are
**local notifications**. (**Push** notifications, sent from a server, need a device token and a
push service.)

## The proper terms

**Local vs remote (push) notification**, **trigger**, **notification handler**,
**notification channel** (Android), **badge**, **permission**, **notification identifier**,
**rescheduling**, **idempotent scheduling**.

## Why it exists

A daily-practice app that never reminds you is a daily-practice app you use twice. Notifications
are the retention mechanism — and also the thing users hate most when done badly, hence the
per-type preferences.

## Where it lives

- `src/services/notifications/notificationService.ts` — content, config, scheduling.
- `App.tsx` — initialise, listeners, restore-from-preferences.
- `src/screens/onboarding/OnboardingEnableNotifications.tsx`,
  `src/screens/settings/NotificationsSettings.tsx` — the UI.
- Persistence: `user_preferences` columns (`daily_checkin_enabled`, `grounding_prompts_enabled`,
  `steady_plan_enabled`) + `migrations/20260328000000_align_notification_preferences.sql`.
- Declared: `app.config.js` `expo-notifications` plugin, `POST_NOTIFICATIONS`,
  `SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`, `UIBackgroundModes: ["remote-notification"]`.

## How it works

### Content as data, with rotation

```ts
const DAILY_CHECKIN_MESSAGES = [ { title: "How are you feeling?", body: "..." }, ...7 total ];
const GROUNDING_PROMPTS      = [ ...7 ];
const STEADY_PLAN_MESSAGES   = [ ...7 ];

const NOTIFICATION_CONFIG = {
  dailyCheckIn:    { hour: 8,  minute: 0,  messages: DAILY_CHECKIN_MESSAGES },
  groundingPrompt: { hour: 14, minute: 0,  messages: GROUNDING_PROMPTS },
  ...
};
```

Seven variants per type on rotation (with the index persisted in AsyncStorage under
`MESSAGE_INDEX_STORAGE_KEY`), so the same sentence doesn't arrive every morning. And note the
comment: *"change times or messages here without touching scheduling logic"* — **separating
content from mechanism**, the same instinct as `buildSteps` in the breathing controller.

### Scheduling

```ts
trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute }
```

A **daily trigger** is handed to the OS, which owns it from then on — the app doesn't need to be
running. `scheduleNotifications(prefs)` cancels and re-creates so the schedule always matches
preferences (idempotent scheduling; the alternative, incremental edits, drifts into duplicates).

### Restoring after reinstall or a new device

`App.tsx`:

```ts
useEffect(() => {
  if (!isAuthenticated) return;
  const restoreNotifications = async () => {
    const hasPermission = await checkPermissions();
    if (!hasPermission) return;
    const prefs = await api.preferences.get();
    await scheduleNotifications({ dailyCheckIns: prefs.daily_checkin_enabled,
                                  groundingPrompts: prefs.grounding_prompts_enabled,
                                  mySteadyPlan: prefs.steady_plan_enabled });
  };
  restoreNotifications();
}, [isAuthenticated]);
```

Why this matters: **scheduled notifications live on the device, preferences live on the server.**
Reinstall the app and the OS-level schedule is gone while the preference remains — so the app
re-derives the schedule from the server on every authenticated launch. That's the general shape
of "server state, local effect": on every start, reconcile.

Note the permission check first: scheduling without permission fails silently, so checking is
what keeps the logs meaningful.

### Handling taps and foreground arrivals

```ts
getLastNotificationResponse().then((response) => { if (response) { clearBadge(); ... } });
const responseCleanup = addNotificationResponseListener((response) => { clearBadge(); ... });
const receivedCleanup = addNotificationReceivedListener((notification) => { ... });
return () => { responseCleanup(); receivedCleanup(); };
```

Three distinct cases: (a) the app was **launched** by a tap (`getLastNotificationResponse` — a
one-time query, because the event fired before JS existed), (b) tapped while already running
(listener), (c) arrived while in the foreground (listener; the handler decides whether to display
it). Both listeners are cleaned up.

The comments make an interesting product decision explicit: taps don't deep-link anywhere.
*"The app is already open, so the current screen handles the user's context — no special
navigation needed."* For a calm-down app, hijacking the user's place mid-exercise would be worse
than doing nothing. Deliberate simplicity, documented.

## Under the abstraction

- **Who fires a scheduled notification?** The OS. Your process may be dead. That's why the
  content must be baked in at scheduling time — you cannot compute the text later.
- **Android channels** (`defaultChannel: "default"` in the plugin config) group notifications so
  users can mute a category rather than the whole app. Required on modern Android.
- **`SCHEDULE_EXACT_ALARM` / `RECEIVE_BOOT_COMPLETED`** exist because Android drops alarms on
  reboot and throttles inexact ones. Battery-optimisation settings can still delay them — a real
  limitation, not a bug you can fix.
- **Badges** are OS-level state, not app state, hence explicit `clearBadge()` calls.

## Vocabulary check

- **"trigger"** — the OS-side rule that decides when to fire (here: daily at hour:minute).
- **"identifier"** — the handle returned by scheduling, needed to cancel that specific one.
- **"restore"** — re-deriving the device-local schedule from server-side preferences at launch.
- **"rotation index"** — the persisted counter that picks today's wording.

## Mental model

```
 onboarding / settings toggle
     └─► api.preferences.update(...)  ──►  Postgres user_preferences   (source of truth)

 every authenticated launch
     └─► checkPermissions → api.preferences.get → cancel all → schedule DAILY triggers
                                                                    │ OS owns them
 later, app not running                                             ▼
                                                    OS shows notification (baked-in text)
                                                          │ tap
     App.tsx: getLastNotificationResponse / response listener → clearBadge (no deep link)
```

## Check your understanding

1. Why must notification content be decided at scheduling time rather than firing time?
2. Explain why `App.tsx` re-schedules on every authenticated launch. What breaks without it?
3. Distinguish the three tap/arrival cases and say why the launch case needs a *query* rather
   than a listener.
4. Why does `scheduleNotifications` cancel everything before re-creating?
5. Argue both sides of the "tapping a notification navigates nowhere" decision.

## Exercise

By hand, add a fourth message to `GROUNDING_PROMPTS`… and then don't. Instead: read
`NOTIFICATION_CONFIG` and the rotation code, work out what happens if one array has 8 entries
while the others have 7, and write down the answer plus the line of code that determines it. Then
add your 8th prompt only if your analysis says it is safe, and explain why.

---

# Module 21 — Prompts as build artifacts; AI as an unreliable component

## In plain English

The instructions given to the AI are as load-bearas any function in this app — and they're
plain English in a markdown file. This module is about treating that text as *code*: built,
versioned, and defended against.

## The proper terms

**Code generation**, **build step**, **single source of truth**, **template placeholder**,
**system instruction**, **prompt injection**, **non-determinism**,
**defensive parsing**, **fallback**, **contract between components**.

## Why it exists

Read the header of `apps/mobile/scripts/build-prompts.mjs`; it's a case study:

> Why not import the .md directly? It used to: `require("./prompt.md")` resolved through Metro's
> asset pipeline, which only works when "md" is in `resolver.assetExts`. This repo has two metro
> configs (root and apps/mobile) and whichever directory the bundler starts from decides which
> one loads, so the rule silently went missing and every session fell back to the compact
> safety-net prompt instead of the authored script.

That is a **silent failure**: the app worked, sessions ran, and Samsara was following the wrong
script. The fix removes the bundler from the equation entirely: a build step mirrors each `.md`
into a `.ts` module exporting the same string, and the app imports *that*.

```js
const escaped = text.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
const out = `/**\n * GENERATED FILE — DO NOT EDIT.\n * Source: ${name}.md ...\n */\nexport default \`${escaped}\`;\n`;
if (prev === out) { console.log(`[prompts] ${name}.ts up to date`); continue; }
writeFileSync(tsPath, out, "utf8");
```

Note the craft: exactly three characters need escaping inside a template literal; the file is
only written when it changed (so file watchers don't loop); generated files are **committed** so
a build never depends on having run the script; and the header shouts DO NOT EDIT. It runs
automatically from `pnpm start` / `ios` / `android` and root `pnpm ios`/`android`.

**A general principle:** if something must be correct, don't let it depend on a bundler
resolution rule you can't see. Compile it into something that cannot fail quietly.

## Where it lives

- Authored: `src/services/samsara/prompt.md` (live), `promptTest.md` (breathing-first).
- Generated: `prompt.ts`, `promptTest.ts`.
- Builder: `scripts/build-prompts.mjs`; wired into `package.json` scripts.
- Loader/filler: `src/services/samsara/promptLoader.ts`.
- Fallbacks: `samsaraRealtimeService.buildInstructions()`, `fallbackTestInstructions()`,
  `fallbackInstructions()`.
- The server-side equivalent: `BASE_SYSTEM_INSTRUCTION` in `functions/samsara-chat/index.ts`.
- Offline audio rendering: `scripts/render-breathing-audio.mjs`,
  `scripts/{level,repace}-breathing-audio.mjs`.

## How it works

### Placeholders as a typed-ish interface

```ts
export function fillSamsaraPrompt(template: string, firstName: string | null): string {
  const greetingLine = firstName ? `Hey... ${firstName}... I am here for you.` : `Hey... I am here for you.`;
  const aloneClause  = firstName ? `alone, ${firstName}.` : `alone.`;
  return template
    .replace(/\{\{greeting_line\}\}/g, greetingLine)
    .replace(/\{\{alone_clause\}\}/g, aloneClause)
    .replace(/\{\{first_name\}\}/g, firstName ?? "");
}
```

Both branches of every placeholder are written out, so a user with no name still gets a sentence
that reads naturally — and `promptTest.md` documents that requirement for its own authors:
*"empty if unknown — the lines below must still read naturally without it"*. That's a **contract
between the code and the prose**.

### The fallback, and why it keeps one exact sentence

```ts
private buildInstructions(): string {
  if (this.promptTemplate) return fillSamsaraPrompt(this.promptTemplate, this.userName);
  // variant-aware fallback...
}
```

With the comment above it spelling out the coupling:

> CRITICAL: prompt.md carries the VERBATIM "Are you ready?" cue line that
> `BREATHING_READY_PROMPT_RE` listens for. That gate is what arms — and the user's following
> "yes" is what starts — the deterministic breathing program. If the model is ever sent
> instructions WITHOUT that line, the gate never opens and the deterministic flow silently never
> runs (the model just counts aloud itself). So the fallback below keeps the gate too.

Sit with that: **a regular expression in TypeScript depends on a sentence in a markdown file.**
That is a real, invisible interface between two files in different languages. The mitigations
used are (a) say so loudly in a comment at both ends, and (b) make the fallback preserve the
contract. The stronger fix would be to derive the literal from one constant used by both — a good
thing to be able to propose in a review.

### Prompt engineering as system design

`promptTest.md` doesn't read like a chat message; it reads like a specification:

```
## Critical Rules
1. Speak softly, slowly, warmly...
2. NEVER repeat yourself...
3. You never announce phase numbers out loud. They are shown on screen, not spoken.
4. In Phase 1 you say the opening line and nothing more...
5. From Phase 2 onwards: ONE question per turn, then stop and wait for the answer.
```

Rules 3 and 5 exist because of the *app*, not the therapy: phase numbers are UI
(`SESSION_PHASE_LABELS`), and "one question per turn" is the only way to yield the floor when
there's no server VAD (Module 15). Also note Phase 1's instruction to stay **silent until the app
asks** — and the mechanism that enforces it: `promptAIGreeting()` simply sends nothing for the
test variant, because *the model only speaks when a response is requested*. Prompt and code
agreeing on the same behaviour, from both sides.

### Parsing generated text: the discipline

The app must detect things in Samsara's speech. Every detector is deliberately narrow and
guarded:

```ts
const BREATHING_READY_PROMPT_RE = /\bare you ready\b/i;                       // verbatim cue
const USER_READY_CONFIRMATION_RE = /\b(yes|yeah|yep|sure|okay|ok|ready|please|mh+|mm-hm|uh-huh)\b/i;
const PMR_HANDOFF_RE = /\b(?:release\s+(?:some\s+)?tension|shoulders\s+up\s+to\s+your\s+ears|you(?:'|’)?re\s+grounded)\b/i;
private static readonly EMERGENCY_PHRASES = ["contact emergency services", "please contact emergency services"];
```

- The user-confirmation regex is only consulted **while `awaitingReadyConfirmation` is true**, and
  a non-match closes the gate. So "okay" in a later sentence can't start breathing.
- `PMR_HANDOFF_RE` offers three alternative phrasings *and* is guarded on
  `sessionPhase === "grounding"`, so it can only ever move forward.
- `EMERGENCY_PHRASES` requires an exact clinical phrase — the comment says "Must match the exact
  safety response phrase to avoid false positives". A loose match here would eject users from
  sessions for saying something sad.

**The rule: pattern-matching generated text is acceptable only when the match is narrow, the
context is gated, and a miss degrades gracefully.** In this app there's always a clock or a nudge
behind the pattern.

### Two prompts, one switch

```ts
setVariant(variant: SamsaraPromptVariant) { this.variant = variant; }
const PROMPTS = { default: PROMPT_DEFAULT, test: PROMPT_TEST } as const;
```

`promptTest.md` was added so a breathing-first script could be trialled *without editing the
live one* — an **A/B variant** at the content layer, selected by a prop threaded from
`SamsaraFlow` (`variant = "test"`, now the default) down through `SamsaraVoiceInput` into the
service. And the type union means an unknown variant name is a compile error, not a runtime
fallback.

### Server-side prompt: the same job, less rigour

`BASE_SYSTEM_INSTRUCTION` in `samsara-chat/index.ts` is a ~200-line string literal with
`##### ABSOLUTE RULE #####` banners and repeated warnings ("⚠️ DO NOT SEND [SESSION_COMPLETE] IN
THIS PHASE ⚠️"). The shouting is evidence of a real fight with the model. It also defines an
out-of-band **protocol inside the text**:

- `[PAUSE]` → the client splits on it and sends each chunk as a separate message with an adaptive
  delay (`getAdaptiveDelay` in `useSamsaraText.ts` gives ~1 s per counted number).
- `[SESSION_COMPLETE]` → the client strips it and treats it as a state transition.

So the model's *text* carries control signals. That works, and its weakness is obvious: if the
model never emits the marker, the session never ends — which is exactly why `useSamsaraText` also
runs its own 10-minute timer. **Always have a mechanism that doesn't depend on the model
cooperating.**

Compare the two designs honestly: the voice path moved timing *out* of the model (deterministic
controller, client clock, injected system messages). The text path still asks the model to obey
formatting rules. The voice path is the more robust architecture, and knowing why is the point of
this module.

### Rendering audio offline: the same instinct, applied to voice

`render-breathing-audio.mjs` uses the model **at build time** rather than runtime: open one
Realtime session, ask for each line verbatim, capture the PCM, write WAVs, warn on drift, and
write silent placeholders if no key is present. Runtime gets deterministic files.

**The generalisable move: when output must be exact, move the model from runtime to build time
and check its work.**

## Under the abstraction

- **What is a system instruction?** Text sent once (here in `session.update.instructions`) that
  conditions everything after. It isn't a rule the model *can't* break — it's strong context.
- **Why can't the model keep time?** It emits tokens; it has no clock and no feedback about how
  long its speech took. `audio.output.speed` exists as a post-processing multiplier precisely
  because prompt wording can't control pace — and the comments record that 0.85 sounded glitchy
  on top of the upsampler, so it's currently 1.0 in both places.
- **Prompt injection**: user text becomes part of the model's input. The server-side
  `buildAIContext` is built from the DB rather than from client-supplied "context" for this
  reason. Anywhere you concatenate user content into instructions is a place to think about it.

## Vocabulary check

- **"variant"** — which authored script this session runs (`"default"` / `"test"`).
- **"cue line"** — an exact sentence the prompt requires, because code listens for it.
- **"injection"** (as used in this codebase) — appending a `conversation.item.create` system
  message mid-session to steer the next turn (`startBodyPhase`, `continueAfterBreathing`, the
  dead-air nudge). Different from "prompt injection" the attack — note the collision.
- **"safety-net prompt"** — the compact hard-coded fallback used if the authored script is empty.
- **"generated file"** — `prompt.ts` / `promptTest.ts`: never edit; edit the `.md` and rebuild.

## Mental model

```
 BUILD TIME                                RUNTIME
 ──────────                                ───────
 prompt.md  ──build-prompts.mjs──► prompt.ts ──import──► promptLoader.loadSamsaraPrompt(variant)
 promptTest.md ─────────────────► promptTest.ts                       │
                                                        fillSamsaraPrompt(template, firstName)
 render-breathing-audio.mjs ──► breathing-*.wav                      │
   (model used ONCE, output checked)                                  ▼
                                              session.update { instructions }
                                                                      │
                              ┌───────────────────────────────────────┴──────────────┐
                              │ transcript deltas scanned by NARROW, GATED regexes    │
                              │  BREATHING_READY_PROMPT_RE → warm clips, open gate    │
                              │  USER_READY_CONFIRMATION_RE → start deterministic run  │
                              │  PMR_HANDOFF_RE → phase=body, arm Phase 3 injection    │
                              │  EMERGENCY_PHRASES → let her finish, then exit          │
                              └───────────────────────────────────────────────────────┘
                              behind all of it: clocks and nudges that don't need the model
```

## Check your understanding

1. Describe the silent failure that motivated `build-prompts.mjs`, and explain why a string
   import cannot fail the same way.
2. `BREATHING_READY_PROMPT_RE` depends on a sentence in a markdown file. Name both ends of that
   contract, describe what happens if the sentence is reworded, and propose a change that makes
   the coupling explicit.
3. Why must `EMERGENCY_PHRASES` be narrow? Describe the harm of a loose match in this app.
4. Compare the voice path's approach to timing with the text path's `[PAUSE]` markers. Which is
   more robust and why? Name the safety net that protects the weaker one.
5. Why render the breathing clips at build time instead of asking the model at runtime? Give two
   reasons beyond timing.
6. `promptTest.md` tells the model not to speak until asked. What code enforces it?

## Exercise

By hand, make one prompt/code coupling visible. In `src/services/samsara/promptLoader.ts`, add an
exported constant `export const READY_CUE_LINE = "Are you ready?";` with a comment explaining
that `samsaraRealtimeService`'s `BREATHING_READY_PROMPT_RE` listens for this exact line and that
both `prompt.md` and the fallback instructions must contain it. Do **not** rewire the regex yet.
Then write down: how would you use this constant to make the coupling enforced rather than
documented, and what would you have to change in `prompt.md`'s authoring process for that to
work?

---

# Module 22 — One trace through the whole system

This module has no new concepts. It is the exam: a single user action followed end to end, naming
every layer. Read it, then try to reproduce it from memory.

**The action:** a returning user opens the app, taps the Samsara orb, taps "Let's regulate
together", breathes, answers two grounding questions, and reaches the quote screen.

### 1. Cold start

```
OS launches the signed binary
 → AppDelegate.didFinishLaunchingWithOptions → startReactNative(moduleName:"main")
 → Hermes executes main.jsbundle
     import react-native-reanimated  (worklet runtime)
     import ./src/polyfills          (atob/btoa)
     import App → module side effects:
         initSentry()                                    (lib/sentry.ts)
         createClient(...) + AppState listener            (lib/supabase.ts)
         new AuthService() → getSession() from SecureStore (chunked read)
     registerRootComponent(App)
 → React mounts App
     useFonts(...)   → native font registration
     useAuth()       → authService.subscribe → state {status:'loading'}
     effects: observability.initialize(), notifications, OAuth URL listener
 → authService resolves: status:'authenticated'
 → fonts loaded  →  SplashScreen.hideAsync()  →  recordStartupTime(ms)
```

### 2. Routing to home

```
OnboardingFlow: currentStep = "splash"
 → effect sees isAuthenticated && currentStep==="splash" && !isInAuthFlowRef
   && splashMinTimeElapsed (1s timer)  →  navigateTo("home")
useUser():    module cache miss → AsyncStorage → api.user.getProfile()
                GET /rest/v1/users?select=*  (RLS: WHERE auth.uid() = id)
useProgram(): api.program.getProgress()
                POST /rest/v1/rpc/get_program_progress  (server computes day + streak
                from timezone; may reset to Day 1 if a day was missed)
HomeScreen renders "Day N of 33" + SamsaraOrb (Skia)
```

### 3. Entering the session

```
tap orb → track("mobile_top_nav_item_clicked"...) → navigateTo("samsara")
SamsaraFlow mounts (variant defaults to "test"):
   useEffect: startEpisode({initialIntensity:5})
              → rpc create_episode → episodes row (time_of_day from get_time_of_day())
              track("Samsara_SessionStarted", { mode: "voice" })
   renders <ErrorBoundary fallback={SamsaraErrorFallback}><SamsaraVoiceInput variant="test"/>
SamsaraVoiceInput effects, in declaration order:
   setUserName(profile.display_name)
   setVariant("test")
   connect()          ← this order matters; connect() reads the variant
   loads the two ambient beds (volume 0, paused)
```

### 4. Connecting

```
samsaraRealtimeService.connect()
 ├ reset all breathing state; breathingController.stop()
 ├ initializeAudio(): requestPermissionsAsync + setAudioModeAsync
 │                    (playsInSilentModeIOS, allowsRecordingIOS)
 ├ loadSamsaraPrompt("test") → promptTest.ts (generated from promptTest.md at build time)
 ├ breathingController.preloadClips()  ← warm: 11 WAVs read, parsed, upsampled to 48k (iOS)
 ├ supabase.functions.invoke("samsara-realtime-token")
 │     → Deno: OPENAI_API_KEY → POST /v1/realtime/client_secrets → { value, expires_at }
 │     ← { token, model: "gpt-realtime-2.1" }
 └ new WebSocket("wss://api.openai.com/v1/realtime?model=…",
                 ["realtime", "openai-insecure-api-key.<token>"])
    onopen → isConnected = true → onStatusChange(ACTIVE) → hook setState → orb "listening"
    ← session.created
        configureSession()   session.update { instructions: filled prompt,
                                              audio: { input:{pcm 24k, whisper-1,
                                                              turn_detection: null},
                                                       output:{pcm 24k, marin, speed 1.0} } }
        startSessionTimer()  wrapUp @270s, end @300s (+90s extension if needed)
        startAudioRecording()  iOS: .wav + 50ms tail loop  |  Android: PCM callback @250ms
        promptAIGreeting()   test variant: SENDS NOTHING → she stays silent
```

### 5. The tap that starts breathing

```
tap "Let's regulate together"
 → handleRegulate: setHasBegunBreathing(true) → phase label appears; startBreathing()
 → startBreathingNow(): armedPattern="4-7-8"; awaitingReadyConfirmation=true
 → speakGreetingThenBreathe():
      conversation.item.create {role:"system", "Say ONLY this one line … 'Hey… <name>… I am here with you.'"}
      response.create
      void startBreathingAfterGreeting()
 ← response.created → hasActiveResponse=true → onSpeakingChange(true) → startStreamingPlayback(id)
                                                → upsampleState reset; applyLiveSoundConfig(48k)
 ← output_audio.delta ×N → upsample24kTo48k(chunk, state) → playSound(b64, turnId, pcm_s16le)
 ← output_audio.done → finalizeStreamingPlayback() → subscribe for isFinal
    startBreathingAfterGreeting: waitFor(isPlayingAudio, 5s) → waitFor(!isPlayingAudio, 10s) → 250ms
    re-check pendingBreathingGreeting && isConnected  →  handleReadyConfirmation()
```

### 6. The deterministic program

```
handleReadyConfirmation()
 ├ gate closed (awaitingReadyConfirmation=false); breathingActive=true;
 │  deterministicBreathing=true   ← audio deltas now DROPPED, push-to-talk BLOCKED
 ├ SYNCHRONOUS: onBreathingActiveChange(true); onBreathingPhaseChange("ready", …, 0)
 │              → orb contracts to 0.55 over 1400ms; status line = "breathing"
 └ async: response.cancel → await interruptAI() (clear turn queue + stopSound)
          re-check deterministicBreathing; appliedSoundConfig = null
          breathingController.start(DEFAULT_BREATHING_PLAN, {onPhase, onComplete})
              ensureSoundConfig(): iOS 48k + "regular" (no AGC ducking)
              steps: [ready 2000 silent] [ready 2500 +clip]
                     ×4: [inhale 4000] [hold 6000 stopAudio] [exhale 8000] [affirm ~measured]
                     [end 2500, phase=null]
              per tick: arm timer FIRST → playClip in 64000-char slices under a fresh turnId
                        → onPhase(phase, ms)
                             ├─► orb tweens over exactly ms  (breathingPhaseDurationMs)
                             └─► ambient bed: inhale bed on / exhale bed on / hold silent
 → onComplete → finishDeterministicBreathing()
      unmute; sessionPhase="grounding" → mic appears, label "Phase 2 · Grounding"
      continueAfterBreathing(): applyLiveSoundConfig() DURING silence; slowVoiceForGrounding()
        conversation.item.create {system: "Ask ONLY 'Look around. Tell me 5 things you can see.'
                                          Then STOP … ONE question per turn."}
        response.create
```

### 7. Two answered questions

```
hold mic → handlePressIn → beginUserTurn()
   clearSilenceNudge(); consecutiveSilenceNudges=0
   isPlayingAudio? interruptAI()   hasActiveResponse? response.cancel
   input_audio_buffer.clear; isUserSpeaking=true
   mic bytes now flow: append (base64 PCM 24k iOS / 16k Android)
release → handlePressOut → heldMs ≥ 250 → commitUserTurn()
   input_audio_buffer.commit → response.create ; setIsProcessing(true) → dots
 ← response.created → isProcessing cleared when isSpeaking → waveform
 ← transcript.delta → scanForBreathingCues (no-op) + scanForSessionPhaseCues
 ← input_audio_transcription.completed → addTranscription("user", …) (capped at 50)
 ← response.done → hasActiveResponse=false → scheduleSilenceNudge() (22s, max 2)
 …repeat…
 ← "Let's release some tension from your body." → PMR_HANDOFF_RE (phase==="grounding")
      sessionPhase="body" → MIC HIDDEN (monologue) ; pendingBodyHandoff=true
 ← response.done → startBodyPhase(): injects the relaxation script; pendingReframeHandoff=true
 ← response.done → startReframePhase(): "Your body is so much calmer now. What's been on your
                    mind?" → checkForCognitivePhase matches → sessionPhase="reframe", mic back
```

### 8. Ending and aftercare

```
sessionTimer @300s (or +90s) → isSessionEnding=true → endSessionSilently() → completeSession()
   guard isSessionCompleting; poll isPlayingAudio (≤10s, 200ms) ; +500ms buffer
   stop/unload sound; delete temp file; onSpeakingChange(false)
   disconnect() → immediateCutoff() [gate flags → native stops → ws.close()] → cleanup()
   callback → SamsaraVoiceInput.onComplete → SamsaraFlow:
        track("Samsara_SessionEnded", {mode:"voice"}); markFirstSessionCompleted()
        → rpc update_user_context { hasCompletedSamsaraSession: true }
        navigateTo("feelings-before")
FeelingsBefore slider → intensity = clamp(10 - value*2, 1, 10)
   → rpc update_episode { p_current_intensity }
FeelingsAfter        → rpc end_episode { p_final_intensity, p_aftercare_rating }
   (server computes duration_ms, time_to_relief_ms; CHECK constraints enforce 1..10)
CareLink → QuoteScreen (getQuoteForToday() — same quote all day)
   "Go to the next exercise" → onStartSession → OnboardingFlow.navigateTo("managingAnxiety")
back to home → handleBack → refetchProgress() → Home shows the new day state
```

## Check your understanding

1. Redraw sections 4–6 from memory. Then check: which steps happen **synchronously** on the tap,
   and which are async?
2. Name every point in this trace where data crosses a trust boundary, and what validates it.
3. The user backgrounds the app during section 7. Trace exactly what happens, and what they see
   when they return.
4. Name three separate mechanisms in this trace that ensure the session ends even if the model
   misbehaves.
5. Where in this trace could a value be lost without the user noticing? (Look for
   `catch { /* continue anyway */ }`.) Is that the right call in each case?

## Exercise

Draw this trace on paper as a swimlane diagram with five lanes: **UI**, **hooks**, **services**,
**native**, **network/server**. Then mark every arrow that crosses from services → native and
from services → network. Count them. Write one sentence on why that count is the best available
measure of how hard this feature is to test.

---

# Module 23 — Failure atlas: what could break, and where you'd look

Diagnostic skill is separate from building skill. This table is organised by **symptom**, because
that's what you'll actually be handed.

| Symptom | Likely causes | Where to look first |
| --- | --- | --- |
| App shows a blank screen on launch | fonts never resolved and `fontError` not handled; auth `getSession()` hanging; a module-scope throw (e.g. `constants/supabase.ts` in a prod build with no env) | `App.tsx` render gate; `constants/supabase.ts`; Sentry |
| Splash never dismisses | `initialLoadCompleteRef` never set because `authLoading` stays true | `App.tsx` splash effect + `authService.initialize` |
| Logged-in user briefly sees Welcome | `splashMinTimeElapsed` / ordering in the auth effect | `OnboardingFlow` auth effect |
| Signup skips consent + mic screens | `isInAuthFlowRef` not set, so "just became authenticated" teleports to home | `OnboardingFlow.handleGetStarted` |
| Previous user's name after re-login | profile cache not cleared | `clearUserProfileCache()` in `authService.signOut` |
| "Permission denied"/empty lists for everything | expired session, or RLS policy missing on a new table | `errors.types.mapSupabaseDatabaseError` (`42501`), the table's migration |
| RPC returns "function does not exist" | migration not applied, or PostgREST schema cache stale | `supabase db push`; `20260320100001_refresh_schema_cache.sql` |
| Voice session won't start | edge function missing `OPENAI_API_KEY`; token endpoint changed; mic permission denied | `samsara-realtime-token` logs; `connect()`'s double error check |
| Samsara silent for the whole session | prompt text empty → fallback prompt without the cue line; or `promptTest.ts` not regenerated | `promptLoader` warn log; `pnpm prompts:build` |
| Breathing never starts | "Are you ready?" line missing from the prompt (gate never opens); or `awaitingReadyConfirmation` dropped by a non-yes reply | `BREATHING_READY_PROMPT_RE`, `handleReadyConfirmation` |
| Orb animates but no breathing voice | clips failed to load; turnId reuse; payload too large; a global `stopSound` racing the first clip | `preloadClips` warns; `playClip` chunking; the awaited `interruptAI()` |
| Audio clicks / "breaking up" | resampler state reset per chunk; odd-byte chunk dropped; JS thread blocked during a phase | `pcmAudio.ts` (`prevSample`, `carryByte`); preload-time conversion |
| Samsara comes out of the earpiece | the `.videoChat` patch not applied (dependency bumped past 0.3.5) | `pnpm.patchedDependencies`; `ios/Pods` |
| Samsara talks over the user | echo gate threshold; barge-in didn't cancel; nudge fired late | `calculateRMS` gate; `beginUserTurn`; `scheduleSilenceNudge` fire-time guards |
| Session re-greets mid-conversation | `inactive` treated as background → disconnect + reconnect | `useSamsaraRealtime` AppState logic |
| Session freezes on a phase | a phase with no mic and no app-driven transition | `SESSION_PHASES_WITH_MIC`, `startBodyPhase`/`startReframePhase` |
| App vanishes mid-session on Android | OOM from audio buffers | `maxChunks`, `flushAudioQueue`, `startAndroidMemoryMonitor` |
| "RNGestureHandlerModule could not be found" | OTA JS newer than the native binary | `App.tsx` `GestureRoot`; rebuild natively |
| Notifications stop after reinstall | device schedule gone; preferences still on server | `App.tsx` restore effect |
| Day counter resets unexpectedly | continuous-day logic + user timezone | `get_program_progress`, `fix_day_progression_calendar.sql` |
| Analytics funnel breaks | event renamed | `AmplitudeEvent` union; the "kept the old name" comment |
| Text chat never ends | `[SESSION_COMPLETE]` never emitted | `useSamsaraText`'s own 10-minute timer |
| Two devices show different streaks | client-side computation instead of RPC | `api.program.*` — all RPCs, by design |

## How to debug something you've never seen

1. **Reproduce and localise.** Which layer? Look at the symptom's *form*: a red screen is JS, a
   silent app death is native/OOM, an empty list is usually auth/RLS, a hang is usually an
   unbounded await.
2. **Follow the state, not the code.** Ask "which flag should be true right now?" This codebase
   is flag-driven; print the flags (`isConnected`, `hasActiveResponse`, `isPlayingAudio`,
   `deterministicBreathing`, `sessionPhase`) and the answer usually appears.
3. **Check the boundaries in order:** JS → native module → network → server → third party. Each
   has its own log (`__DEV__` console, Xcode/logcat, Sentry, `supabase functions logs`, provider
   dashboards).
4. **Suspect ordering before logic.** Most bugs recorded in this repo's comments were ordering
   and cancellation, not wrong arithmetic.
5. **Ask whether it's an interface drift.** A provider renamed an event; a package bump dropped a
   patch; a prompt line was reworded; an env var is missing in one build profile.

## Check your understanding

1. A user reports "the breathing exercise is silent but the circle still moves". List your first
   four checks, in order, with the reason for each.
2. Which symptoms above would produce **no** Sentry event at all? Why?
3. You add a table `mood_logs` and reads return empty for everyone. What's your first hypothesis?
4. Sessions started re-greeting users mid-conversation after an OS update. Where do you look and
   what do you print?
5. Give two symptoms whose root cause is a *dependency upgrade* rather than your own code.

## Exercise

Pick any three rows of that table. For each, write down (a) the single log line or printed flag
you would add to confirm the diagnosis, and (b) exactly where you'd put it. Then add just one of
those three log lines to the code, in the file's existing `if (__DEV__)` style.

---

# Module 24 — Capstone

## Part A — Explain it aloud

Record yourself (or write) answering these without looking. Each should take 3–5 minutes.

1. **The four programs.** What are they, where does each run, what can each one *not* do, and why
   is `samsara-realtime-token` the hinge between two of them?
2. **From save to phone.** Trace a one-line change in a `.tsx` file all the way to a user seeing
   it, twice: once via a store release and once via OTA. Where do they diverge, and what kind of
   change cannot use the second path?
3. **Who owns the truth.** For each of: the user's display name, today's program day, the current
   auth session, whether Samsara is speaking, and how long an inhale lasts — say where the
   authoritative copy lives, who caches it, and how the cache is invalidated.
4. **Why the AI is muted.** Explain the breathing hand-off to a designer, then to an engineer.
   The designer version should be about the user's experience; the engineer version should mention
   gates, ordering, and cancellation.
5. **Concurrency.** Pick three of: race condition, cancellation, re-entrancy, debounce, memory
   pressure. For each, name the code in this repo that handles it and the symptom if it didn't.
6. **The trust boundaries.** Name every place untrusted input enters (user text, deep links,
   model output, third-party responses) and what validates each.
7. **What you'd change.** Three things in this codebase you believe are wrong or risky, with your
   reasoning and what you'd do instead. (Candidates worth considering: `getUserIdFromAuth` not
   verifying the JWT; `sendDefaultPii: true`; the unused `ai-provider.ts`/`rate-limiter.ts`
   duplication; in-memory server session state; `user_context` schema drift; the prompt-to-regex
   coupling; the `"4-7-8"` naming after the plan became 4-6-8; the unfinished `flushLogs()`.)

## Part B — Build something small, alone

Each of these touches every layer. Do them without AI. Pick one.

**1. A per-session "phases completed" record.**
- Migration: add a `session_phases TEXT[]` column to `episodes` with a comment.
- SQL: extend `end_episode` to accept `p_session_phases`.
- Client: add the parameter to `api.episodes.end`.
- Service: have `samsaraRealtimeService` accumulate each `setSessionPhase` value.
- Wire it through `SamsaraFlow`'s `endEpisode` call.
- Then write down: what happens to old rows, and what happens if the app sends the parameter
  before you deploy the migration?

**2. A configurable breathing plan.**
- Give `BreathingPlan` a `label: string`.
- Add a second exported plan (e.g. a gentler 4-4-6 × 3).
- Thread a `plan` option from `SamsaraVoiceInput` → `useSamsaraRealtime` → `startBreathingNow`.
- Then write down: which module-15 invariants must still hold for any plan you add (think about
  cue length vs phase length, and the dev warning that checks it)?

**3. An offline banner.**
- Use `networkMonitor` (already written) to render a dismissible banner in `SamsaraVoiceInput`.
- Decide, and justify in writing: should losing the network end the voice session immediately, or
  wait? What does the existing code do today, and what does `ignoreErrors` in Sentry tell you
  about how common this is?

## Part C — Self-assessment

You have finished this curriculum when you can, with the repo open:

- [ ] Point at any file in `src/services` and say what would break if you deleted it.
- [ ] Explain any `useRef` in the codebase and why it isn't `useState`.
- [ ] Find every timer in a file and say what cancels it.
- [ ] Read a `try/catch` and say whether swallowing the error is correct there.
- [ ] Say which layer a given piece of logic belongs in, and why.
- [ ] Predict, before running it, whether a change needs a JS reload, a native rebuild, or a
      migration.
- [ ] Look at a comment describing a past bug and re-derive the bug from the code.
- [ ] Name the trust boundary any given function sits on.
- [ ] Explain to a non-engineer why the breathing exercise is not generated by the AI.

## A closing note on how this codebase teaches

Much of what you have just read did not come from the code — it came from the **comments**, which
in this repo consistently record *why*, and often *what went wrong before*. Examples worth
rereading as writing, not just as documentation:

- `pcmAudio.ts`'s header, which names three bugs, quantifies one optimisation as "~1.15x", and
  explicitly tells you **not** to remember it as the fix for glitching.
- `breathingController.ts`'s note that sharing one `turnId` "played the 'ready' cue and then
  silently muted every cue after it — the orb kept perfect time to no voice at all".
- The deleted `CLOSING_INDICATORS` block in `samsaraRealtimeService.ts`, kept as a comment
  explaining why matching goodbye phrases was actively harmful.
- `build-prompts.mjs`'s explanation of two competing Metro configs silently disabling the real
  prompt.
- `useSamsaraRealtime.ts`'s paragraph on why iOS `inactive` is not `background`.

Each of those is a bug that cost someone real time, written down so it costs no one that time
again. That habit — recording the reasoning and the failure, next to the code, at the moment you
understand it — will make you a better engineer faster than any single technique in this document.
