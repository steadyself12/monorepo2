---
name: react-native-expo-deployment
description: Deploy React Native applications built with Expo to the Apple App Store and Google Play Store using EAS (Expo Application Services). Use when users want to publish their Expo app, submit to app stores, configure EAS builds, manage certificates and keystores, set up CI/CD for mobile deployment, or troubleshoot app store submission issues. Covers the complete deployment pipeline from project configuration through store submission and OTA updates.
---

# React Native Expo Deployment with EAS

Deploy React Native applications to iOS App Store and Android Play Store using Expo Application Services.

## When to Use This Skill

Trigger this skill when users:
- Want to deploy/publish their React Native Expo app
- Ask about app store submission (iOS or Android)
- Need help with EAS Build or EAS Submit
- Are configuring app.json or eas.json
- Have questions about certificates, provisioning profiles, or keystores
- Want to set up over-the-air (OTA) updates
- Are troubleshooting build or submission failures

**Important**: This skill is for Expo apps using EAS. For bare React Native or non-EAS workflows, different approaches are needed.

## Core Concepts

### Expo Go vs Production Apps

**Critical distinction users often miss:**
- **Expo Go**: Development client for testing during development (NOT for production)
- **Production Apps**: Standalone native apps built via EAS Build

Many users confuse these. If they mention "Expo Go for production", clarify immediately that Expo Go is development-only. Production requires building standalone apps with EAS.

### EAS (Expo Application Services)

Modern deployment toolchain that handles:
- **EAS Build**: Cloud builds for iOS and Android
- **EAS Submit**: Direct app store submission
- **EAS Update**: Over-the-air updates for JS/assets
- **Credential management**: Automatic certificates and keystores

## Prerequisites Verification

Before deployment, confirm the user has:

### For iOS Deployment
- Apple Developer Account ($99/year)
- Apple ID with 2FA enabled
- Access to App Store Connect
- macOS (optional with EAS, required for some manual operations)

### For Android Deployment
- Google Play Developer Account ($25 one-time)
- Access to Play Console

### For Both Platforms
- Expo account (free at expo.dev)
- Node.js and npm installed
- Valid app.json or app.config.js
- All required assets (icons, splash screens, screenshots)

## Installation & Setup

### Step 1: Install EAS CLI

```bash
# Install globally
npm install -g eas-cli

# Verify installation
eas --version

# Login to Expo account
eas login

# Check authentication
eas whoami
```

### Step 2: Initialize EAS in Project

```bash
# Navigate to project directory
cd your-expo-project

# Initialize EAS configuration
eas build:configure
```

This creates `eas.json` with default build profiles.

### Step 3: Configure app.json

Essential fields for deployment:

```json
{
  "expo": {
    "name": "Your App Name",
    "slug": "your-app-slug",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/icon.png",
    "splash": {
      "image": "./assets/splash.png",
      "resizeMode": "contain",
      "backgroundColor": "#ffffff"
    },
    "ios": {
      "supportsTablet": true,
      "bundleIdentifier": "com.yourcompany.yourapp",
      "buildNumber": "1"
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/adaptive-icon.png",
        "backgroundColor": "#FFFFFF"
      },
      "package": "com.yourcompany.yourapp",
      "versionCode": 1
    },
    "extra": {
      "eas": {
        "projectId": "your-project-id-from-eas-init"
      }
    }
  }
}
```

### Step 4: Configure eas.json

Default configuration with three profiles:

```json
{
  "cli": {
    "version": ">= 5.2.0"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal"
    },
    "preview": {
      "distribution": "internal",
      "ios": {
        "simulator": true
      }
    },
    "production": {
      "ios": {
        "autoIncrement": true
      },
      "android": {
        "autoIncrement": "versionCode"
      }
    }
  },
  "submit": {
    "production": {}
  }
}
```

## iOS Deployment Workflow

### Phase 1: Prepare App Store Connect

Guide user through these steps:

