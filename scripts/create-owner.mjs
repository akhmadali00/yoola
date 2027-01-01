// Egasining login va parolini o'rnatadi. Parol ekranda ko'rinmaydi va hech qayerga yozilmaydi.
// Ishga tushirish: npm run create-owner
import readline from "node:readline";
import bcrypt from "bcryptjs";
import { createClient } from "@supabase/supabase-js";

function ask(q, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (s) => { if (s.includes(q)) rl.output.write(s); else rl.output.write(""); };
    }
    rl.question(q, (a) => { rl.close(); if (hidden) process.stdout.write("\n"); resolve(a); });
  });
}

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error(".env.local ichida SUPABASE_URL va SUPABASE_SERVICE_ROLE_KEY bo'lishi kerak."); process.exit(1); }

const login = (await ask("Login: ")).trim();
const p1 = await ask("Parol (kamida 10 belgi): ", true);
const p2 = await ask("Parolni takrorlang: ", true);
if (!login) { console.error("Login bo'sh bo'lmasligi kerak."); process.exit(1); }
if (p1.length < 10) { console.error("Parol kamida 10 belgidan iborat bo'lsin."); process.exit(1); }
if (p1 !== p2) { console.error("Parollar mos kelmadi."); process.exit(1); }

const db = createClient(url, key, { auth: { persistSession: false } });
const hash = await bcrypt.hash(p1, 12);
await db.from("owner").delete().neq("id", "00000000-0000-0000-0000-000000000000"); // yagona egasi
const { error } = await db.from("owner").insert({ login, password_hash: hash });
if (error) { console.error("Xato:", error.message); process.exit(1); }
console.log("Tayyor. Endi saytda shu login va parol bilan kirasiz.");
