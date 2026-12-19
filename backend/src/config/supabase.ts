import "./env.ts";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL?.trim();
const supabaseSecretKey =
  process.env.SUPABASE_SECRET_KEY?.trim() ||
  process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

if (!supabaseUrl || !supabaseSecretKey) {
  throw new Error(
    "Supabase environment variables are missing. Check backend/.env"
  );
}

export const supabase = createClient(supabaseUrl, supabaseSecretKey);
