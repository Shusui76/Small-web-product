import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cached: SupabaseClient | null = null;

/**
 * Service-role client. Bypasses RLS — this is the ONLY way rows get written
 * to user_permissions / agent_actions / trust_state / xp_events, which is
 * what makes the allowlist server-enforced.
 *
 * Never import this from client components; SUPABASE_SERVICE_ROLE_KEY must
 * stay server-side.
 */
export function createSupabaseAdminClient(): SupabaseClient {
  if (cached) return cached;
  cached = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  return cached;
}
