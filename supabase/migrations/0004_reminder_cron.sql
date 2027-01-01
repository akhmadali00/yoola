-- Yoola: 4-migratsiya. Har daqiqada eslatmalarni tekshiradigan jadval (Supabase pg_cron + pg_net).
-- Vercel'ning bepul tarifida cron kuniga bir marta ishlaydi, shuning uchun aniq vaqtli eslatmalar
-- (masalan "uchrashuvga 1 soat qoldi") shu yerdan chaqiriladi.
-- Kalit settings jadvalidagi 'ping_token' dan har safar o'qiladi, kodga yozilmaydi.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

do $$ begin
  perform cron.unschedule('yoola-reminders');
exception when others then null; end $$;

select cron.schedule(
  'yoola-reminders',
  '* * * * *',
  $$ select net.http_get(
       url := 'https://yoola-blond.vercel.app/api/cron/reminders?k=' || (select value from settings where key = 'ping_token'),
       timeout_milliseconds := 20000
     ) $$
);
