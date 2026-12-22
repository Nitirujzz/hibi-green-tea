-- YaanPass tables. Safe to run again. RLS is on with no policy: only the app's service role can read or write.
create table if not exists public.yaan_members (
  code text primary key check (code ~ '^[0-9]{6}$'),
  line_id text unique,                 -- LINE userId; cleared when the customer deletes their card
  name text not null,
  consent_at timestamptz not null,
  consent_version text not null,
  reset_at timestamptz,                -- events up to this time do not count
  prev_reset_at timestamptz,           -- for undoing a reset
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.yaan_events (
  member text not null references public.yaan_members (code),
  seq integer not null check (seq > 0), -- the primary key stops two devices from writing the same step
  type text not null check (type in ('visit', 'pick', 'skip', 'prize', 'void')),
  shop text,                            -- visit/void: where; pick: the shop chosen
  used_from text,                       -- visit/void: the shop that sent the customer, when a right was used
  data jsonb not null default '{}',
  at timestamptz not null,
  primary key (member, seq)
);
create index if not exists yaan_events_at_idx on public.yaan_events (at);
create index if not exists yaan_events_shop_idx on public.yaan_events (shop, at);

create table if not exists public.yaan_shops (
  id text primary key,
  name text not null,
  menu text not null default '',
  right_text text not null,
  min_bill integer not null check (min_bill > 0),
  weekly_cap integer not null check (weekly_cap >= 0),
  is_open boolean not null default true
);

create table if not exists public.yaan_shop_keys (
  shop text primary key,
  key_hash text not null
);

create table if not exists public.yaan_config (
  id integer primary key default 1 check (id = 1),
  wave integer not null default 1 check (wave in (1, 2)),
  p4 text not null default '',
  p6 text not null default '',
  p10 text not null default '',
  since timestamptz,
  prev_since timestamptz
);

alter table public.yaan_members enable row level security;
alter table public.yaan_events enable row level security;
alter table public.yaan_shops enable row level security;
alter table public.yaan_shop_keys enable row level security;
alter table public.yaan_config enable row level security;

grant select, insert, update, delete on public.yaan_members, public.yaan_events, public.yaan_shops,
  public.yaan_shop_keys, public.yaan_config to service_role;
