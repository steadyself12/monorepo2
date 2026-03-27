# SteadySelf Mobile App: Tech Stack & Deployment Guide

## Table of Contents

1. [Tech Stack Overview](#1-tech-stack-overview)
2. [Native Modules & Configuration](#2-native-modules--configuration)
3. [Local Development Setup](#3-local-development-setup)
4. [Build & Deployment](#4-build--deployment)
5. [App Store Submission](#5-app-store-submission)
6. [Environment Variables](#6-environment-variables)
7. [Troubleshooting](#7-troubleshooting)

---

## 1. Tech Stack Overview

### Core Framework

| Package      | Version | Purpose              |
| ------------ | ------- | -------------------- |
| React Native | 0.81.5  | Mobile framework     |
| Expo         | 54.0.33 | Development platform |
| TypeScript   | 5.9.2   | Type safety          |
| React        | 19.1.0  | UI library           |

### Native Architecture

- **New Architecture**: Enabled (`newArchEnabled: true`)
- **JavaScript Engine**: Hermes
- **iOS Minimum**: 15.1
- **Android Target**: API 34+

### UI & Animation

| Package                    | Version | Purpose                                |
| -------------------------- | ------- | -------------------------------------- |
| @shopify/react-native-skia | 2.5.1   | GPU-accelerated graphics (Samsara orb) |
| react-native-reanimated    | 4.2.2   | High-performance animations            |
| react-native-svg           | 15.12.1 | SVG rendering                          |
| expo-blur                  | 15.0.8  | Blur effects                           |
| expo-linear-gradient       | 15.0.8  | Gradient backgrounds                   |

### Audio & Speech

| Package                   | Version | Purpose                            |
| ------------------------- | ------- | ---------------------------------- |
| expo-av                   | 16.0.8  | Audio/video playback               |
| expo-speech               | 14.0.8  | Text-to-speech (Samsara responses) |
| @react-native-voice/voice | 3.2.4   | Speech-to-text recognition         |

### Backend & Data

| Package                                   | Version | Purpose                    |
| ----------------------------------------- | ------- | -------------------------- |
| @supabase/supabase-js                     | 2.89.0  | PostgreSQL + Auth          |
| @google/genai                             | 1.37.0  | Google Gemini 2.0 Flash AI |
| @react-native-async-storage/async-storage | 2.2.0   | Local session storage      |

### Authentication

| Package                   | Version | Purpose                         |
| ------------------------- | ------- | ------------------------------- |
| expo-apple-authentication | 8.0.8   | Sign in with Apple (iOS)        |
| expo-web-browser          | 15.0.10 | OAuth web flows                 |
| expo-linking              | 8.0.11  | Deep linking for auth callbacks |

### Fonts

- DM Serif Display (headers)
- DM Serif Text (body italic)
- Rubik (body text)

---

## 2. Native Modules & Configuration

### High-Complexity Modules (Require Special Handling)

| Module                     | Complexity | Requirements                    |
| -------------------------- | ---------- | ------------------------------- |
| react-native-reanimated    | HIGH       | Babel plugin required           |
| @shopify/react-native-skia | HIGH       | Custom Metro resolver, prebuild |
| @react-native-voice/voice  | MEDIUM     | Microphone permissions          |
| expo-apple-authentication  | MEDIUM     | iOS entitlements                |

### babel.config.js (CRITICAL)

```javascript
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: ["react-native-reanimated/plugin"], // MUST be last
  };
};
```

### metro.config.js

```javascript
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

// Monorepo support
config.watchFolders = [monorepoRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(monorepoRoot, "node_modules"),
];

// @google/genai web support
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === "@google/genai/web") {
    return {
      filePath: path.resolve(
        monorepoRoot,
        "node_modules/@google/genai/dist/web/index.mjs",
      ),
      type: "sourceFile",
    };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
```

### iOS Permissions (app.json)

```json
{
  "ios": {
    "infoPlist": {
      "NSSpeechRecognitionUsageDescription": "SteadySelf uses speech recognition to allow you to speak with Samsara.",
      "NSMicrophoneUsageDescription": "SteadySelf needs microphone access for voice sessions.",
      "ITSAppUsesNonExemptEncryption": false
    }
  }
}
```

### Android Permissions (app.json)

```json
{
  "android": {
    "permissions": [
      "android.permission.RECORD_AUDIO",
      "android.permission.INTERNET"
    ]
  }
}
```

---

## 3. Local Development Setup

### Prerequisites

```bash
# Required
- Node.js 18+
- pnpm 10.0.0 (npm install -g pnpm@10.0.0)
- Xcode 15+ (iOS)
- Android Studio (Android)
- Supabase CLI

# Install Supabase CLI
brew install supabase/tap/supabase
```

### Initial Setup

```bash
# Clone and install
git clone <repo>
cd monorepo
pnpm install

# Generate native projects (required for native modules)
cd apps/mobile
npx expo prebuild --clean
```

### Start Development

```bash
# Terminal 1: Start Supabase (backend)
cd apps/cloud
supabase start

# Terminal 2: Start Metro (mobile)
cd apps/mobile
pnpm start

# Run on devices
pnpm ios        # iOS simulator
pnpm android    # Android emulator
pnpm web        # Web browser

# Or from monorepo root (parallel)
pnpm dev
```

### Physical Device Testing

```bash
# iOS device (connected via USB)
npx expo run:ios --device

# Android device
npx expo run:android --device
```

---

## 4. Build & Deployment

### EAS Build Configuration (eas.json)

```json
{
  "cli": {
    "version": ">= 16.28.0",
    "appVersionSource": "remote"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal"
    },
    "development-simulator": {
      "developmentClient": true,
      "distribution": "internal",
      "ios": { "simulator": true }
    },
    "preview": {
      "distribution": "internal"
    },
    "production": {
      "autoIncrement": true
    }
  },
  "submit": {
    "production": {}
  }
}
```

### Build Commands

```bash
# Install EAS CLI
npm install -g eas-cli

# Login to Expo
eas login

# Development builds (with dev client)
eas build --platform ios --profile development
eas build --platform android --profile development

# iOS Simulator build
eas build --platform ios --profile development-simulator

# Preview builds (internal testing)
eas build --platform ios --profile preview
eas build --platform android --profile preview

# Production builds (app store)
eas build --platform ios --profile production
eas build --platform android --profile production

# Clear cache if issues
eas build --clear-cache --platform ios --profile development
```

### Submit to App Stores

```bash
# Submit latest build to App Store
eas submit --platform ios --latest

# Submit latest build to Play Store
eas submit --platform android --latest
```

---

## 5. App Store Submission

### iOS App Store Requirements

**App Information:**

- Bundle ID: `com.steadyself.app`
- Category: Health & Fitness
- Age Rating: 12+ (mental health content)

**Required Assets:**

- App Icon: 1024x1024 PNG (no transparency)
- Screenshots: 6.7" (1290x2796), 5.5" (1242x2208)
- Privacy Policy URL

**Sign in with Apple:**

- Required when using third-party auth
- Already configured in app.json

**Review Guidelines:**

- Mental health apps require clear disclaimers
- Must not claim to diagnose/treat conditions
- Provide crisis resources (helplines)

### Google Play Store Requirements

**App Information:**

- Package: `com.steadyself.app`
- Category: Health & Fitness
- Content Rating: Complete questionnaire

**Required Assets:**

- Feature Graphic: 1024x500 PNG
- Screenshots: Phone (16:9), Tablet (optional)
- Privacy Policy URL

**Permissions Justification:**

- RECORD_AUDIO: "Voice conversations with AI companion"
- INTERNET: "Cloud sync and AI responses"

---

## 6. Environment Variables

### Mobile App (.env)

```bash
# Supabase
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-anon-key

# Apple (for EAS builds)
EXPO_APPLE_ID=your-apple-id@email.com

# IMPORTANT: Do NOT put API keys here!
# All AI calls go through backend Edge Functions.
# GEMINI_API_KEY should ONLY be set in Supabase Edge Function secrets.
```

### Backend (apps/cloud/.env)

```bash
# Database
SUPABASE_DB_PASSWORD=your-db-password
DATABASE_PASSWORD=your-db-password

# Project
PROJECT_URL=https://your-project.supabase.co
PROJECT_ID=your-project-id

# AI (for edge functions)
GEMINI_API_KEY=your-gemini-api-key
```

### EAS Secrets (for CI/CD)

```bash
# Set secrets in EAS (only public values - no API keys!)
eas secret:create --name EXPO_PUBLIC_SUPABASE_URL --value "https://..."
eas secret:create --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value "..."

# IMPORTANT: GEMINI_API_KEY goes in Supabase Edge Function secrets ONLY
# supabase secrets set GEMINI_API_KEY=your-key --project-ref your-project-id
```

---

## 7. Troubleshooting

### Reanimated Not Working

```bash
# Ensure babel plugin is configured
# Check babel.config.js has 'react-native-reanimated/plugin'

# Clear caches and rebuild
npx expo prebuild --clean
eas build --clear-cache --platform ios --profile development
```

### Metro Can't Resolve @google/genai

```bash
# Ensure metro.config.js has custom resolver (see above)
# Check file exists:
ls node_modules/@google/genai/dist/web/index.mjs
```

### Voice Input Fails on Simulator

- Use physical device for voice testing
- Simulators have limited microphone support

### AsyncStorage Not Persisting

```bash
# Ensure expo-dev-client is installed
npx expo install expo-dev-client

# Rebuild native projects
npx expo prebuild --clean
```

### Supabase Auth Tokens Expiring

- Auth auto-refresh is enabled on app foreground
- Check jwt_expiry in supabase/config.toml (default: 3600s)

### Blank Screen After Build

- Fonts must be loaded before rendering
- Check App.tsx waits for useFonts() to complete

### "No apps connected" on Metro

1. Ensure app is actually running on device
2. Trust developer certificate: Settings > General > VPN & Device Management
3. Same WiFi network as computer
4. Try: `npx expo run:ios --device`

---

## Quick Reference

### Common Commands

```bash
# Development
pnpm start                    # Start Metro
pnpm ios                      # Run iOS
pnpm android                  # Run Android
npx expo prebuild --clean     # Regenerate native projects

# Building
eas build --platform ios --profile development
eas build --platform android --profile production

# Submitting
eas submit --platform ios --latest
eas submit --platform android --latest

# Backend
cd apps/cloud && supabase start
cd apps/cloud && supabase db push
cd apps/cloud && supabase functions deploy
```

### Project Structure

```
monorepo/
├── apps/
│   ├── mobile/           # React Native app
│   │   ├── src/
│   │   │   ├── components/
│   │   │   ├── primitives/
│   │   │   ├── screens/
│   │   │   └── services/
│   │   ├── app.json      # Expo config
│   │   ├── eas.json      # EAS Build config
│   │   └── babel.config.js
│   └── cloud/            # Supabase backend
│       ├── supabase/
│       │   ├── functions/
│       │   └── migrations/
│       └── config.toml
├── package.json
├── pnpm-workspace.yaml
└── turbo.json
```
