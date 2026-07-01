import { createBrowserClient } from "@supabase/ssr";

/**
 * Browser Supabase client, used only for auth (sign up / sign in / sign out).
 * Created lazily inside event handlers so prerendering never touches env vars.
 */
export function createSupabaseBrowserClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
