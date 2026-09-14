// apps/mobile/lib/supabase.ts
/**
 * Supabase Client Configuration
 *
 * SECURITY: Auth tokens are stored in expo-secure-store (encrypted keychain on iOS,
 * encrypted SharedPreferences on Android) instead of AsyncStorage.
 */
import { AppState } from "react-native";
import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import { supabaseAnonKey, supabaseUrl } from "../constants/supabase";

// In-memory fallback for when SecureStore is unavailable (e.g., web, old dev builds)
const memoryStorage: Record<string, string> = {};
const fallbackStorage = {
  getItem: async (key: string) => memoryStorage[key] ?? null,
  setItem: async (key: string, value: string) => {
    memoryStorage[key] = value;
  },
  removeItem: async (key: string) => {
    delete memoryStorage[key];
  },
};

// SecureStore has a 2048 byte limit, so we chunk larger values
const CHUNK_SIZE = 1800; // Leave room for overhead

/**
 * Secure storage adapter for Supabase auth with chunking support
 * Handles values larger than SecureStore's 2048 byte limit by splitting into chunks
 */
function getSecureAuthStorage() {
  // Check if SecureStore is available (not available on web)
  if (!SecureStore.isAvailableAsync) {
    return fallbackStorage;
  }

  return {
    getItem: async (key: string): Promise<string | null> => {
      try {
        // First check if this is a chunked value
        const chunkCountStr = await SecureStore.getItemAsync(`${key}_chunks`);

        if (chunkCountStr) {
          // Reassemble chunks
          const chunkCount = parseInt(chunkCountStr, 10);
          const chunks: string[] = [];

          for (let i = 0; i < chunkCount; i++) {
            const chunk = await SecureStore.getItemAsync(`${key}_${i}`);
            if (chunk === null) {
              // Chunk missing, data corrupted
              return null;
            }
            chunks.push(chunk);
          }

          return chunks.join("");
        }

        // Try regular (non-chunked) storage
        return await SecureStore.getItemAsync(key);
      } catch (error) {
        if (__DEV__) {
          console.warn("[SecureStore] getItem failed, using fallback:", error);
        }
        return fallbackStorage.getItem(key);
      }
    },

    setItem: async (key: string, value: string): Promise<void> => {
      try {
        // First, clean up any existing chunks
        const existingChunks = await SecureStore.getItemAsync(`${key}_chunks`);
        if (existingChunks) {
          const count = parseInt(existingChunks, 10);
          for (let i = 0; i < count; i++) {
            await SecureStore.deleteItemAsync(`${key}_${i}`);
          }
          await SecureStore.deleteItemAsync(`${key}_chunks`);
        }

        // Also try to delete non-chunked value if exists
        try {
          await SecureStore.deleteItemAsync(key);
        } catch {
          // Ignore
        }

        // Check if we need to chunk
        if (value.length <= CHUNK_SIZE) {
          await SecureStore.setItemAsync(key, value);
        } else {
          // Split into chunks
          const chunks: string[] = [];
          for (let i = 0; i < value.length; i += CHUNK_SIZE) {
            chunks.push(value.slice(i, i + CHUNK_SIZE));
          }

          // Store chunks
          for (let i = 0; i < chunks.length; i++) {
            await SecureStore.setItemAsync(`${key}_${i}`, chunks[i]);
          }

          // Store chunk count
          await SecureStore.setItemAsync(
            `${key}_chunks`,
            chunks.length.toString(),
          );
        }
      } catch (error) {
        if (__DEV__) {
          console.warn("[SecureStore] setItem failed, using fallback:", error);
        }
        await fallbackStorage.setItem(key, value);
      }
    },

    removeItem: async (key: string): Promise<void> => {
      try {
        // Check for and remove chunks
        const chunkCountStr = await SecureStore.getItemAsync(`${key}_chunks`);
        if (chunkCountStr) {
          const chunkCount = parseInt(chunkCountStr, 10);
          for (let i = 0; i < chunkCount; i++) {
            await SecureStore.deleteItemAsync(`${key}_${i}`);
          }
          await SecureStore.deleteItemAsync(`${key}_chunks`);
        }

        // Also try to delete non-chunked value
        await SecureStore.deleteItemAsync(key);
      } catch (error) {
        if (__DEV__) {
          console.warn(
            "[SecureStore] removeItem failed, using fallback:",
            error,
          );
        }
        await fallbackStorage.removeItem(key);
      }
    },
  };
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: getSecureAuthStorage(),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Auto-refresh token when app comes to foreground
// NOTE: Intentionally module-level - supabase client is app-lifetime singleton
const appStateSubscription = AppState.addEventListener("change", (state) => {
  if (state === "active") {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});

// Export for testing cleanup if needed
export const cleanupSupabase = () => {
  appStateSubscription.remove();
};
