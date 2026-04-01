# SteadySelf

Mental health support app with AI companion "Samsara" for anxiety management.

## Project Structure

```
apps/
  mobile/     # React Native/Expo app (iOS, Android)
  cloud/      # Supabase backend (PostgreSQL, Edge Functions)
```

## Prerequisites

- Node.js 18+
- pnpm (`npm install -g pnpm`)
- For iOS: macOS with Xcode installed
- For Android: Android Studio with emulator configured

## Getting Started

```bash
# Install dependencies
pnpm install

# Start the development server
cd apps/mobile
npx expo start
```

## Running on Devices

### Option 1: Expo Go (Limited - No Native Modules)

Best for quick UI testing. **Does NOT support** Google Sign-In, Apple Sign-In, or other native features.

1. Install "Expo Go" app on your phone ([iOS](https://apps.apple.com/app/expo-go/id982107779) | [Android](https://play.google.com/store/apps/details?id=host.exp.exponent))
2. Run `npx expo start`
3. Scan the QR code with your phone

**No Expo account needed for Expo Go.**

### Option 2: Development Build (Full Features)

Required for testing native modules (OAuth, notifications, etc.)

#### iOS Simulator
```bash
# Build for iOS simulator (one-time)
eas build --profile development-simulator --platform ios

# After build completes, download and install the .app file
# Then run:
npx expo start --dev-client
```

#### iOS Physical Device
```bash
# Build for iOS device (one-time)
eas build --profile development --platform ios

# Install via QR code or download .ipa
# Then run:
npx expo start --dev-client
```

#### Android Emulator/Device
```bash
# Build for Android (one-time)
eas build --profile development --platform android

# Download and install .apk on emulator/device
# Then run:
npx expo start --dev-client
```

**Expo account needed for development builds.** Ask the project owner to add you to the Expo project.

## Do I Need Expo Access?

| Task | Expo Account Needed? |
|------|---------------------|
| Run with Expo Go | No |
| Create development builds | Yes |
| Push OTA updates | Yes |
| Submit to App Store/Play Store | Yes |

To get access, ask the project owner to add you at [expo.dev](https://expo.dev).

## Environment Setup

The `.env` file is already configured for development. If you need to create one:

```bash
cp .env.example .env
```

## Common Commands

```bash
# Start dev server
npx expo start

# Start with cache cleared
npx expo start -c

# Run on iOS simulator (requires native build)
npx expo run:ios

# Run on Android emulator (requires native build)
npx expo run:android

# Install a new package
npx expo install <package-name>
```

## Supabase Backend

```bash
cd apps/cloud

# Start local Supabase (requires Docker)
supabase start

# Deploy database migrations
supabase db push

# Deploy edge functions
supabase functions deploy <function-name>
```

## Building for Production

```bash
cd apps/mobile

# iOS
eas build --profile production --platform ios

# Android
eas build --profile production --platform android

# Submit to stores
eas submit --platform ios --latest
eas submit --platform android --latest
```

## OTA Updates

After a production build is live, push JavaScript updates without store review:

```bash
eas update --channel production --message "Description of changes"
```

## Troubleshooting

### Metro bundler cache issues
```bash
npx expo start -c
```

### iOS build fails
Make sure Xcode command line tools are installed:
```bash
xcode-select --install
```

### Android emulator not detected
Make sure Android Studio and emulator are running, then:
```bash
adb devices
```

### pnpm symlink issues
```bash
pnpm install
```
This runs the postinstall script that fixes expo-updates symlinks.