1. Go to https://appstoreconnect.apple.com
2. Click "My Apps" → "+" → "New App"
3. Fill in required information:
   - **Platform**: iOS
   - **Name**: App name (user-facing)
   - **Primary Language**: English (or appropriate)
   - **Bundle ID**: Must match app.json exactly (e.g., com.yourcompany.yourapp)
   - **SKU**: Unique identifier (can use bundle ID)
   - **User Access**: Full Access

### Phase 2: Build iOS App

```bash
# Build for iOS production
eas build --platform ios --profile production
```

**What happens during build:**
- EAS creates Apple certificates automatically (recommended)
- Generates provisioning profiles
- Builds the .ipa file in the cloud
- Provides download link when complete (typically 15-30 minutes)

**Certificate Management:**
EAS handles certificates automatically by default. To view or manage:

```bash
# View credentials
eas credentials

# Manage iOS credentials specifically
eas credentials --platform ios

# For advanced users who need manual control:
# - Select "Set up ad hoc provisioning profile" for device testing
# - Select "Set up App Store provisioning profile" for production
```

### Phase 3: Submit to App Store

```bash
# Direct submission (recommended)
eas submit --platform ios --profile production

# Will prompt for:
# - App Store Connect API Key (or Apple ID with app-specific password)
# - Build ID to submit (defaults to latest)
```

**Alternative: Manual submission**
1. Download .ipa from build page
2. Use Transporter app (macOS) or Application Loader
3. Upload to App Store Connect

### Phase 4: Complete App Store Listing

Guide user through App Store Connect sections:

**App Information:**
- Name, subtitle, category
- Privacy policy URL (required if collecting data)
- Age rating

**Pricing and Availability:**
- Free or paid
- Countries/regions
- Release schedule

**App Privacy:**
- Data collection disclosure (required)
- Privacy practices questionnaire

**Prepare for Submission:**
- App Preview and Screenshots (required sizes):
  - 6.5" iPhone: 1284 x 2778 px (at least 3)
  - 5.5" iPhone: 1242 x 2208 px (at least 3)
  - iPad Pro (if supporting iPad): 2048 x 2732 px (at least 3)
- Description and keywords
- What's New text
- Support URL
- Marketing URL (optional)
- Promotional text (optional)

**App Review Information:**
- Contact information
- Demo account (if app requires login)
- Notes for reviewer

### Phase 5: Submit for Review

Once all sections are complete:
1. Select build from dropdown
2. Review all information
3. Click "Submit for Review"
4. Typical review time: 1-3 days

**Common rejection reasons:**
- Missing privacy policy
- Incomplete app review information
- Bugs or crashes
- Guideline violations (gambling, inappropriate content, etc.)

## Android Deployment Workflow

### Phase 1: Create Play Console Listing

1. Go to https://play.google.com/console
2. Click "Create app"
3. Fill in:
   - App name
   - Default language
   - App or game (select appropriate)
   - Free or paid
   - Accept declarations and policies

### Phase 2: Build Android App

```bash
# Build for Android production
eas build --platform android --profile production
```

**What happens during build:**
- EAS creates keystore automatically (recommended)
- Builds Android App Bundle (.aab)
- Provides download link when complete

**CRITICAL - Keystore Backup:**
Android keystores are essential for all future updates. Without the same keystore, you cannot update your app.

```bash
# View and backup keystore credentials
eas credentials --platform android

# Store these securely:
# - Key alias
# - Key password
# - Keystore password
```

**Important**: If you lose your keystore, you CANNOT update the existing app. You'll need to publish as a new app with a different package name.

### Phase 3: Submit to Play Store

```bash
# Direct submission (recommended)
eas submit --platform android --profile production
```

**For first submission, you'll need a Google Service Account:**

1. Go to Google Cloud Console
2. Create a service account
3. Add "Service Account User" role
4. Download JSON key file
5. Provide to EAS when prompted

**Alternative: Manual submission**
1. Download .aab from build page
2. Go to Play Console → Release → Production
3. Create new release
4. Upload .aab file

### Phase 4: Complete Store Listing

