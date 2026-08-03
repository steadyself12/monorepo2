const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

// Watch all files in the monorepo
config.watchFolders = [monorepoRoot];

// Resolve modules from monorepo root node_modules
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(monorepoRoot, "node_modules"),
];

// Add .mjs to source extensions so Metro can resolve @google/genai/web
config.resolver.sourceExts.push("mjs");

// Bundle .md files as assets so they can be required and read at runtime
// (e.g. the Samsara session prompt in src/services/samsara/prompt.md, loaded
// via expo-asset + expo-file-system in samsaraRealtimeService).
config.resolver.assetExts.push("md");
// Bundle the inhale ambient .m4a as an asset (expo-av Sound via require()).
// Defensively pushed — expo's default assetExts usually includes m4a, but a
// duplicate entry is harmless and guarantees the require() resolves.
config.resolver.assetExts.push("m4a");
// Bundle the deterministic breathing .wav clips as assets (expo-av Sound via
// require() — see breathingController.ts). Same defensive push as m4a above.
config.resolver.assetExts.push("wav");

// Force critical modules to resolve from consistent locations
// react-native-worklets is hoisted to monorepo root by pnpm
config.resolver.extraNodeModules = {
  "react-native-reanimated": path.resolve(
    projectRoot,
    "node_modules/react-native-reanimated",
  ),
  "react-native-worklets": path.resolve(
    monorepoRoot,
    "node_modules/react-native-worklets",
  ),
  "react-native": path.resolve(projectRoot, "node_modules/react-native"),
  react: path.resolve(projectRoot, "node_modules/react"),
};

// Fix resolution for @google/genai/web package
config.resolver.resolveRequest = (context, realModuleName, platform) => {
  // Handle @google/genai/web import
  if (realModuleName === "@google/genai/web") {
    const webIndexPath = path.resolve(
      __dirname,
      "node_modules/@google/genai/dist/web/index.mjs",
    );
    return {
      type: "sourceFile",
      filePath: webIndexPath,
    };
  }

  // Use default resolution for everything else
  return context.resolveRequest(context, realModuleName, platform);
};

module.exports = config;
