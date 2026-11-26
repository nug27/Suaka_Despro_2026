"use client";

import { useState, type ReactNode } from "react";
import { Sidebar } from "@/src/components/layout/sidebar";
import { TopBar } from "@/src/components/layout/topbar";
import { AuthProvider, useAuth } from "@/src/components/auth/auth-provider";
import { usePathname } from "next/navigation";
import Link from "next/link";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <AuthProvider><DashboardShell>{children}</DashboardShell></AuthProvider>;
}

function DashboardShell({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const closeMobileSidebar = () => setIsMobileSidebarOpen(false);

  if (loading || !user) return <p role="status" className="p-6">Memeriksa sesi login...</p>;
  const adminPage = pathname === "/transfer" || pathname.startsWith("/transfer/") || /^\/(staff|lokasi)\/(new|[^/]+\/edit)(\/|$)/.test(pathname);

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
          {adminPage && user.role !== "admin" ? <div role="alert"><h1 className="text-2xl font-bold">Akses ditolak</h1><p className="mt-2">Halaman ini hanya dapat diakses oleh admin.</p><Link href="/dashboard" className="mt-4 inline-block text-suaka-primary">Kembali ke Dashboard</Link></div> : children}
        </main>
      </div>
    </div>
  );
}
