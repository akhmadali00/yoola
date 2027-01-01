-- Yoola: 2-migratsiya. Naqd/karta hisoblari va Obunalar.
-- Supabase SQL Editor'da bir marta ishga tushiring (qayta ishga tushirsa ham xavfsiz).

-- 1) Har bir pul harakati qaysi hisobdan ekani. Eski yozuvlar "karta" deb olinadi.
alter table transactions add column if not exists account text not null default 'card';
do $$ begin
  alter table transactions add constraint transactions_account_check check (account in ('cash','card'));
exception when duplicate_object then null; end $$;

-- 2) Boshlang'ich qoldiqlar: eski boshlang'ich balans kartaga o'tadi
insert into settings (key, value)
select 'opening_card', coalesce((select value from settings where key = 'opening_balance'), '0')
on conflict (key) do nothing;
insert into settings (key, value) values ('opening_cash', '0') on conflict (key) do nothing;

-- 3) Hisoblar bo'yicha balans (boshlang'ich qoldiq + barcha harakatlar)
create or replace function balance_by_account() returns table(account text, balance bigint)
language sql stable as $$
  select a.account,
         (coalesce((select value::bigint from settings where key = 'opening_' || a.account), 0)
          + coalesce((select sum(case when t.type in ('income','loan_in','repay_in') then t.amount else -t.amount end)
                      from transactions t where t.account = a.account), 0))::bigint
  from (values ('cash'), ('card')) as a(account)
$$;

-- Umumiy balans endi naqd + karta yig'indisi
create or replace function balance_total() returns bigint
language sql stable as $$
  select coalesce(sum(balance), 0)::bigint from balance_by_account()
$$;

revoke execute on function balance_by_account() from public, anon, authenticated;
grant execute on function balance_by_account() to service_role;

-- 4) Obunalar (har oy takrorlanadigan to'lovlar). Eski "takroriy to'lovlar" shu yerga ko'chiriladi.
create table if not exists subscriptions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  amount bigint not null check (amount > 0),
  day_of_month int not null check (day_of_month between 1 and 31),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table subscriptions enable row level security;

insert into subscriptions (title, amount, day_of_month, active)
select r.title, r.amount, r.day_of_month, r.active
from recurring_payments r
where not exists (select 1 from subscriptions);
