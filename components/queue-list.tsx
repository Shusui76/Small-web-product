"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ShieldAlert, X } from "lucide-react";
import type { AgentAction, RiskLevel } from "@/lib/types";

const RISK_COLORS: Record<RiskLevel, string> = {
  low: "text-emerald-400 bg-emerald-500/10",
  medium: "text-amber-400 bg-amber-500/10",
  high: "text-rose-400 bg-rose-500/10",
};

export function QueueList({
  actions,
  batchUnlocked,
}: {
  actions: AgentAction[];
  /** Batch approvals are a tier-2 perk. Also enforced server-side. */
  batchUnlocked: boolean;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function decide(ids: string[], decision: "approve" | "deny") {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/actions/decide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, decision }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Decision failed");
      }
      setSelected(new Set());
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Decision failed");
    } finally {
      setBusy(false);
    }
  }

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (actions.length === 0) {
    return (
      <div className="mt-16 text-center text-slate-500">
        <ShieldAlert className="mx-auto h-8 w-8" />
        <p className="mt-2 text-sm">
          Nothing waiting. When the agent proposes an action above your auto-approve ceiling,
          it lands here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm text-rose-300">
          {error}
        </p>
      )}

      {batchUnlocked && selected.size > 0 && (
        <div className="sticky top-0 z-10 flex items-center gap-3 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm">
          <span className="text-slate-300">{selected.size} selected</span>
          <button
            onClick={() => decide([...selected], "approve")}
            disabled={busy}
            className="ml-auto rounded-lg bg-emerald-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            Approve all
          </button>
          <button
            onClick={() => decide([...selected], "deny")}
            disabled={busy}
            className="rounded-lg border border-slate-600 px-3 py-1.5 font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50"
          >
            Deny all
          </button>
        </div>
      )}

      {actions.map((action) => (
        <div
          key={action.id}
          className="rounded-xl border border-slate-800 bg-slate-900/60 p-4"
        >
          <div className="flex items-center gap-3">
            {batchUnlocked && (
              <input
                type="checkbox"
                checked={selected.has(action.id)}
                onChange={() => toggle(action.id)}
                className="h-4 w-4 accent-emerald-500"
              />
            )}
            <span className="font-mono text-sm text-slate-200">{action.tool_name}</span>
            <span
              className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${RISK_COLORS[action.risk_level]}`}
            >
              {action.risk_level} risk
            </span>
            <span className="ml-auto text-xs text-slate-500">
              {new Date(action.created_at).toLocaleString()}
            </span>
          </div>

          {Object.keys(action.input ?? {}).length > 0 && (
            <pre className="mt-3 overflow-x-auto rounded bg-slate-950 p-3 text-xs text-slate-400">
              {JSON.stringify(action.input, null, 2)}
            </pre>
          )}

          <div className="mt-3 flex gap-2">
            <button
              onClick={() => decide([action.id], "approve")}
              disabled={busy}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              <Check className="h-4 w-4" /> Approve &amp; run
            </button>
            <button
              onClick={() => decide([action.id], "deny")}
              disabled={busy}
              className="flex items-center gap-1.5 rounded-lg border border-slate-600 px-3 py-1.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50"
            >
              <X className="h-4 w-4" /> Deny
            </button>
            <span className="ml-auto self-center text-[11px] text-slate-500">+5 XP either way</span>
          </div>
        </div>
      ))}
    </div>
  );
}
