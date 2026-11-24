"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Menu } from "lucide-react";
import { Button } from "@/src/components/ui/button";

interface TopBarProps {
  isSidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMobileSidebar: () => void;
}

export function TopBar({
  isSidebarCollapsed,
  onToggleSidebar,
  onOpenMobileSidebar,
}: TopBarProps) {
  const router = useRouter();
  const [name, setName] = useState("Pengguna");
  useEffect(() => {
    try {
      const user = JSON.parse(sessionStorage.getItem("suaka_user") || "null");
      const label = typeof user?.full_name === "string" && user.full_name.trim()
        ? user.full_name.trim()
        : typeof user?.email === "string" ? user.email.trim() : "";
      setName(label || "Pengguna");
    } catch {
      setName("Pengguna");
    }
  }, []);
  function logout() {
    sessionStorage.removeItem("suaka_user");
    router.replace("/");
  }
  return (
    <header
      className={[
        "fixed right-0 top-0 z-20 flex h-20 items-center justify-between border-b border-suaka-border bg-suaka-surface/95 px-4 backdrop-blur transition-[left] duration-300 sm:px-6",
        isSidebarCollapsed ? "left-0 lg:left-20" : "left-0 lg:left-64",
      ].join(" ")}
    >
      <button
        type="button"
        aria-label="Buka navigasi"
        className="rounded-xl p-2 text-suaka-text-main transition-colors hover:bg-suaka-badge-gray lg:hidden"
        onClick={onOpenMobileSidebar}
      >
        <Menu className="h-5 w-5" />
      </button>
      <button
        type="button"
        aria-label={isSidebarCollapsed ? "Buka sidebar" : "Tutup sidebar"}
        title={isSidebarCollapsed ? "Buka sidebar" : "Tutup sidebar"}
        className="hidden rounded-xl p-2 text-suaka-text-muted transition-colors hover:bg-suaka-badge-gray hover:text-suaka-text-main lg:block"
        onClick={onToggleSidebar}
      >
        <Menu className="h-5 w-5" />
      </button>
      <div className="ml-auto flex items-center gap-3 sm:gap-4">
        <span className="max-w-48 truncate text-sm text-suaka-text-muted" title={name}>
          {name}
        </span>
        <Button variant="danger" className="rounded-xl px-3 sm:px-4" onClick={logout}>
          Logout
        </Button>
      </div>
    </header>
  );
}

export default TopBar;
