import { PermissionPanel } from "@/components/permission-panel";
import { ACTION_TOOLS } from "@/lib/actions/registry";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { getTrustState, maxCeilingForTier, tierDef } from "@/lib/trust";
import type { AutoApproveMaxRisk, CategoryKey, UserPermission } from "@/lib/types";

export default async function PermissionsPage() {
  const user = await getAuthenticatedUser();
  const supabase = await createSupabaseServerClient();

  const [{ data: categories }, { data: permissions }] = await Promise.all([
    supabase.from("action_categories").select("*").order("key"),
    supabase.from("user_permissions").select("*"),
  ]);

  const trust = await getTrustState(user!.id);
  const permByKey = new Map(
    (permissions as UserPermission[] | null)?.map((p) => [p.category_key, p]) ?? [],
  );

  const view = (categories ?? []).map((cat) => {
    const perm = permByKey.get(cat.key as CategoryKey);
    return {
      key: cat.key as CategoryKey,
      label: cat.label as string,
      description: cat.description as string,
      enabled: perm?.enabled ?? false,
      autoApproveMaxRisk: (perm?.auto_approve_max_risk ?? "none") as AutoApproveMaxRisk,
      tools: ACTION_TOOLS.filter((t) => t.category === cat.key).map((t) => ({
        name: t.name,
        risk: t.risk,
      })),
    };
  });

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto px-6 py-8">
      <h1 className="text-2xl font-bold">Permissions</h1>
      <p className="mt-1 text-sm text-slate-400">
        This is your agent&apos;s allowlist. Locked categories are hard-blocked on the server —
        the agent can propose those actions, but nothing runs. Unlocking a category still queues
        anything above your auto-approve ceiling.
      </p>
      <div className="mt-6">
        <PermissionPanel
          categories={view}
          tierCeiling={maxCeilingForTier(trust.tier)}
          tierName={tierDef(trust.tier).name}
        />
      </div>
    </main>
  );
}
