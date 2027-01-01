import { Topbar, TabBar } from "@/components/Nav";

export const dynamic = "force-dynamic";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell">
      <Topbar />
      {children}
      <TabBar />
    </div>
  );
}
