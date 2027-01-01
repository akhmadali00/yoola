-- Yoola: 3-migratsiya. Vazifalar, Maqsadlar, Sport, Ish va Taqdimotlar.
-- Supabase SQL Editor'da bir marta ishga tushiring (qayta ishga tushirsa ham xavfsiz).
-- Sana va soatlar Toshkent vaqtida matn/sana ko'rinishida saqlanadi (Toshkentda yozgi vaqt yo'q).

-- ===== Vazifalar =====
create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  kind text not null default 'task' check (kind in ('task','meeting','visit')),
  place text,
  due_date date not null,
  due_time text check (due_time is null or due_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  repeat text not null default 'once' check (repeat in ('once','daily','every_other_day')),
  category text not null default 'Shaxsiy',
  reminders int[] not null default '{}',          -- necha daqiqa oldin: 1440, 120, 60, 30, 10
  done_at timestamptz,                             -- bir martalik: qachon bajarilgan
  last_done_on date,                               -- takroriy: oxirgi bajarilgan kun
  created_at timestamptz not null default now()
);
create index if not exists tasks_due on tasks (due_date);
alter table tasks enable row level security;

-- Yuborilgan eslatmalar (ikki marta yuborilmasligi uchun)
create table if not exists reminders_sent (
  key text primary key,
  sent_at timestamptz not null default now()
);
alter table reminders_sent enable row level security;

-- ===== Maqsadlar =====
create table if not exists goals (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'Shaxsiy' check (category in ('Shaxsiy','Oilaviy','Kasbiy','Moliyaviy')),
  budget bigint not null default 0 check (budget >= 0),
  saved bigint not null default 0 check (saved >= 0),
  pct int not null default 0 check (pct between 0 and 100),
  due_month date,                                  -- oyning 1-kuni
  done_at timestamptz,
  created_at timestamptz not null default now()
);
alter table goals enable row level security;

-- ===== Sport =====
create table if not exists workouts (
  id uuid primary key default gen_random_uuid(),
  done_on date not null,
  place text not null default 'gym' check (place in ('gym','home')),
  title text,
  minutes int check (minutes is null or minutes between 1 and 600),
  source text not null default 'web' check (source in ('web','bot_text','bot_voice')),
  created_at timestamptz not null default now()
);
create index if not exists workouts_day on workouts (done_on);
alter table workouts enable row level security;

create table if not exists body_metrics (
  id uuid primary key default gen_random_uuid(),
  measured_on date not null,
  weight_kg numeric(5,1) not null check (weight_kg > 0),
  height_cm int check (height_cm is null or height_cm between 50 and 250),
  created_at timestamptz not null default now()
);
alter table body_metrics enable row level security;

-- Haftalik reja: 1 = dushanba ... 7 = yakshanba
create table if not exists sport_plan (
  dow int primary key check (dow between 1 and 7),
  place text not null check (place in ('gym','home','rest')),
  title text
);
alter table sport_plan enable row level security;

-- ===== Ish =====
alter table projects add column if not exists platforms text not null default '';
alter table projects add column if not exists work_pct int not null default 0;
alter table projects add column if not exists ads_note text not null default '';
alter table projects add column if not exists new_followers int not null default 0;
alter table projects add column if not exists videos int not null default 0;
alter table projects add column if not exists views bigint not null default 0;
alter table projects add column if not exists reserve int not null default 0;

create table if not exists shoots (
  id uuid primary key default gen_random_uuid(),
  shoot_date date not null,
  shoot_time text check (shoot_time is null or shoot_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  place text,
  topic text not null,
  project_id uuid references projects(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table shoots enable row level security;

create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  post_date date not null,
  post_time text check (post_time is null or post_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  channel text not null default 'Instagram',
  title text not null,
  project_id uuid references projects(id) on delete set null,
  status text not null default 'preparing' check (status in ('preparing','pending','approved','posted')),
  created_at timestamptz not null default now()
);
alter table posts enable row level security;

-- ===== Taqdimotlar =====
create table if not exists presentations (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  project text,
  slides int not null default 0 check (slides >= 0),
  url text,
  access text not null default 'only_me' check (access in ('only_me','link_password','public')),
  created_at timestamptz not null default now()
);
alter table presentations enable row level security;

-- ===== Eslatma cron'i uchun maxfiy kalit (faqat bazada saqlanadi) =====
insert into settings (key, value) values ('ping_token', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (key) do nothing;
