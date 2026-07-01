-- TrustAgent initial schema.
-- Run this in the Supabase SQL editor (or via `supabase db push`).
--
-- Security model:
--   * Authenticated users can SELECT their own rows.
--   * No table accepts INSERT/UPDATE/DELETE from clients. All writes go
--     through the Next.js server using the service-role key, so the
--     allowlist and audit log cannot be tampered with from the browser.

-- ---------------------------------------------------------------------------
-- Reference data: the action categories the agent can ever touch.
-- ---------------------------------------------------------------------------
create table public.action_categories (
  key         text primary key,
  label       text not null,
  description text not null
);

insert into public.action_categories (key, label, description) values
  ('read_files',  'File access',  'List, read, write, and delete files in the agent''s sandbox workspace.'),
  ('send_email',  'Email',        'Draft and send emails on your behalf.'),
  ('browse_web',  'Web browsing', 'Search the web and fetch page contents.'),
  ('run_code',    'Code execution', 'Run Python snippets and shell commands in a sandbox.'),
  ('spend_money', 'Spending',     'Check balances and make purchases with a virtual budget.');

-- ---------------------------------------------------------------------------
-- THE ALLOWLIST. One row per user x category. Everything starts locked.
-- auto_approve_max_risk: highest risk level executed without manual sign-off.
--   'none'   -> every action in this category queues for approval
--   'low'    -> low-risk actions run automatically (requires tier 2)
--   'medium' -> low+medium run automatically (requires tier 3)
-- 'high' is intentionally not a valid value: high-risk actions always queue.
-- ---------------------------------------------------------------------------
create table public.user_permissions (
  user_id               uuid not null references auth.users (id) on delete cascade,
  category_key          text not null references public.action_categories (key),
  enabled               boolean not null default false,
  auto_approve_max_risk text not null default 'none'
                          check (auto_approve_max_risk in ('none', 'low', 'medium')),
  updated_at            timestamptz not null default now(),
  primary key (user_id, category_key)
);

-- ---------------------------------------------------------------------------
-- AUDIT LOG + APPROVAL QUEUE. One row per action the agent proposes, ever.
-- The approval queue is simply `where status = 'pending'`.
-- ---------------------------------------------------------------------------
create table public.agent_actions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  conversation_id uuid,
  category_key    text not null references public.action_categories (key),
  tool_name       text not null,
  risk_level      text not null check (risk_level in ('low', 'medium', 'high')),
  input           jsonb not null default '{}'::jsonb,
  status          text not null check (status in
                    ('blocked', 'pending', 'auto_approved', 'approved',
                     'denied', 'executed', 'failed', 'expired')),
  result          jsonb,
  decided_by      text check (decided_by in ('user', 'system')),
  created_at      timestamptz not null default now(),
  decided_at      timestamptz,
  executed_at     timestamptz
);

create index agent_actions_user_created_idx on public.agent_actions (user_id, created_at desc);
create index agent_actions_user_pending_idx on public.agent_actions (user_id) where status = 'pending';

-- ---------------------------------------------------------------------------
-- Gamification: one trust row per user, plus an append-only XP ledger.
-- ---------------------------------------------------------------------------
create table public.trust_state (
  user_id         uuid primary key references auth.users (id) on delete cascade,
  xp              integer not null default 0,
  tier            integer not null default 1 check (tier between 1 and 3),
  current_streak  integer not null default 0,
  longest_streak  integer not null default 0,
  last_active_date date,
  updated_at      timestamptz not null default now()
);

create table public.xp_events (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  kind          text not null,
  amount        integer not null,
  ref_action_id uuid references public.agent_actions (id),
  created_at    timestamptz not null default now()
);

create index xp_events_user_idx on public.xp_events (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Chat persistence.
-- ---------------------------------------------------------------------------
create table public.conversations (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  title      text not null default 'New conversation',
  created_at timestamptz not null default now()
);

create table public.messages (
  id              text primary key, -- AI SDK message ids are strings
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  role            text not null check (role in ('user', 'assistant', 'system')),
  parts           jsonb not null default '[]'::jsonb,
  created_at      timestamptz not null default now()
);

create index messages_conversation_idx on public.messages (conversation_id, created_at);

-- ---------------------------------------------------------------------------
-- Row Level Security: read your own rows; clients never write.
-- (No insert/update/delete policies exist, so those are denied for the
-- anon/authenticated roles. The service-role key bypasses RLS.)
-- ---------------------------------------------------------------------------
alter table public.action_categories enable row level security;
alter table public.user_permissions  enable row level security;
alter table public.agent_actions     enable row level security;
alter table public.trust_state       enable row level security;
alter table public.xp_events         enable row level security;
alter table public.conversations     enable row level security;
alter table public.messages          enable row level security;

create policy "categories are public reference data"
  on public.action_categories for select
  to authenticated using (true);

create policy "read own permissions"
  on public.user_permissions for select
  to authenticated using (user_id = (select auth.uid()));

create policy "read own actions"
  on public.agent_actions for select
  to authenticated using (user_id = (select auth.uid()));

create policy "read own trust"
  on public.trust_state for select
  to authenticated using (user_id = (select auth.uid()));

create policy "read own xp events"
  on public.xp_events for select
  to authenticated using (user_id = (select auth.uid()));

create policy "read own conversations"
  on public.conversations for select
  to authenticated using (user_id = (select auth.uid()));

create policy "read own messages"
  on public.messages for select
  to authenticated using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.user_id = (select auth.uid())
    )
  );

-- ---------------------------------------------------------------------------
-- Provision new users: locked permissions for every category + tier-1 trust.
-- The app also upserts these lazily, so this trigger is a convenience,
-- not a hard dependency.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.trust_state (user_id) values (new.id)
  on conflict (user_id) do nothing;

  insert into public.user_permissions (user_id, category_key)
  select new.id, key from public.action_categories
  on conflict (user_id, category_key) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
