/**
 * Google Sign-In Edge Function
 *
 * Handles native Google Sign-In for iOS where the SDK doesn't expose
 * the raw nonce, causing Supabase's built-in verification to fail.
 *
 * This function:
 * 1. Receives the Google ID token from the mobile app
 * 2. Verifies the token with Google's public keys
 * 3. Creates or signs in the user via Supabase Admin API
 * 4. Returns a session to the mobile app
 *
 * POST /google-signin
 * Body: { idToken: string, accessToken?: string }
 * Returns: { session: { access_token, refresh_token, user }, isNewUser: boolean }
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Google's public keys endpoint for token verification
const GOOGLE_CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";

// Expected audience (your Google Client IDs)
const VALID_AUDIENCES = [
  Deno.env.get("GOOGLE_WEB_CLIENT_ID"),
  Deno.env.get("GOOGLE_IOS_CLIENT_ID"),
].filter(Boolean);

interface GoogleTokenPayload {
  iss: string;
  azp: string;
  aud: string;
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
  given_name?: string;
  family_name?: string;
  iat: number;
  exp: number;
}

/**
 * Decode a JWT without verification (we verify separately)
 */
function decodeJwt(token: string): {
  header: Record<string, unknown>;
  payload: GoogleTokenPayload;
} {
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid JWT format");
  }

  const decodeBase64Url = (str: string): string => {
    const base64 = str.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    return atob(padded);
  };

  const header = JSON.parse(decodeBase64Url(parts[0]));
  const payload = JSON.parse(decodeBase64Url(parts[1]));

  return { header, payload };
}

/**
 * Fetch Google's public keys
 */
