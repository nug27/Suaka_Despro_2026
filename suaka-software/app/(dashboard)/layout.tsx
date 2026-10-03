import type { ReactNode } from "react";
import { Sidebar } from "@/src/components/layout/sidebar";
import { TopBar } from "@/src/components/layout/topbar";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <Sidebar />

      <div className="ml-64 min-h-screen">
        <TopBar />

        <main className="min-h-screen overflow-y-auto bg-[#F5F7FA] px-6 py-8 pt-24">
          {children}
        </main>
      </div>
    </div>
  );
}
