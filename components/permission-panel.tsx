"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, LockOpen } from "lucide-react";
import type { AutoApproveMaxRisk, CategoryKey, RiskLevel } from "@/lib/types";

interface CategoryView {
  key: CategoryKey;
  label: string;
  description: string;
  enabled: boolean;
  autoApproveMaxRisk: AutoApproveMaxRisk;
  tools: { name: string; risk: RiskLevel }[];
}

const RISK_COLORS: Record<RiskLevel, string> = {
  low: "text-emerald-400 bg-emerald-500/10",
  medium: "text-amber-400 bg-amber-500/10",
  high: "text-rose-400 bg-rose-500/10",
};

const CEILING_OPTIONS: { value: AutoApproveMaxRisk; label: string }[] = [
  { value: "none", label: "Approve everything manually" },
  { value: "low", label: "Auto-approve low risk" },
  { value: "medium", label: "Auto-approve low + medium risk" },
];

export function PermissionPanel({
  categories,
  tierCeiling,
  tierName,
}: {
  categories: CategoryView[];
  /** Highest ceiling this user's tier allows — mirrored server-side. */
  tierCeiling: AutoApproveMaxRisk;
  tierName: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  async function patch(
    category: CategoryKey,
    body: { enabled?: boolean; autoApproveMaxRisk?: AutoApproveMaxRisk },
  ) {
    setError(null);
    setBusyKey(category);
    try {
      const res = await fetch("/api/permissions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, ...body }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Update failed");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusyKey(null);
    }
  }

  const ceilingRank: Record<AutoApproveMaxRisk, number> = { none: 0, low: 1, medium: 2 };

  return (
    <div className="space-y-4">
      {error && (
        <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm text-rose-300">
          {error}
        </p>
      )}

      {categories.map((cat) => (
        <div
          key={cat.key}
          className={`rounded-xl border p-4 transition ${
            cat.enabled ? "border-emerald-600/40 bg-slate-900/60" : "border-slate-800 bg-slate-950/40"
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="flex items-center gap-2 font-semibold">
                {cat.enabled ? (
                  <LockOpen className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Lock className="h-4 w-4 text-slate-500" />
                )}
                {cat.label}
              </h3>
              <p className="mt-1 text-sm text-slate-400">{cat.description}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {cat.tools.map((tool) => (
                  <span
                    key={tool.name}
                    className={`rounded px-1.5 py-0.5 font-mono text-[11px] ${RISK_COLORS[tool.risk]}`}
                    title={`${tool.risk} risk`}
                  >
                    {tool.name} · {tool.risk}
                  </span>
                ))}
              </div>
            </div>

            <button
              onClick={() => patch(cat.key, { enabled: !cat.enabled })}
              disabled={busyKey === cat.key}
              role="switch"
              aria-checked={cat.enabled}
              className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50 ${
                cat.enabled ? "bg-emerald-500" : "bg-slate-700"
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${
                  cat.enabled ? "left-[22px]" : "left-0.5"
                }`}
              />
            </button>
          </div>

          {cat.enabled && (
            <div className="mt-3 border-t border-slate-800 pt-3">
              <label className="block text-xs text-slate-400">
                Auto-approve ceiling
                <select
                  value={cat.autoApproveMaxRisk}
                  onChange={(e) =>
                    patch(cat.key, {
                      autoApproveMaxRisk: e.target.value as AutoApproveMaxRisk,
                    })
                  }
                  disabled={busyKey === cat.key}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 outline-none focus:border-emerald-500"
                >
                  {CEILING_OPTIONS.map((opt) => {
                    const locked = ceilingRank[opt.value] > ceilingRank[tierCeiling];
                    return (
                      <option key={opt.value} value={opt.value} disabled={locked}>
                        {opt.label}
                        {locked ? ` — requires a higher tier (you are ${tierName})` : ""}
                      </option>
                    );
                  })}
                </select>
              </label>
              <p className="mt-1.5 text-[11px] text-slate-500">
                High-risk actions always wait for your approval, at every tier.
              </p>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
