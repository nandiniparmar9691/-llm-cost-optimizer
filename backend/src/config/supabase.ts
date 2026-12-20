import "./env.ts";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedClient: SupabaseClient | null = null;

/**
 * Lazily creates the Supabase backend client on first database/RPC use so
 * unit tests that mock repositories/stores can import Express routes in CI
 * without requiring live Supabase credentials.
 */
export function getSupabaseClient(): SupabaseClient {
  if (cachedClient) {
    return cachedClient;
  }

  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const supabaseSecretKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !supabaseSecretKey) {
    throw new Error(
      "Supabase environment variables are missing. Check backend/.env"
    );
  }

  cachedClient = createClient(supabaseUrl, supabaseSecretKey);
  return cachedClient;
}