**Main Store Listing:**
- App name (max 30 characters)
- Short description (max 80 characters)
- Full description (max 4000 characters)
- App icon: 512 x 512 PNG
- Feature graphic: 1024 x 500 JPG/PNG
- Screenshots (required):
  - Phone: 2-8 screenshots
  - Minimum 320px on shortest side
  - Maximum 3840px on longest side
  - 16:9 or 9:16 aspect ratio recommended

**Content Rating:**
- Complete questionnaire
- Receive ratings (ESRB, PEGI, etc.)
- Required before publishing

**App Content:**
- Privacy policy URL (if collecting data)
- Target audience
- Ads declaration
- Content declarations
- App access (all features or login required)

**Pricing & Distribution:**
- Free or paid
- Countries to distribute in
- Contains ads (yes/no)
- Content guidelines compliance

### Phase 5: Create Release

**Release tracks:**
- **Internal testing**: Instant, up to 100 testers
- **Closed testing**: Requires email list, available within hours
- **Open testing**: Public beta, requires review
- **Production**: Full release, requires review

For first production release:
1. Go to Production track
2. Create new release
3. Upload .aab
4. Add release notes
5. Review and rollout
6. Review typically takes 1-3 days

## Building Both Platforms Simultaneously

```bash
# Build for both platforms
eas build --platform all --profile production

# Submit to both stores
eas submit --platform ios --profile production --latest
eas submit --platform android --profile production --latest
```

## Version Management

### iOS Versioning

```json
{
  "expo": {
    "version": "1.0.1",  // User-facing version (semver)
    "ios": {
      "buildNumber": "2"  // Internal build number (string)
    }
  }
}
```

Or use auto-increment in eas.json:
```json
{
  "build": {
    "production": {
      "ios": {
        "autoIncrement": true  // Increments buildNumber automatically
      }
    }
  }
}
```

### Android Versioning

```json
{
  "expo": {
    "version": "1.0.1",  // User-facing version
    "android": {
      "versionCode": 2  // Internal version code (integer, must increment)
    }
  }
}
```

Or use auto-increment:
```json
{
  "build": {
    "production": {
      "android": {
        "autoIncrement": "versionCode"
      }
    }
  }
}
```

**Version update workflow:**
1. Increment version numbers in app.json (or rely on autoIncrement)
2. Build new version
3. Submit to stores
4. Update store listing with "What's New" text

## Over-the-Air (OTA) Updates

OTA updates allow pushing JavaScript and asset changes without going through app store review.

### Setup

```bash
# Install expo-updates if not already installed
npx expo install expo-updates

# Configure in app.json
{
  "expo": {
    "updates": {
      "url": "https://u.expo.dev/[your-project-id]"
    },
    "runtimeVersion": {
      "policy": "sdkVersion"  // or "appVersion" or "nativeVersion"
    }
  }
}
```

### Publishing Updates

```bash
# Publish update to production branch
eas update --branch production --message "Bug fixes and improvements"

# Users receive update on next app restart
```

**OTA updates work for:**
- JavaScript code changes
- Asset updates (images, fonts, etc.)
- React Native component changes

**OTA updates DON'T work for:**
- Native code changes (Objective-C, Swift, Java, Kotlin)
- app.json configuration changes (bundle ID, permissions)
- New native dependencies

For these changes, you must submit a new build to the app stores.

## Asset Requirements

### iOS Assets

**App Icon:**
- 1024 x 1024 PNG
- No transparency
- No alpha channel
- Square corners (iOS adds rounded corners automatically)
- Path: `./assets/icon.png`

**Splash Screen:**
- 1284 x 2778 PNG recommended
- Will be resized for different devices
- Path: `./assets/splash.png`

**Screenshots for App Store:**
- 6.5" iPhone (1284 x 2778): 3 required
- 5.5" iPhone (1242 x 2208): 3 required
- iPad Pro (2048 x 2732): 3 required if supporting iPad

### Android Assets

**App Icon (Adaptive):**
- Foreground: 1024 x 1024 PNG
- Background: Color or 1024 x 1024 PNG
- Safe zone: Inner 66% circle
- Path: `./assets/adaptive-icon.png`

