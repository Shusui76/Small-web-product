// Shared domain types. These mirror the tables in supabase/migrations/0001_init.sql.

export type RiskLevel = "low" | "medium" | "high";

/** Highest risk a category may auto-approve. 'high' is never auto-approvable. */
export type AutoApproveMaxRisk = "none" | "low" | "medium";

export type CategoryKey =
  | "read_files"
  | "send_email"
  | "browse_web"
  | "run_code"
  | "spend_money";

export type ActionStatus =
  | "blocked"
  | "pending"
  | "auto_approved"
  | "approved"
  | "denied"
  | "executed"
  | "failed"
  | "expired";

export interface UserPermission {
  user_id: string;
  category_key: CategoryKey;
  enabled: boolean;
  auto_approve_max_risk: AutoApproveMaxRisk;
  updated_at: string;
}

export interface AgentAction {
  id: string;
  user_id: string;
  conversation_id: string | null;
  category_key: CategoryKey;
  tool_name: string;
  risk_level: RiskLevel;
  input: Record<string, unknown>;
  status: ActionStatus;
  result: Record<string, unknown> | null;
  decided_by: "user" | "system" | null;
  created_at: string;
  decided_at: string | null;
  executed_at: string | null;
}

export interface TrustState {
  user_id: string;
  xp: number;
  tier: number;
  current_streak: number;
  longest_streak: number;
  last_active_date: string | null;
  updated_at: string;
}

export const RISK_ORDER: Record<RiskLevel, number> = {
  low: 1,
  medium: 2,
  high: 3,
};

/** Numeric rank for a user's auto-approve ceiling ('none' approves nothing). */
export const CEILING_ORDER: Record<AutoApproveMaxRisk, number> = {
  none: 0,
  low: 1,
  medium: 2,
};
