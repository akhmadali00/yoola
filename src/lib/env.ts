export function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Muhit o'zgaruvchisi topilmadi: ${name}`);
  return v;
}
export function optionalEnv(name: string): string | undefined {
  return process.env[name] || undefined;
}
