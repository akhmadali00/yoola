# Yoola

Shaxsiy yordamchi: sayt, Telegram Mini App va Telegram bot. 1-bosqich: kirish (Telegram tasdig'i bilan), Moliya, bot (matn va ovozli kiritish), kunlik hisobot.

## Ishga tushirish (terminal kerak emas)

**1. Supabase (ma'lumotlar bazasi).** Loyiha yaratilgan va jadvallar `supabase/migrations/0001_init.sql` orqali qo'shilgan bo'lishi kerak.
Kerakli ikkita qiymat:
- `SUPABASE_URL`: `https://<loyiha-id>.supabase.co`. Supabase > Project Settings > **General** da "Project ID" turadi.
- `SUPABASE_SERVICE_ROLE_KEY`: Project Settings > **API Keys** > **Secret keys** > `default` qatoridagi ko'z belgisini bosing va nusxa oling (`sb_secret_...` bilan boshlanadi).

**2. Telegram bot.**
- Telegram'da @BotFather'ni oching, `/newbot` yozing, nom va `...bot` bilan tugaydigan username bering. U sizga token beradi: `TELEGRAM_BOT_TOKEN`.
- @userinfobot'ga `/start` yozing, u raqamli ID beradi: `TELEGRAM_OWNER_ID`.

**3. API kalitlari.**
- `ANTHROPIC_API_KEY`: console.anthropic.com > API Keys (Claude.ai obunasidan alohida, balans to'ldirish kerak).
- `ELEVENLABS_API_KEY`: elevenlabs.io > Developers > API Keys.

**4. Ikki maxfiy qator.** `SESSION_SECRET` va `CRON_SECRET`: har biriga 40 ta tasodifiy belgi yozing (klaviaturada bosib chiqing), ikkalasi har xil bo'lsin.

**5. Vercel.** vercel.com > Add New > Project > `yoola` reposini tanlang > Import. "Environment Variables" bo'limiga `.env.example` dagi 8 ta o'zgaruvchini qo'shing (birinchi maydonga butun blokni joylashtirsangiz, Vercel o'zi ajratadi). Deploy bosing.

Deploy tugaganda webhook, bot buyruqlari va menyu tugmasi avtomatik o'rnatiladi.

**6. Login va parol.** Telegram'da botingizni oching > `/start` > "Yoola'ni ochish" tugmasi. Birinchi marta login va parol belgilaysiz (parolni keyin Sozlamalar > "Parolni almashtirish" dan o'zgartirish mumkin). Shundan keyin saytga brauzerdan kirasiz: yangi qurilmada botga "Ha, bu men" tasdig'i keladi.

## Xavfsizlik

- Brauzer Supabase'ga murojaat qilmaydi. Barcha jadvallarda RLS yoqilgan, policy yo'q, faqat server kalit bilan kiradi.
- Sessiya: imzolangan httpOnly cookie (30 kun). Parol bcrypt bilan saqlanadi.
- Yangi qurilma: login + parol + Telegram tasdig'i. 15 daqiqada 5 ta xato urinishdan keyin bloklanadi.
- Bot faqat `TELEGRAM_OWNER_ID` ga javob beradi. Webhook maxfiy sarlavha bilan himoyalangan.
- Mini App kirishi Telegram imzosi va egasining ID'si bo'yicha tekshiriladi.

## Bot

Matn yoki ovozli xabar yuboring: "taksiga 25 ming", "IMZO'dan 3 mln tushdi", "Azizga 500 ming qarz berdim". Bot tushunganini ko'rsatadi, "Tasdiqlash" bosasiz. Buyruqlar: `/balans`, `/qarz`. Kunlik hisobot taxminan 21:30, ertalabki xabar taxminan 08:00 (Toshkent). Vercel Hobby rejasida vaqt bir soat atrofida og'ishi mumkin.

## Dasturchilar uchun

```
npm install
npm run dev
npm run typecheck
npm test
```
Lokal ishlatish uchun `.env.example` ni `.env.local` ga nusxalab to'ldiring.
