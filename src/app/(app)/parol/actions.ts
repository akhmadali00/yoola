"use server";
import bcrypt from "bcryptjs";
import { requireSession } from "@/lib/auth";
import { db, must } from "@/lib/db";

export type PassResult = { ok: boolean; message: string };

export async function setCredentials(_prev: PassResult | null, fd: FormData): Promise<PassResult> {
  await requireSession();
  const login = String(fd.get("login") ?? "").trim();
  const p1 = String(fd.get("password") ?? "");
  const p2 = String(fd.get("password2") ?? "");
  if (login.length < 3) return { ok: false, message: "Login kamida 3 belgi bo'lsin" };
  if (p1.length < 10) return { ok: false, message: "Parol kamida 10 belgi bo'lsin" };
  if (p1 !== p2) return { ok: false, message: "Parollar mos kelmadi" };
  try {
    const hash = await bcrypt.hash(p1, 12);
    must(await db().from("owner").delete().neq("id", "00000000-0000-0000-0000-000000000000"));
    must(await db().from("owner").insert({ login, password_hash: hash }));
  } catch (e) {
    return { ok: false, message: `Saqlab bo'lmadi: ${e instanceof Error ? e.message : "noma'lum xato"}` };
  }
  return { ok: true, message: "Saqlandi. Endi saytga shu login va parol bilan kirasiz." };
}
