import { Flame, Sparkles } from "lucide-react";
import { TIERS, tierDef } from "@/lib/trust";
import type { TrustState } from "@/lib/types";

export function TrustCard({ trust }: { trust: TrustState }) {
  const current = tierDef(trust.tier);
  const next = TIERS.find((t) => t.tier === trust.tier + 1);

  // Progress toward the next tier considers both requirements.
  const xpProgress = next ? Math.min(1, trust.xp / next.minXp) : 1;
  const streakProgress = next
    ? Math.min(1, trust.current_streak / Math.max(1, next.minStreak))
    : 1;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Trust tier {trust.tier}
        </span>
        <span className="flex items-center gap-1 text-xs text-amber-400">
          <Flame className="h-3.5 w-3.5" />
          {trust.current_streak}-day streak
        </span>
      </div>
      <p className="mt-1 text-lg font-bold text-emerald-400">{current.name}</p>
      <p className="mt-1 flex items-center gap-1 text-sm text-slate-300">
        <Sparkles className="h-3.5 w-3.5 text-sky-400" />
        {trust.xp} XP
      </p>

      {next ? (
        <div className="mt-3 space-y-2">
          <div>
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>XP {trust.xp} / {next.minXp}</span>
            </div>
            <div className="mt-0.5 h-1.5 rounded-full bg-slate-800">
              <div
                className="h-1.5 rounded-full bg-sky-500"
                style={{ width: `${xpProgress * 100}%` }}
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>Streak {trust.current_streak} / {next.minStreak} days</span>
            </div>
            <div className="mt-0.5 h-1.5 rounded-full bg-slate-800">
              <div
                className="h-1.5 rounded-full bg-amber-500"
                style={{ width: `${streakProgress * 100}%` }}
              />
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            Next: <span className="text-slate-300">{next.name}</span> — {next.perks[0]}
          </p>
        </div>
      ) : (
        <p className="mt-3 text-[11px] text-slate-500">
          Max tier reached. High-risk actions still always need your sign-off.
        </p>
      )}
    </div>
  );
}
