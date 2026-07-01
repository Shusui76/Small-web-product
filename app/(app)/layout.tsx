import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ClipboardCheck,
  MessageSquare,
  ScrollText,
  ShieldCheck,
} from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";
import { TrustCard } from "@/components/trust-card";
import { createSupabaseServerClient, getAuthenticatedUser } from "@/lib/supabase/server";
import { ensureUserSetup, getTrustState } from "@/lib/trust";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  await ensureUserSetup(user.id);
  const trust = await getTrustState(user.id);

  const supabase = await createSupabaseServerClient();
  const { count: pendingCount } = await supabase
    .from("agent_actions")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");

  const nav = [
    { href: "/chat", label: "Chat", icon: MessageSquare },
    { href: "/permissions", label: "Permissions", icon: ShieldCheck },
    { href: "/queue", label: "Queue", icon: ClipboardCheck, badge: pendingCount ?? 0 },
    { href: "/audit", label: "Audit log", icon: ScrollText },
  ];

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-64 shrink-0 flex-col gap-4 border-r border-slate-800 bg-slate-950/60 p-4">
        <Link href="/chat" className="px-2 text-lg font-bold tracking-tight">
          Trust<span className="text-emerald-400">Agent</span>
        </Link>

        <nav className="flex flex-col gap-1">
          {nav.map(({ href, label, icon: Icon, badge }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              <Icon className="h-4 w-4" />
              {label}
              {badge ? (
                <span className="ml-auto rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-400">
                  {badge}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>

        <div className="mt-auto space-y-3">
          <TrustCard trust={trust} />
          <div className="flex items-center justify-between px-1">
            <span className="truncate text-xs text-slate-500" title={user.email ?? ""}>
              {user.email}
            </span>
            <SignOutButton />
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
