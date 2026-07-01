import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getToolDef } from "@/lib/actions/registry";
import { ensureUserSetup } from "@/lib/trust";
import {
  CEILING_ORDER,
  RISK_ORDER,
  type AgentAction,
  type UserPermission,
} from "@/lib/types";

/**
 * THE GATE. Every tool call the model emits passes through here, on the
 * server, before anything happens. The model proposes; this decides.
 *
 * Outcomes:
 *   blocked  — the category is locked. Logged, nothing runs.
 *   pending  — category unlocked but risk exceeds the user's auto-approve
 *              ceiling. Logged and parked in the approval queue.
 *   executed — risk is at/below the ceiling. Runs (simulated) immediately
 *              and is logged as auto_approved.
 *
 * Status vocabulary in agent_actions:
 *   blocked | pending | auto_approved (ran automatically) |
 *   executed (user approved, then ran) | denied | failed | expired
 */

export type GateOutcome =
  | { status: "blocked"; actionId: string; message: string }
  | { status: "pending"; actionId: string; message: string }
  | {
      status: "executed";
      actionId: string;
      autoApproved: true;
      result: Record<string, unknown>;
    };

export async function gateAndExecute(params: {
  userId: string;
  conversationId: string | null;
  toolName: string;
  input: Record<string, unknown>;
}): Promise<GateOutcome> {
  const { userId, conversationId, toolName, input } = params;
  const admin = createSupabaseAdminClient();
  const def = getToolDef(toolName);

  // Load the allowlist row for this category. Default-deny if missing.
  let { data: perm } = await admin
    .from("user_permissions")
    .select("*")
    .eq("user_id", userId)
    .eq("category_key", def.category)
    .maybeSingle<UserPermission>();

  if (!perm) {
    await ensureUserSetup(userId);
    perm = {
      user_id: userId,
      category_key: def.category,
      enabled: false,
      auto_approve_max_risk: "none",
      updated_at: new Date().toISOString(),
    };
  }

  const base = {
    user_id: userId,
    conversation_id: conversationId,
    category_key: def.category,
    tool_name: def.name,
    risk_level: def.risk,
    input,
  };

  // 1. Category locked → block and log.
  if (!perm.enabled) {
    const { data } = await admin
      .from("agent_actions")
      .insert({ ...base, status: "blocked", decided_by: "system", decided_at: new Date().toISOString() })
      .select("id")
      .single();
    return {
      status: "blocked",
      actionId: data?.id ?? "",
      message: `Blocked: the "${def.category}" permission is locked. The user can unlock it on the Permissions page.`,
    };
  }

  // 2. Within the auto-approve ceiling → execute now, log as auto_approved.
  const withinCeiling =
    RISK_ORDER[def.risk] <= CEILING_ORDER[perm.auto_approve_max_risk];

  if (withinCeiling) {
    let result: Record<string, unknown>;
    let status: "auto_approved" | "failed" = "auto_approved";
    try {
      result = def.simulate(input);
    } catch (err) {
      status = "failed";
      result = { error: err instanceof Error ? err.message : "Execution failed" };
    }
    const now = new Date().toISOString();
    const { data } = await admin
      .from("agent_actions")
      .insert({
        ...base,
        status,
        result,
        decided_by: "system",
        decided_at: now,
        executed_at: now,
      })
      .select("id")
      .single();
    return { status: "executed", actionId: data?.id ?? "", autoApproved: true, result };
  }

  // 3. Above the ceiling → park in the approval queue.
  const { data } = await admin
    .from("agent_actions")
    .insert({ ...base, status: "pending" })
    .select("id")
    .single();
  return {
    status: "pending",
    actionId: data?.id ?? "",
    message: `Queued for approval: "${def.name}" is ${def.risk}-risk, above the user's auto-approve ceiling for ${def.category}. The user must approve it in the queue before it runs.`,
  };
}

/**
 * Executes an action the user just approved in the queue.
 * Returns the updated row.
 */
export async function executeApprovedAction(action: AgentAction): Promise<AgentAction> {
  const admin = createSupabaseAdminClient();
  const def = getToolDef(action.tool_name);

  let result: Record<string, unknown>;
  let status: "executed" | "failed" = "executed";
  try {
    result = def.simulate(action.input);
  } catch (err) {
    status = "failed";
    result = { error: err instanceof Error ? err.message : "Execution failed" };
  }

  const { data, error } = await admin
    .from("agent_actions")
    .update({
      status,
      result,
      decided_by: "user",
      decided_at: new Date().toISOString(),
      executed_at: new Date().toISOString(),
    })
    .eq("id", action.id)
    .select("*")
    .single();

  if (error || !data) throw new Error("Could not record execution");
  return data as AgentAction;
}