async function getGooglePublicKeys(): Promise<Record<string, CryptoKey>> {
  const response = await fetch(GOOGLE_CERTS_URL);
  const data = await response.json();

  const keys: Record<string, CryptoKey> = {};

  for (const key of data.keys) {
    const cryptoKey = await crypto.subtle.importKey(
      "jwk",
      key,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    keys[key.kid] = cryptoKey;
  }

  return keys;
}

/**
 * Verify the Google ID token signature
 */
async function verifyGoogleToken(idToken: string): Promise<GoogleTokenPayload> {
  const { header, payload } = decodeJwt(idToken);

  // Check issuer
  if (
    payload.iss !== "https://accounts.google.com" &&
    payload.iss !== "accounts.google.com"
  ) {
    throw new Error("Invalid token issuer");
  }

  // Check audience
  if (VALID_AUDIENCES.length > 0 && !VALID_AUDIENCES.includes(payload.aud)) {
    throw new Error("Invalid token audience");
  }

  // Check expiration
  const now = Math.floor(Date.now() / 1000);
  if (payload.exp < now) {
    throw new Error("Token expired");
  }

  // Verify signature
  const kid = header.kid as string;
  if (!kid) {
    throw new Error("No key ID in token header");
  }

  const publicKeys = await getGooglePublicKeys();
  const publicKey = publicKeys[kid];

  if (!publicKey) {
    throw new Error("Public key not found for token");
  }

  const parts = idToken.split(".");
  const signatureInput = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const signature = Uint8Array.from(
    atob(parts[2].replace(/-/g, "+").replace(/_/g, "/")),
    (c) => c.charCodeAt(0),
  );

  const isValid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    publicKey,
    signature,
    signatureInput,
  );

  if (!isValid) {
    throw new Error("Invalid token signature");
  }

  return payload;
}

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  try {
    const { idToken } = await req.json();

    if (!idToken) {
      return new Response(JSON.stringify({ error: "Missing idToken" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    // Verify the Google token (skips nonce verification)
    const googleUser = await verifyGoogleToken(idToken);

    // Create Supabase admin client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // Check if user exists by email
    const { data: existingUsers } = await supabase.auth.admin.listUsers();
    const existingUser = existingUsers?.users?.find(
      (u) => u.email === googleUser.email,
    );

    let user;
    let isNewUser = false;

    if (existingUser) {
      // User exists - update their metadata and ensure Google identity is linked
      user = existingUser;

      // Update auth metadata to include Google provider
      await supabase.auth.admin.updateUserById(user.id, {
        app_metadata: {
          ...user.app_metadata,
          provider: "google",
          providers: Array.from(
            new Set([...(user.app_metadata?.providers || []), "google"]),
          ),
        },
        user_metadata: {
          ...user.user_metadata,
          full_name: googleUser.name,
          avatar_url: googleUser.picture,
          iss: googleUser.iss,
          sub: googleUser.sub,
        },
      });

      // Ensure user profile exists in public.users table
      const { error: profileError } = await supabase.from("users").upsert(
        {
          id: user.id,
          email: googleUser.email,
          display_name: googleUser.name || user.user_metadata?.full_name,
          auth_provider: "google",
        },
        { onConflict: "id" },
      );

      if (profileError) {
        console.error("Failed to upsert user profile:", profileError);
      }

      // Ensure preferences exist
      const { error: prefsError } = await supabase
        .from("user_preferences")
        .upsert(
          {
            user_id: user.id,
          },
          { onConflict: "user_id" },
        );

      if (prefsError) {
        console.error("Failed to upsert user preferences:", prefsError);
      }
    } else {
      // Create new user with Google as provider
      const { data: newUser, error: createError } =
        await supabase.auth.admin.createUser({
          email: googleUser.email,
          email_confirm: googleUser.email_verified,
          app_metadata: {
            provider: "google",
            providers: ["google"],
          },
          user_metadata: {
            full_name: googleUser.name,
            avatar_url: googleUser.picture,
            email: googleUser.email,
            email_verified: googleUser.email_verified,
            iss: googleUser.iss,
            sub: googleUser.sub,
            picture: googleUser.picture,
          },
        });

      if (createError) {
        throw new Error(`Failed to create user: ${createError.message}`);
      }

      user = newUser.user;
      isNewUser = true;

      // Manually create user profile in public.users table
      // (The trigger might not fire correctly for admin-created users)
      const { error: profileError } = await supabase.from("users").upsert(
        {
          id: user.id,
          email: googleUser.email,
          display_name: googleUser.name,
          auth_provider: "google",
        },
        { onConflict: "id" },
      );

      if (profileError) {
        console.error("Failed to create user profile:", profileError);
        // Don't throw - the user was created in auth, profile creation failure is not fatal
      }

      // Create default preferences
      const { error: prefsError } = await supabase
        .from("user_preferences")
        .upsert(
          {
            user_id: user.id,
          },
          { onConflict: "user_id" },
        );

      if (prefsError) {
        console.error("Failed to create user preferences:", prefsError);
      }
    }

    // Generate session using magic link (cleanest way to get valid session tokens)
    const { data: sessionData, error: sessionError } =
      await supabase.auth.admin.generateLink({
        type: "magiclink",
        email: googleUser.email,
      });

    if (sessionError) {
      throw new Error(`Failed to generate session: ${sessionError.message}`);
    }

    // Extract the token from the magic link and exchange it for a session
    const linkUrl = new URL(sessionData.properties.action_link);
    const token = linkUrl.searchParams.get("token");
    const type = linkUrl.searchParams.get("type");

    // Verify OTP to get access/refresh tokens
    const { data: otpData, error: otpError } = await supabase.auth.verifyOtp({
      token_hash: token!,
      type: type as "magiclink",
    });

    if (otpError || !otpData.session) {
      throw new Error(
        `Failed to create session: ${otpError?.message || "No session returned"}`,
      );
    }

    return new Response(
      JSON.stringify({
        session: {
          access_token: otpData.session.access_token,
          refresh_token: otpData.session.refresh_token,
          expires_in: otpData.session.expires_in,
          token_type: "bearer",
          user: otpData.session.user,
        },
        isNewUser,
      }),
      {
        status: 200,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    console.error("Google sign-in error:", error);

    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Sign in failed",
      }),
      {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      },
    );
  }
});
