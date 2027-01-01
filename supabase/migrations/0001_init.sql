-- Yoola: 1-bosqich sxemasi (kirish, moliya, bot)
-- Supabase SQL Editor'da bir marta ishga tushiring.

create extension if not exists pgcrypto;

-- Yagona foydalanuvchi (egasi)
create table if not exists owner (
  id uuid primary key default gen_random_uuid(),
  login text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

-- Ishonchli qurilmalar (cookie tokeni faqat hash ko'rinishida saqlanadi)
create table if not exists devices (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  label text not null default 'Noma''lum qurilma',
  trusted_until timestamptz not null,
  last_seen timestamptz not null default now(),
  revoked boolean not null default false,
  created_at timestamptz not null default now()
);

-- Yangi qurilmadan kirish so'rovlari (Telegram tasdig'i)
create table if not exists login_challenges (
  id uuid primary key default gen_random_uuid(),
  device_label text not null,
  ip text,
  status text not null default 'pending' check (status in ('pending','approved','denied','expired','used')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '5 minutes')
);

-- Muvaffaqiyatsiz kirish urinishlari (brute-force himoyasi)
create table if not exists login_attempts (
  id bigserial primary key,
  ip text,
  created_at timestamptz not null default now()
);
create index if not exists login_attempts_recent on login_attempts (created_at);

-- Sozlamalar (boshlang'ich balans, oylik limit va h.k.)
create table if not exists settings (
  key text primary key,
  value text not null
);
insert into settings (key, value) values ('opening_balance', '0'), ('monthly_limit', '0')
on conflict (key) do nothing;

-- Loyihalar
create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  kind text not null default 'performance',
  created_at timestamptz not null default now()
);

-- Qarzlar: borrowed = men olganman, lent = men berganman
create table if not exists debts (
  id uuid primary key default gen_random_uuid(),
  direction text not null check (direction in ('borrowed','lent')),
  party text not null,
  principal bigint not null check (principal > 0),
  due_date date,
  created_at timestamptz not null default now()
);

-- Pul harakati. Turlar:
--  income, expense          : oddiy kirim/chiqim (statistikaga kiradi)
--  loan_in / loan_out       : qarz olindi / qarz berildi (statistikaga kirmaydi)
--  repay_out / repay_in     : qarz to'landi / qarz qaytarildi
create table if not exists transactions (
  id uuid primary key default gen_random_uuid(),
  occurred_at timestamptz not null default now(),
  type text not null check (type in ('income','expense','loan_in','loan_out','repay_out','repay_in')),
  amount bigint not null check (amount > 0),
  category text,
  note text,
  project_id uuid references projects(id) on delete set null,
  debt_id uuid references debts(id) on delete set null,
  source text not null default 'web' check (source in ('web','bot_text','bot_voice')),
  created_at timestamptz not null default now()
);
create index if not exists transactions_time on transactions (occurred_at desc);
create index if not exists transactions_project on transactions (project_id);
create index if not exists transactions_debt on transactions (debt_id);

-- Turkum limitlari
create table if not exists category_limits (
  category text primary key,
  monthly_limit bigint not null check (monthly_limit > 0)
);

-- Takroriy to'lovlar
create table if not exists recurring_payments (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  amount bigint not null check (amount > 0),
  day_of_month int not null check (day_of_month between 1 and 31),
  remind_days_before int not null default 1,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Bot: tasdiqlashni kutayotgan amallar
create table if not exists pending_actions (
  id uuid primary key default gen_random_uuid(),
  payload jsonb not null,
  created_at timestamptz not null default now()
);

-- Xavfsizlik: brauzer Supabase'ga to'g'ridan-to'g'ri murojaat qilmaydi.
-- RLS yoqilgan va hech qanday policy yo'q: faqat server (service role) kira oladi.
alter table owner enable row level security;
alter table devices enable row level security;
alter table login_challenges enable row level security;
alter table login_attempts enable row level security;
alter table settings enable row level security;
alter table projects enable row level security;
alter table debts enable row level security;
alter table transactions enable row level security;
alter table category_limits enable row level security;
alter table recurring_payments enable row level security;
alter table pending_actions enable row level security;

-- ===== Hisob-kitob funksiyalari (faqat server chaqiradi) =====

create or replace function balance_total() returns bigint
language sql stable as $$
  select coalesce((select value::bigint from settings where key = 'opening_balance'), 0)
       + coalesce(sum(case when type in ('income','loan_in','repay_in') then amount else -amount end), 0)
  from transactions
$$;

-- Kirim/chiqim: kun, hafta yoki oy bo'yicha (Toshkent vaqti). Qarz harakatlari kirmaydi.
create or replace function flow_by_bucket(_from timestamptz, _to timestamptz, _bucket text)
returns table(bucket text, income bigint, expense bigint)
language sql stable as $$
  select to_char(date_trunc(_bucket, occurred_at at time zone 'Asia/Tashkent'), 'YYYY-MM-DD') as bucket,
         coalesce(sum(amount) filter (where type = 'income'), 0)::bigint,
         coalesce(sum(amount) filter (where type = 'expense'), 0)::bigint
  from transactions
  where occurred_at >= _from and occurred_at < _to and type in ('income','expense')
  group by 1 order by 1
$$;

create or replace function expense_by_category(_from timestamptz, _to timestamptz)
returns table(category text, total bigint)
language sql stable as $$
  select coalesce(category, 'Boshqa'), sum(amount)::bigint
  from transactions
  where type = 'expense' and occurred_at >= _from and occurred_at < _to
  group by 1 order by 2 desc
$$;

create or replace function project_totals(_from timestamptz, _to timestamptz)
returns table(project_id uuid, name text, income bigint, expense bigint)
language sql stable as $$
  select p.id, p.name,
         coalesce(sum(t.amount) filter (where t.type = 'income'), 0)::bigint,
         coalesce(sum(t.amount) filter (where t.type = 'expense'), 0)::bigint
  from projects p
  left join transactions t on t.project_id = p.id and t.occurred_at >= _from and t.occurred_at < _to
  group by p.id, p.name
  order by 3 desc
$$;

create or replace function debts_with_remaining()
returns table(id uuid, direction text, party text, principal bigint, due_date date, created_at timestamptz, repaid bigint)
language sql stable as $$
  select d.id, d.direction, d.party, d.principal, d.due_date, d.created_at,
         coalesce((select sum(t.amount) from transactions t
                   where t.debt_id = d.id and t.type in ('repay_out','repay_in')), 0)::bigint
  from debts d
  order by d.created_at
$$;

-- Bu funksiyalarni brauzer (anon/authenticated) chaqira olmasin
revoke execute on function balance_total() from public, anon, authenticated;
revoke execute on function flow_by_bucket(timestamptz, timestamptz, text) from public, anon, authenticated;
revoke execute on function expense_by_category(timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function project_totals(timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function debts_with_remaining() from public, anon, authenticated;

grant execute on function balance_total() to service_role;
grant execute on function flow_by_bucket(timestamptz, timestamptz, text) to service_role;
grant execute on function expense_by_category(timestamptz, timestamptz) to service_role;
grant execute on function project_totals(timestamptz, timestamptz) to service_role;
grant execute on function debts_with_remaining() to service_role;
