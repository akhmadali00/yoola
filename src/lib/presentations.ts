import { db, must } from "./db";

export const ACCESS_LABEL = { only_me: "Faqat men", link_password: "Havola + parol", public: "Havola orqali ochiq" } as const;
export type Access = keyof typeof ACCESS_LABEL;
export interface Presentation { id: string; title: string; project: string | null; slides: number; url: string | null; access: Access; created_at: string }

export async function getPresentations(): Promise<Presentation[]> {
  return (must(await db().from("presentations").select("id,title,project,slides,url,access,created_at").order("created_at", { ascending: false })) ?? []) as Presentation[];
}
export async function addPresentation(p: { title: string; project: string | null; slides: number; url: string | null; access: Access }): Promise<void> {
  must(await db().from("presentations").insert({ ...p, title: p.title.trim() }));
}
export async function deletePresentation(id: string): Promise<void> {
  must(await db().from("presentations").delete().eq("id", id));
}
