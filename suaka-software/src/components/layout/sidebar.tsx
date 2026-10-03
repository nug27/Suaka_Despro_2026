"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  LayoutDashboard,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/penyintas", label: "Penyintas", icon: Activity },
  { href: "/perangkat", label: "Perangkat", icon: ShieldCheck },
  { href: "/staff", label: "Staff Posko", icon: Users },
  { href: "/lokasi", label: "Posko", icon: MapPin },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed left-0 top-0 bottom-0 w-64 border-r border-[#D0D5DD] bg-white">
      <div className="flex h-20 items-center border-b border-[#EAECF0] px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EAF7EC] text-[#4CAF4F]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#4CAF4F]">
              SUAKA
            </p>
          </div>
        </div>
      </div>

      <nav className="space-y-2 px-4 py-6">
        {navItems.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href || pathname.startsWith(`${href}/`);

          return (
            <Link
              key={href}
              href={href}
              className={[
                "flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors",
                isActive
                  ? "bg-[#EAF7EC] text-[#4CAF4F]"
                  : "text-[#1D2939] hover:bg-[#F5F7FA]",
              ].join(" ")}
            >
              <Icon className="h-5 w-5" />
              <span className="font-[family-name:var(--font-kumbh)]">{label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

export default Sidebar;
