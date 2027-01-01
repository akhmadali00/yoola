# Yoola

Shaxsiy yordamchi: sayt + Telegram Mini App + Telegram bot. 1-bosqich: kirish (Telegram 2 bosqichli tasdiq bilan), Moliya, bot (matn va ovozli kiritish), kunlik hisobot.

Texnologiyalar: Next.js (App Router, TypeScript), Supabase (faqat server tomondan), grammY, Vercel.

## Sozlash (barcha kalitlarni o'zingiz kiritasiz, chatga yubormang)

1. **Supabase**: yangi loyiha oching. SQL Editor'da `supabase/migrations/0001_init.sql` faylini bir marta ishga tushiring. `Project Settings > API` dan `URL` va `service_role` kalitini oling.
2. **Telegram bot**: @BotFather orqali bot yarating, tokenni oling. Botga `/id` yozsangiz, o'zingizning Telegram ID'ingizni aytadi (bot hali ishga tushmagan bo'lsa, 5-qadamdan keyin).
3. **Kalitlar**: `cp .env.example .env.local` qiling va barcha qiymatlarni to'ldiring. Tasodifiy qatorlar uchun: `openssl rand -hex 32`.
4. **Vercel**: reponi ulang va `.env.local` dagi barcha qiymatlarni Vercel > Settings > Environment Variables'ga kiriting (`APP_URL` Vercel manzilingiz bo'lsin). Deploy qiling.
5. **Webhook**: `npm install`, so'ng `npm run set-webhook`. Bu botga webhook, buyruqlar va "Yoola" menyu tugmasini o'rnatadi.
6. **Egasi**: `npm run create-owner`. Login va parolni terminalda kiritasiz (parol ekranda ko'rinmaydi). `TELEGRAM_OWNER_ID` ni avval to'ldirgan bo'lishingiz kerak.

Shundan keyin saytga kiring. Birinchi kirishda Telegram'dan "Ha, bu men" tugmasini bosasiz, qurilma 30 kunga ishonchli bo'ladi.

## Xavfsizlik

- Brauzer Supabase'ga to'g'ridan-to'g'ri murojaat qilmaydi. Barcha jadvallarda RLS yoqilgan, policy yo'q. Faqat server `service_role` kaliti bilan kiradi.
- Sessiya imzolangan httpOnly cookie (30 kun). Parol bcrypt bilan saqlanadi.
- Yangi qurilma: login + parol + Telegram tasdig'i. 15 daqiqada 5 ta xato urinishdan keyin bloklanadi.
- Bot faqat egasining Telegram ID'siga javob beradi. Webhook maxfiy sarlavha bilan himoyalangan.
- Mini App kirishi Telegram imzosi (initData HMAC) va egasining ID'si bo'yicha tekshiriladi.

## Bot

Matn yoki ovozli xabar yuboring: "taksiga 25 ming", "IMZO'dan 3 mln tushdi", "Azizga 500 ming qarz berdim". Bot tushunganini ko'rsatadi, siz "Tasdiqlash" bosasiz. Buyruqlar: `/balans`, `/qarz`.

Kunlik hisobot 21:30 (Toshkent), ertalabki xabar 08:00. Vercel Cron `vercel.json` da (UTC bo'yicha). Cron so'rovlari `CRON_SECRET` bilan tasdiqlanadi.

## Buyruqlar

```
npm run dev         # lokal ishga tushirish
npm run typecheck
npm test
npm run build
```

## Keyingi bosqichlar

Sport, Maqsadlar, Ish, Vazifalar (eslatmalar bilan), Taqdimotlar (Claude orqali qo'shish).