**Play Store Icon:**
- 512 x 512 PNG
- Prepare separately for Play Store upload

**Feature Graphic:**
- 1024 x 500 JPG or PNG
- No text (will be covered by Play Store UI)

**Screenshots:**
- Phone: 2-8 images
- Minimum: 320px shortest side
- Maximum: 3840px longest side
- Best practice: 1080 x 1920 (portrait) or 1920 x 1080 (landscape)

## Common Issues and Troubleshooting

### iOS Issues

**"Missing Compliance" After Submission:**

If your app uses encryption, you must declare it.

```json
{
  "expo": {
    "ios": {
      "config": {
        "usesNonExemptEncryption": false
      }
    }
  }
}
```

Set to `false` if you only use standard encryption (HTTPS). Set to `true` and complete compliance form if using custom encryption.

**Certificate/Provisioning Profile Issues:**

```bash
# Clear credentials and regenerate
eas credentials --platform ios

# Select "Remove provisioning profile"
# Then rebuild to regenerate fresh credentials
eas build --platform ios --profile production
```

**Build Failed - "Module not found":**

```bash
# Clear npm cache
npm cache clean --force

# Remove node_modules and reinstall
rm -rf node_modules
npm install

# Clear Expo cache
expo start -c

# Rebuild
eas build --platform ios --profile production --clear-cache
```

### Android Issues

**"Package name already in use":**

The package name is already taken by another app (possibly yours from a previous attempt).

If it's your app, use the same keystore. If not, change the package name:

```json
{
  "expo": {
    "android": {
      "package": "com.yourcompany.newappname"
    }
  }
}
```

**Keystore Lost - Cannot Update App:**

If you lost your keystore, you CANNOT update the existing app. Options:
1. Search backup systems for keystore credentials
2. Check EAS credentials: `eas credentials --platform android`
3. If truly lost, must publish as new app with new package name

**ALWAYS backup keystore credentials immediately after first build.**

**Build Failed - "Transform Error":**

Often caused by incompatible dependencies or incorrect SDK version.

```bash
# Ensure SDK version is correct in app.json
{
  "expo": {
    "sdkVersion": "50.0.0"  // Use latest stable
  }
}

# Update all Expo packages
npx expo install --fix

# Rebuild with cache cleared
eas build --platform android --profile production --clear-cache
```

### Cross-Platform Issues

**Build Queue Long / Stuck:**

