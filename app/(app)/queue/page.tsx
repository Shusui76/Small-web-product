import { QueueList } from "@/components/queue-list";
import { createSupabaseServerClient, getAuthenticatedUser } from "@/lib/supabase/server";
import { getTrustState } from "@/lib/trust";
import type { AgentAction } from "@/lib/types";

export default async function QueuePage() {
  const user = await getAuthenticatedUser();
  const supabase = await createSupabaseServerClient();

  const { data: actions } = await supabase
    .from("agent_actions")
    .select("*")
    .eq("status", "pending")
    .order("created_at", { ascending: true });

  const trust = await getTrustState(user!.id);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto px-6 py-8">
      <h1 className="text-2xl font-bold">Approval queue</h1>
      <p className="mt-1 text-sm text-slate-400">
        Actions above your auto-approve ceiling wait here. Approving runs them; denying discards
        them. Reviewing either way earns XP — you&apos;re rewarded for engaging, not for saying
        yes.
        {trust.tier < 2 && " Batch approvals unlock at tier 2."}
      </p>
      <div className="mt-6">
        <QueueList actions={(actions ?? []) as AgentAction[]} batchUnlocked={trust.tier >= 2} />
      </div>
    </main>
  );
}
