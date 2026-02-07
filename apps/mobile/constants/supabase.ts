// apps/mobile/constants/supabase.ts
import { Platform } from 'react-native'

// In dev: use remote Supabase so the app works on physical device (phone can't reach localhost).
// Override with EXPO_PUBLIC_SUPABASE_URL in .env to use your hosted project.
const getSupabaseUrl = () => {
  const envUrl = process.env.EXPO_PUBLIC_SUPABASE_URL
  if (envUrl) {
    return envUrl.replace(/\/$/, '') // trim trailing slash
  }
  if (__DEV__) {
    // Fallback: local Supabase (only works on simulator or if phone and Mac on same LAN)
    if (Platform.OS === 'android') return 'http://10.0.2.2:54321'
    return 'http://127.0.0.1:54321'
  }
  return 'https://your-project-id.supabase.co'
}

export const supabaseUrl = getSupabaseUrl()

// Use env key when set (dev and production); fallback for local dev only
export const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  (__DEV__ ? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH' : 'your-production-anon-key-here')