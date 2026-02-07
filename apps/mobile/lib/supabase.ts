// apps/mobile/lib/supabase.ts
import { AppState } from 'react-native'
import 'react-native-url-polyfill/auto'
import { createClient } from '@supabase/supabase-js'
import { supabaseAnonKey, supabaseUrl } from '../constants/supabase'

// In-memory fallback when AsyncStorage native module is missing (e.g. old dev build).
// Session won't persist across app restarts until you install a new dev build with AsyncStorage.
const memoryStorage: Record<string, string> = {}
const fallbackStorage = {
  getItem: async (key: string) => memoryStorage[key] ?? null,
  setItem: async (key: string, value: string) => {
    memoryStorage[key] = value
  },
  removeItem: async (key: string) => {
    delete memoryStorage[key]
  },
}

function getAuthStorage() {
  try {
    const AsyncStorage = require('@react-native-async-storage/async-storage').default
    if (!AsyncStorage || typeof AsyncStorage.getItem !== 'function') return fallbackStorage
    return {
      getItem: async (key: string) => {
        try {
          return await AsyncStorage.getItem(key)
        } catch {
          return fallbackStorage.getItem(key)
        }
      },
      setItem: async (key: string, value: string) => {
        try {
          await AsyncStorage.setItem(key, value)
        } catch {
          await fallbackStorage.setItem(key, value)
        }
      },
      removeItem: async (key: string) => {
        try {
          await AsyncStorage.removeItem(key)
        } catch {
          await fallbackStorage.removeItem(key)
        }
      },
    }
  } catch {
    return fallbackStorage
  }
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: getAuthStorage(),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
})

// Auto-refresh token when app comes to foreground
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh()
  } else {
    supabase.auth.stopAutoRefresh()
  }
})