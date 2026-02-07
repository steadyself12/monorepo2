# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**SteadySelf** is a mental health support app focused on anxiety management with an AI companion called "Samsara". It's a pnpm monorepo using Turbo for build orchestration.

## Build & Development Commands

```bash
# Development
pnpm dev                          # Run all apps in parallel (Turbo)
cd apps/mobile && pnpm start      # Expo dev server only
cd apps/cloud && supabase start   # Local Supabase backend

# Building
pnpm build                        # Build all apps
cd apps/mobile && pnpm ios        # Run on iOS simulator
cd apps/mobile && pnpm android    # Run on Android emulator
cd apps/mobile && pnpm web        # Run in web browser

# Linting
pnpm lint                         # ESLint across all workspaces

# Supabase
cd apps/cloud && supabase db push           # Deploy database migrations
cd apps/cloud && supabase functions deploy  # Deploy edge functions
cd apps/cloud && supabase status            # View local endpoints
```

## Architecture

### Monorepo Structure
- `apps/mobile/` - React Native/Expo app (iOS, Android, Web)
- `apps/cloud/` - Supabase backend (PostgreSQL, Edge Functions, Auth)

### Mobile App (`apps/mobile/`)

**Tech Stack**: React Native 0.81 / Expo 54 / TypeScript / Supabase

**Key directories**:
- `src/screens/` - Feature-based screen flows (onboarding, samsara, managingAnxiety, aftercare, settings)
- `src/components/` - Reusable UI components
- `src/primitives/` - Atomic design elements (logo, icon, orb)
- `src/services/` - Business logic and API calls
- `lib/supabase.ts` - Supabase client with AsyncStorage session persistence
- `constants/supabase.ts` - Environment-aware Supabase URLs

**Flow pattern**: App uses flow-based navigation (OnboardingFlow, SamsaraFlow, ManagingAnxietyFlow, SettingsFlow)

**Metro config**: Custom resolver in `metro.config.js` for @google/genai/web package (.mjs support)

**Font loading**: App waits for DM Serif Display, DM Serif Text, and Rubik fonts before rendering

### Cloud Backend (`apps/cloud/`)

**Infrastructure**: Supabase (PostgreSQL + Deno Edge Functions)

**Database tables** (all have RLS policies):
- `users` - Profiles with program_progress and user_context (JSONB)
- `user_preferences` - App settings (haptics, audio, notifications)
- `safety_plans` - Crisis management (triggers, coping strategies, warning signs)
- `episodes` - Anxiety tracking with intensity ratings (1-10)
- `exercise_library` - 33-day program content (journaling, breathing, refocus, reframe)
- `activity_log` - User activities by program day
- `journal_entries` - Text entries with AI summaries
- `subscriptions` - Billing tiers (free/premium)

**Edge Functions** (Deno/TypeScript):
- `/samsara-chat` - Text chat using Google Gemini 2.0 Flash
- `/samsara-voice` - Voice AI responses

**Note**: Edge functions use in-memory session storage (Map); needs persistent storage for production.

### Key Dependencies
- @supabase/supabase-js - Database & auth
- @google/genai - AI integration (Gemini)
- expo-av, expo-speech - Audio/video, text-to-speech
- @react-native-voice/voice - Speech-to-text

## Environment Configuration

Dev Supabase URLs:
- iOS Simulator: `http://127.0.0.1:54321`
- Android Emulator: `http://10.0.2.2:54321`

Required env vars: `DATABASE_PASSWORD`, `PROJECT_URL`, `PROJECT_ID` (see `.env.example`)

## Important Notes

- No package.json in `apps/cloud/` - Supabase functions use Deno's native TypeScript
- All database access goes through Supabase Auth with RLS policies enforcing data isolation
- Docker compose file exists but is legacy - infrastructure moved to Supabase
- Package manager is pnpm@10.0.0
