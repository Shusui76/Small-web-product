import { AuditTable } from "@/components/audit-table";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AgentAction } from "@/lib/types";

export default async function AuditPage() {
  const supabase = await createSupabaseServerClient();

  const { data: actions } = await supabase
    .from("agent_actions")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 overflow-y-auto px-6 py-8">
      <h1 className="text-2xl font-bold">Audit log</h1>
      <p className="mt-1 text-sm text-slate-400">
        Every action the agent has ever attempted — allowed, queued, blocked, or denied. Click a
        row for the exact proposed input and result.
      </p>
      <div className="mt-6">
        <AuditTable actions={(actions ?? []) as AgentAction[]} />
      </div>
    </main>
  );
}
