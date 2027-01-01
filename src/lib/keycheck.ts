/** SUPABASE_SERVICE_ROLE_KEY to'g'ri turdagi kalitmi? Kalitning o'zini hech qachon ko'rsatmaydi. */
export function keyProblem(key: string | undefined): string | null {
  if (!key) return "SUPABASE_SERVICE_ROLE_KEY Vercel'da yo'q.";
  if (key !== key.trim()) return "Kalitning boshida yoki oxirida bo'sh joy bor. Uni tozalab qayta kiriting.";
  if (key.startsWith("sb_publishable_")) return "Bu ochiq (publishable) kalit. Kerakli kalit: Secret keys bo'limidagi `default` (sb_secret_... bilan boshlanadi).";
  if (key.startsWith("sb_secret_")) return null;
  const parts = key.split(".");
  if (parts.length === 3) {
    try {
      const role = JSON.parse(Buffer.from(parts[1], "base64url").toString()).role;
      if (role !== "service_role") return `Bu kalit "${role}" roli uchun. Kerakli kalit: Secret keys bo'limidagi \`default\` yoki service_role.`;
      return null;
    } catch {
      return "Kalit formati noto'g'ri.";
    }
  }
  return "Kalit formati noma'lum. Secret keys bo'limidagi `default` qiymatini kiriting.";
}
