"use client";

import { Fragment, useMemo, useState } from "react";
import type { ActionStatus, AgentAction, RiskLevel } from "@/lib/types";

const STATUS_STYLES: Record<ActionStatus, string> = {
  blocked: "bg-rose-500/15 text-rose-400",
  pending: "bg-amber-500/15 text-amber-400",
  auto_approved: "bg-emerald-500/15 text-emerald-400",
  approved: "bg-emerald-500/15 text-emerald-400",
  executed: "bg-emerald-500/15 text-emerald-400",
  denied: "bg-slate-500/15 text-slate-400",
  failed: "bg-rose-500/15 text-rose-400",
  expired: "bg-slate-500/15 text-slate-400",
};

const STATUS_LABELS: Record<ActionStatus, string> = {
  blocked: "Blocked",
  pending: "Pending",
  auto_approved: "Auto-approved",
  approved: "Approved",
  executed: "Executed",
  denied: "Denied",
  failed: "Failed",
  expired: "Expired",
};

const RISK_STYLES: Record<RiskLevel, string> = {
  low: "text-emerald-400",
  medium: "text-amber-400",
  high: "text-rose-400",
};

export function AuditTable({ actions }: { actions: AgentAction[] }) {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [expanded, setExpanded] = useState<string | null>(null);

  const categories = useMemo(
    () => [...new Set(actions.map((a) => a.category_key))],
    [actions],
  );

  const filtered = actions.filter(
    (a) =>
      (statusFilter === "all" || a.status === statusFilter) &&
      (categoryFilter === "all" || a.category_key === categoryFilter),
  );

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm outline-none focus:border-emerald-500"
        >
          <option value="all">All statuses</option>
          {Object.keys(STATUS_LABELS).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s as ActionStatus]}
            </option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm outline-none focus:border-emerald-500"
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <span className="ml-auto self-center text-xs text-slate-500">
          {filtered.length} of {actions.length} entries
        </span>
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-slate-800">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-900/80 text-xs uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3">When</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Risk</th>
              <th className="px-4 py-3">Outcome</th>
              <th className="px-4 py-3">Decided by</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  No actions yet — go ask the agent to do something.
                </td>
              </tr>
            )}
            {filtered.map((action) => (
              <Fragment key={action.id}>
                <tr
                  onClick={() => setExpanded(expanded === action.id ? null : action.id)}
                  className="cursor-pointer border-t border-slate-800/70 hover:bg-slate-900/50"
                >
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                    {new Date(action.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs">{action.tool_name}</span>
                    <span className="ml-2 text-xs text-slate-500">{action.category_key}</span>
                  </td>
                  <td className={`px-4 py-3 text-xs font-semibold ${RISK_STYLES[action.risk_level]}`}>
                    {action.risk_level}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLES[action.status]}`}
                    >
                      {STATUS_LABELS[action.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400">
                    {action.decided_by ?? "—"}
                  </td>
                </tr>
                {expanded === action.id && (
                  <tr className="border-t border-slate-800/40 bg-slate-950/60">
                    <td colSpan={5} className="px-4 py-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <p className="text-[11px] uppercase tracking-wider text-slate-500">
                            Proposed input
                          </p>
                          <pre className="mt-1 overflow-x-auto rounded bg-slate-900 p-2 text-xs text-slate-300">
                            {JSON.stringify(action.input, null, 2)}
                          </pre>
                        </div>
                        <div>
                          <p className="text-[11px] uppercase tracking-wider text-slate-500">
                            Result
                          </p>
                          <pre className="mt-1 overflow-x-auto rounded bg-slate-900 p-2 text-xs text-slate-300">
                            {action.result ? JSON.stringify(action.result, null, 2) : "—"}
                          </pre>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
