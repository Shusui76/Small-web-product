import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock, ShieldCheck, TrendingUp } from "lucide-react";
import { getAuthenticatedUser } from "@/lib/supabase/server";

export default async function LandingPage() {
  const user = await getAuthenticatedUser();
  if (user) redirect("/chat");

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-10 px-6 py-16 text-center">
      <div className="space-y-4">
        <p className="text-sm font-semibold uppercase tracking-widest text-emerald-400">
          Zero-trust AI, gamified
        </p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">TrustAgent</h1>
        <p className="mx-auto max-w-xl text-lg text-slate-400">
          An AI agent that starts with <span className="text-slate-200">zero permissions</span>.
          Watch it get blocked, grant its first permission, and unlock its autonomy as it earns
          your trust.
        </p>
      </div>

      <div className="grid w-full gap-4 text-left sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <Lock className="mb-2 h-5 w-5 text-rose-400" />
          <h2 className="font-semibold">Everything starts locked</h2>
          <p className="mt-1 text-sm text-slate-400">
            Files, email, web, code, spending — the agent can propose, never act, until you unlock
            a category.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <ShieldCheck className="mb-2 h-5 w-5 text-sky-400" />
          <h2 className="font-semibold">Server-enforced allowlist</h2>
          <p className="mt-1 text-sm text-slate-400">
            Every attempt — allowed, queued, or blocked — is enforced server-side and written to an
            audit log you can inspect.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <TrendingUp className="mb-2 h-5 w-5 text-emerald-400" />
          <h2 className="font-semibold">Trust that compounds</h2>
          <p className="mt-1 text-sm text-slate-400">
            Daily streaks and reviewing actions earn XP. Higher tiers unlock batch approvals and
            semi-autonomous mode.
          </p>
        </div>
      </div>

      <div className="flex gap-4">
        <Link
          href="/signup"
          className="rounded-lg bg-emerald-500 px-6 py-3 font-semibold text-slate-950 transition hover:bg-emerald-400"
        >
          Get started
        </Link>
        <Link
          href="/login"
          className="rounded-lg border border-slate-700 px-6 py-3 font-semibold text-slate-200 transition hover:bg-slate-800"
        >
          Sign in
        </Link>
      </div>
    </main>
  );
}
