import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { executeApprovedAction } from "@/lib/actions/gate";
import { awardXp, getTrustState, touchDailyActivity, XP_PER_REVIEW } from "@/lib/trust";
import type { AgentAction } from "@/lib/types";

/**
 * POST /api/actions/decide — approve or deny pending actions.
 *
 * - Single decisions are available to everyone.
 * - Batch decisions (more than one id) are a tier-2 perk, enforced here.
 * - Reviewing earns XP whether you approve or deny: the reward is for
 *   engaging with the queue, not for saying yes.
 */

const BodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(50),
  decision: z.enum(["approve", "deny"]),
});

export async function POST(req: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }
  const { ids, decision } = parsed.data;

  if (ids.length > 1) {
    const trust = await getTrustState(user.id);
    if (trust.tier < 2) {
      return Response.json(
        { error: "Batch approvals unlock at trust tier 2 (Trusted). Review actions one at a time for now." },
        { status: 403 },
      );
    }
  }

  const admin = createSupabaseAdminClient();

  // Only this user's still-pending actions are eligible — approving someone
  // else's action, or re-approving a decided one, is a no-op.
  const { data: actions, error } = await admin
    .from("agent_actions")
    .select("*")
    .in("id", ids)
    .eq("user_id", user.id)
    .eq("status", "pending");

  if (error) {
    return Response.json({ error: "Could not load actions" }, { status: 500 });
  }
  if (!actions?.length) {
    return Response.json({ error: "No pending actions matched" }, { status: 404 });
  }

  const updated: AgentAction[] = [];
  for (const action of actions as AgentAction[]) {
    if (decision === "approve") {
      updated.push(await executeApprovedAction(action));
    } else {
      const { data } = await admin
        .from("agent_actions")
        .update({
          status: "denied",
          decided_by: "user",
          decided_at: new Date().toISOString(),
        })
        .eq("id", action.id)
        .select("*")
        .single();
      if (data) updated.push(data as AgentAction);
    }
    await awardXp(user.id, "action_reviewed", XP_PER_REVIEW, action.id);
  }

  const trust = await touchDailyActivity(user.id); // reviewing counts toward the streak
  return Response.json({ actions: updated, trust });
}
