-- PakkaList: every table is locked. Only the server function can read or write.
create table workspaces (
  id uuid primary key default gen_random_uuid(),
  key text unique not null,
  name text not null,
  outlets text[] not null default '{Main}',
  created_at timestamptz not null default now()
);
create table checklists (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  code text unique not null,
  title text not null,
  role text not null default '',
  due_time text not null default '',
  status text not null default 'draft' check (status in ('draft','live')),
  steps jsonb not null default '[]',
  suggestion jsonb,
  made_by text not null default 'person',
  live_since date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on checklists(workspace_id);
create table runs (
  checklist_id uuid not null references checklists(id) on delete cascade,
  outlet text not null,
  day date not null,
  ticks jsonb not null default '{}',
  finished_at timestamptz,
  primary key (checklist_id, outlet, day)
);
alter table workspaces enable row level security;
alter table checklists enable row level security;
alter table runs enable row level security;
revoke all on workspaces, checklists, runs from anon, authenticated;
grant all on workspaces, checklists, runs to service_role;

-- Saves one tick without overwriting a tick made by someone else at the same moment.
create function set_tick(p_checklist uuid, p_outlet text, p_day date, p_step text, p_tick jsonb)
returns jsonb language plpgsql set search_path = public as $$
declare r runs; n int; total int;
begin
  insert into runs(checklist_id, outlet, day) values (p_checklist, p_outlet, p_day) on conflict do nothing;
  update runs set ticks = case when p_tick is null then ticks - p_step else ticks || jsonb_build_object(p_step, p_tick) end
    where checklist_id = p_checklist and outlet = p_outlet and day = p_day returning * into r;
  select jsonb_array_length(steps) into total from checklists where id = p_checklist;
  select count(*) into n from checklists c, jsonb_array_elements(c.steps) s where c.id = p_checklist and r.ticks ? (s->>'id');
  update runs set finished_at = case when n >= total then coalesce(finished_at, now()) else null end
    where checklist_id = p_checklist and outlet = p_outlet and day = p_day returning * into r;
  return to_jsonb(r);
end $$;
revoke all on function set_tick from public, anon, authenticated;
grant execute on function set_tick to service_role;
