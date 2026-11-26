"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/src/components/auth/auth-provider";
import {
  Activity,
  Database,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  MapPin,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/penyintas", label: "Penyintas", icon: Activity },
  { href: "/perangkat", label: "Perangkat", icon: ShieldCheck },
  { href: "/staff", label: "Staff Posko", icon: Users },
  { href: "/lokasi", label: "Posko", icon: MapPin },
  { href: "/transfer", label: "Transfer Data", icon: Database },
];

interface SidebarProps {
  isCollapsed: boolean;
  isMobileOpen: boolean;
  onToggle: () => void;
  onCloseMobile: () => void;
}

export function Sidebar({
  isCollapsed,
  isMobileOpen,
  onToggle,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const { user } = useAuth();

  return (
    <>
      {isMobileOpen && (
        <button
          type="button"
          aria-label="Tutup navigasi"
          className="fixed inset-0 z-30 bg-suaka-text-main/20 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={[
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-suaka-border bg-suaka-surface shadow-soft transition-all duration-300",
          isCollapsed ? "lg:w-20" : "lg:w-64",
          isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        ].join(" ")}
      >
        <div
          className={[
            "flex h-20 shrink-0 items-center border-b border-suaka-border",
            isCollapsed ? "justify-center px-3" : "justify-between px-5",
          ].join(" ")}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-suaka-badge-green text-suaka-primary">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className={isCollapsed ? "lg:hidden" : ""}>
              <p className="font-display text-sm font-bold tracking-[0.2em] text-suaka-primary">
                SUAKA
              </p>
              <p className="mt-0.5 text-[11px] text-suaka-text-muted">
                Monitoring system
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup navigasi"
            className="rounded-lg p-2 text-suaka-text-muted transition-colors hover:bg-suaka-badge-gray hover:text-suaka-text-main lg:hidden"
            onClick={onCloseMobile}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex-1 space-y-2 overflow-y-auto px-3 py-6">
          {navItems.filter((item) => item.href !== "/transfer" || user?.role === "admin").map(({ href, label, icon: Icon }) => {
            const isActive = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                title={isCollapsed ? label : undefined}
                aria-label={isCollapsed ? label : undefined}
                onClick={onCloseMobile}
                className={[
                  "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors",
                  isCollapsed ? "lg:justify-center" : "",
                  isActive
                    ? "bg-suaka-badge-green text-suaka-primary"
                    : "text-suaka-text-main hover:bg-suaka-badge-gray",
                ].join(" ")}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className={isCollapsed ? "lg:hidden" : ""}>{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="hidden border-t border-suaka-border p-3 lg:block">
          <button
            type="button"
            onClick={onToggle}
            aria-label={isCollapsed ? "Buka sidebar" : "Tutup sidebar"}
            title={isCollapsed ? "Buka sidebar" : "Tutup sidebar"}
            className={[
              "flex w-full items-center rounded-xl p-3 text-suaka-text-muted transition-colors hover:bg-suaka-badge-gray hover:text-suaka-text-main",
              isCollapsed ? "justify-center" : "justify-end",
            ].join(" ")}
          >
            {isCollapsed ? (
              <ChevronRight className="h-5 w-5" />
            ) : (
              <ChevronLeft className="h-5 w-5" />
            )}
          </button>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
