import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { AutoApproveMaxRisk, TrustState } from "@/lib/types";

/**
 * Trust progression. Three tiers, computed from XP + current streak.
 * The tier caps how high a user may raise any category's auto-approve
 * ceiling — the cap is enforced server-side in the permissions route.
 */

export const XP_PER_REVIEW = 5; // approving OR denying a queued action
export const XP_DAILY_STREAK = 10; // first activity of each UTC day

export interface TierDef {
  tier: number;
  name: string;
  minXp: number;
  minStreak: number;
  maxCeiling: AutoApproveMaxRisk;
  perks: string[];
}

export const TIERS: TierDef[] = [
  {
    tier: 1,
    name: "Probation",
    minXp: 0,
    minStreak: 0,
    maxCeiling: "none",
    perks: ["Unlock action categories", "One-at-a-time approvals"],
  },
  {
    tier: 2,
    name: "Trusted",
    minXp: 100,
    minStreak: 3,
    maxCeiling: "low",
    perks: ["Auto-approve low-risk actions", "Batch approve / deny"],
  },
  {
    tier: 3,
    name: "Autonomous",
    minXp: 300,
    minStreak: 7,
    maxCeiling: "medium",
    perks: ["Auto-approve up to medium risk (semi-autonomous mode)"],
  },
];

export function computeTier(xp: number, currentStreak: number): number {
  let tier = 1;
  for (const def of TIERS) {
    if (xp >= def.minXp && currentStreak >= def.minStreak) tier = def.tier;
  }
  return tier;
}

export function tierDef(tier: number): TierDef {
  return TIERS.find((t) => t.tier === tier) ?? TIERS[0];
}

export function maxCeilingForTier(tier: number): AutoApproveMaxRisk {
  return tierDef(tier).maxCeiling;
}

function utcToday(): string {
  return new Date().toISOString().slice(0, 10);
}

function utcYesterday(): string {
  return new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * Guarantees the user has trust + permission rows. The signup trigger
 * normally creates them; this makes the app robust if it didn't run.
 */
export async function ensureUserSetup(userId: string): Promise<void> {
  const admin = createSupabaseAdminClient();

  await admin
    .from("trust_state")
    .upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true });

  const { data: categories } = await admin.from("action_categories").select("key");
  if (categories?.length) {
    await admin.from("user_permissions").upsert(
      categories.map((c) => ({ user_id: userId, category_key: c.key })),
      { onConflict: "user_id,category_key", ignoreDuplicates: true },
    );
  }
}

export async function getTrustState(userId: string): Promise<TrustState> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("trust_state")
    .select("*")
    .eq("user_id", userId)
    .single();
  if (error || !data) {
    await ensureUserSetup(userId);
    const retry = await admin.from("trust_state").select("*").eq("user_id", userId).single();
    if (retry.error || !retry.data) throw new Error("Could not load trust state");
    return retry.data as TrustState;
  }
  return data as TrustState;
}

/**
 * Records "the user showed up today": extends or resets the streak and pays
 * the daily XP bonus on the first activity of each UTC day. Called from the
 * chat route and the decision route.
 */
export async function touchDailyActivity(userId: string): Promise<TrustState> {
  const admin = createSupabaseAdminClient();
  const state = await getTrustState(userId);
  const today = utcToday();

  if (state.last_active_date === today) return state;

  const currentStreak = state.last_active_date === utcYesterday() ? state.current_streak + 1 : 1;
  const longestStreak = Math.max(state.longest_streak, currentStreak);
  const xp = state.xp + XP_DAILY_STREAK;
  const tier = computeTier(xp, currentStreak);

  await admin.from("xp_events").insert({
    user_id: userId,
    kind: "daily_streak",
    amount: XP_DAILY_STREAK,
  });

  const { data, error } = await admin
    .from("trust_state")
    .update({
      xp,
      tier,
      current_streak: currentStreak,
      longest_streak: longestStreak,
      last_active_date: today,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error || !data) throw new Error("Could not update streak");
  return data as TrustState;
}

/** Adds XP (with an audit ledger entry) and recomputes the tier. */
export async function awardXp(
  userId: string,
  kind: string,
  amount: number,
  refActionId?: string,
): Promise<TrustState> {
  const admin = createSupabaseAdminClient();
  const state = await getTrustState(userId);

  await admin.from("xp_events").insert({
    user_id: userId,
    kind,
    amount,
    ref_action_id: refActionId ?? null,
  });

  const xp = state.xp + amount;
  const tier = computeTier(xp, state.current_streak);

  const { data, error } = await admin
    .from("trust_state")
    .update({ xp, tier, updated_at: new Date().toISOString() })
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error || !data) throw new Error("Could not award XP");
  return data as TrustState;
}