Free tier has build queue limits. Options:
1. Wait for queue (check status: https://expo.dev)
2. Upgrade to paid EAS plan for priority builds
3. Use local builds (requires more setup):
   ```bash
   eas build --platform ios --local
   eas build --platform android --local
   ```

**"Validation failed" After Build:**

```bash
# Run validation manually
python scripts/office/validate.py app.aab

# Check EAS build logs for specific errors
# Common causes:
# - Missing required permissions in app.json
# - Invalid icon dimensions
# - Incorrect versioning
```

## Testing Before Production

### iOS Testing - TestFlight

```bash
# Build for internal distribution
eas build --platform ios --profile preview

# Submit to TestFlight
# In App Store Connect:
# 1. Go to TestFlight tab
# 2. Select build
# 3. Add internal testers
# 4. Build available immediately for internal testing
# 5. Add external testers (requires beta review, 1-2 days)
```

### Android Testing - Internal Testing

```bash
# Build for internal distribution
eas build --platform android --profile preview

# In Play Console:
# 1. Go to Internal testing track
# 2. Create release
# 3. Upload .aab
# 4. Add testers via email
# 5. Available immediately (no review required)
```

## Complete Deployment Checklist

Use this checklist with users before first deployment:

### Pre-Deployment
- [ ] Expo account created and logged in via EAS CLI
- [ ] Developer accounts created (Apple and/or Google)
- [ ] app.json configured with all required fields
- [ ] Bundle ID (iOS) and Package Name (Android) chosen and unique
- [ ] All assets prepared (icons, splash screens, screenshots)
- [ ] App tested thoroughly on physical devices
- [ ] Privacy policy URL prepared (if collecting data)
- [ ] App Store Connect / Play Console listings created

### iOS Deployment
- [ ] Apple Developer account active ($99/year paid)
- [ ] App created in App Store Connect
- [ ] EAS build completed successfully
- [ ] App submitted via EAS Submit or Transporter
- [ ] Screenshots uploaded (all required sizes)
- [ ] App information completed
- [ ] Privacy declarations completed
- [ ] App review information provided
- [ ] Submitted for review

### Android Deployment
- [ ] Google Play Developer account active ($25 paid)
- [ ] App created in Play Console
- [ ] EAS build completed successfully
- [ ] App submitted via EAS Submit or manually
- [ ] Keystore credentials backed up securely
- [ ] Store listing completed with all assets
- [ ] Content rating questionnaire completed
- [ ] App content declarations completed
- [ ] Released to production (or testing track)

## Helpful Commands Reference

```bash
# Authentication
eas login
eas logout
eas whoami

# Build Commands
eas build --platform ios
eas build --platform android
eas build --platform all
eas build --profile production
eas build --profile preview
eas build --clear-cache
eas build --local

# Submission Commands
eas submit --platform ios
eas submit --platform android
eas submit --latest  # Use most recent build

# Credentials Management
eas credentials
eas credentials --platform ios
eas credentials --platform android

# Update Commands (OTA)
eas update --branch production
eas update --message "Description of changes"
eas update:configure

# Project Management
eas init
eas build:configure
eas project:info

# Device Registration (iOS)
eas device:create
eas device:list

# Metadata Management
eas metadata:push  # Upload store listing info
eas metadata:pull  # Download current store listing
```

## Response Strategy

When helping users deploy their Expo app:

### 1. Assess Current State
- Confirm they're using Expo (not bare React Native)
- Determine target platforms (iOS, Android, or both)
- Check if they have developer accounts
- Verify app.json is properly configured

### 2. Identify Their Position in Workflow
- First-time deployment or updating existing app?
- Have they completed EAS setup?
- Do they have builds already?
- Are they stuck on a specific error?

### 3. Provide Clear, Sequential Steps
- Use code blocks for all commands
- Explain what each command does
- Set expectations for timing (builds take 15-30 minutes)
- Mention costs upfront (developer accounts, EAS pricing)

### 4. Handle Common Confusion Points
- Clarify Expo Go vs production apps early
- Emphasize keystore backup for Android
- Explain certificate management is automated with EAS
- Distinguish between JS updates (OTA) and native updates (new builds)

### 5. Anticipate Follow-Up Questions
- What happens during app review?
- How long until users can download the app?
- How to update the app later?
- What about analytics, crash reporting, etc.?

## Additional Resources

**Official Documentation:**
- EAS Build: https://docs.expo.dev/build/introduction/
- EAS Submit: https://docs.expo.dev/submit/introduction/
- EAS Update: https://docs.expo.dev/eas-update/introduction/
- App Store Connect Help: https://developer.apple.com/help/app-store-connect/
- Google Play Console Help: https://support.google.com/googleplay/android-developer/

**Pricing:**
- Apple Developer: $99/year
- Google Play Developer: $25 one-time
- EAS Free: Limited builds/month
- EAS Production: $29+/month for unlimited builds

## Important Notes for Claude

- **Expo Go confusion is #1 misunderstanding** - clarify immediately if users think Expo Go is for production
- **Keystore backup is critical for Android** - emphasize this strongly, losing it means unable to update the app
- **Certificate management with EAS is automatic** - don't overcomplicate unless users specifically need manual control
- **Build times are real** - set expectations that builds take 15-30 minutes, not instant
- **Free tier limitations** - mention build queue waits proactively
- **Version incrementing is required** - iOS buildNumber and Android versionCode must increment for updates
- **Screenshots take significant effort** - don't underestimate time needed for store listing assets
- **Review processes differ** - iOS stricter and more unpredictable than Android
- **OTA updates have clear limitations** - only work for JS/assets, not native code changes
- **Users often skip testing** - encourage TestFlight/Internal Testing before production