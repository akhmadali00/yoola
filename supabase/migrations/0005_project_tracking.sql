-- Yoola: 5-migratsiya. Loyiha boshlanish ma'lumotlari, progress va ijtimoiy tarmoq snapshotlari.
alter table projects add column if not exists start_date date;
alter table projects add column if not exists start_followers int not null default 0;
alter table projects add column if not exists start_videos int not null default 0;
alter table projects add column if not exists start_views bigint not null default 0;
alter table projects add column if not exists target_videos int not null default 0;
alter table projects add column if not exists followers int not null default 0;
alter table projects add column if not exists ig_handle text not null default '';
alter table projects add column if not exists yt_handle text not null default '';
alter table projects add column if not exists synced_at timestamptz;
alter table projects add column if not exists sync_note text not null default '';

create table if not exists project_snapshots (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  platform text not null check (platform in ('instagram','youtube')),
  day date not null,
  followers int,
  views bigint,
  videos int,
  created_at timestamptz not null default now(),
  unique (project_id, platform, day)
);
alter table project_snapshots enable row level security;
