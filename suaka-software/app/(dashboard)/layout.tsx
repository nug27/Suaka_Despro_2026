"use client";

import { useState, type ReactNode } from "react";
import { Sidebar } from "@/src/components/layout/sidebar";
import { TopBar } from "@/src/components/layout/topbar";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const closeMobileSidebar = () => setIsMobileSidebarOpen(false);

  return (
    <div className="min-h-screen bg-suaka-background">
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        isMobileOpen={isMobileSidebarOpen}
        onToggle={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
        onCloseMobile={closeMobileSidebar}
      />
      <div
        className={[
          "min-h-screen transition-[margin] duration-300",
          isSidebarCollapsed ? "lg:ml-20" : "lg:ml-64",
        ].join(" ")}
      >
        <TopBar
          isSidebarCollapsed={isSidebarCollapsed}
          onToggleSidebar={() =>
            setIsSidebarCollapsed((collapsed) => !collapsed)
          }
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
        />
        <main className="min-h-screen overflow-y-auto px-4 py-6 pt-24 sm:px-6 sm:py-8 sm:pt-28">
          {children}
        </main>
      </div>
    </div>
  );
}
