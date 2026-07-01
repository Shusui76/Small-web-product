import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { ensureUserSetup, getTrustState, maxCeilingForTier, tierDef } from "@/lib/trust";
import { CEILING_ORDER } from "@/lib/types";

/**
 * PATCH /api/permissions — toggle a category or change its auto-approve
 * ceiling. Tier caps are enforced HERE (server-side): the UI may render
 * whatever it likes, but a tier-1 user physically cannot set a ceiling
 * above 'none'.
 */

const BodySchema = z.object({
  category: z.enum(["read_files", "send_email", "browse_web", "run_code", "spend_money"]),
  enabled: z.boolean().optional(),
  autoApproveMaxRisk: z.enum(["none", "low", "medium"]).optional(),
});

export async function PATCH(req: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }
  const { category, enabled, autoApproveMaxRisk } = parsed.data;
  if (enabled === undefined && autoApproveMaxRisk === undefined) {
    return Response.json({ error: "Nothing to update" }, { status: 400 });
  }

  await ensureUserSetup(user.id);

  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (enabled !== undefined) update.enabled = enabled;

  if (autoApproveMaxRisk !== undefined) {
    // Lowering is always allowed; raising is capped by trust tier.
    const trust = await getTrustState(user.id);
    const cap = maxCeilingForTier(trust.tier);
    if (CEILING_ORDER[autoApproveMaxRisk] > CEILING_ORDER[cap]) {
      return Response.json(
        {
          error: `Your trust tier (${tierDef(trust.tier).name}) caps the auto-approve ceiling at "${cap}". Keep reviewing actions and your streak to unlock higher tiers.`,
        },
        { status: 403 },
      );
    }
    update.auto_approve_max_risk = autoApproveMaxRisk;
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("user_permissions")
    .update(update)
    .eq("user_id", user.id)
    .eq("category_key", category)
    .select("*")
    .single();

  if (error || !data) {
    return Response.json({ error: "Could not update permission" }, { status: 500 });
  }
  return Response.json({ permission: data });
}
