/**
 * Shared Supabase Client for Edge Functions
 *
 * Creates authenticated Supabase client for database operations.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

export function createSupabaseClient(authHeader?: string) {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

  // Use service role for server-side operations
  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    global: {
      headers: authHeader ? { Authorization: authHeader } : {},
    },
  });
}

export function getUserIdFromAuth(authHeader?: string): string | null {
  if (!authHeader) return null;

  try {
    // Extract JWT token
    const token = authHeader.replace("Bearer ", "");
    // Decode JWT payload (base64)
    const payload = JSON.parse(atob(token.split(".")[1]));
    return payload.sub || null;
  } catch {
    return null;
  }
}
