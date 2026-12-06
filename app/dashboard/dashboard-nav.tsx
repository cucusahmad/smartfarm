"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Activity, Download, History, LayoutDashboard, MapPin, Sprout, Users, ShieldCheck } from "lucide-react";
import type { UserRole } from "@/app/generated/prisma/enums";
import { Button } from "@/components/ui/button";

const items = [
  { href: "/dashboard", segment: null, label: "Ringkasan", icon: LayoutDashboard },
  { href: "/dashboard/akun", segment: "akun", label: "Manajemen akun", icon: ShieldCheck },
  { href: "/dashboard/poktan", segment: "poktan", label: "Manajemen Poktan", icon: Sprout },
  { href: "/dashboard/petani", segment: "petani", label: "Manajemen Petani", icon: Users },
  { href: "/dashboard/lahan", segment: "lahan", label: "Manajemen lahan", icon: MapPin },
  { href: "/dashboard/monitoring", segment: "monitoring", label: "Live Monitor", icon: Activity },
  { href: "/dashboard/sensor-history", segment: "sensor-history", label: "Histori Sensor", icon: History },
  { href: "/dashboard/actuator-history", segment: "actuator-history", label: "History Pompa", icon: History },
  { href: "https://drive.google.com/file/d/1nVPxjN0tHlYH5SYO0osOrDLSxhY-TVDY/view?usp=sharing", segment: undefined, label: "Firmware Installer", icon: Download },
];

export function DashboardNav({ role, collapsed, onNavigate }: { role: UserRole; collapsed: boolean; onNavigate: () => void }) {
  const segment = useSelectedLayoutSegment();
  const visibleItems = items.filter((item) => {
    if (role === "PETANI") return item.segment === null || item.segment === "monitoring" || item.segment === "petani";
    return role === "SUPERADMIN" || (item.segment !== "akun" && item.segment !== "poktan");
  });

  return (
    <nav aria-label="Navigasi dashboard" className="agri-nav grid gap-1">
      {visibleItems.map(({ href, segment: itemSegment, label: defaultLabel, icon: Icon }) => {
        const label = role === "PETANI" && itemSegment === null ? "Lahan saya"
          : role === "PETANI" && itemSegment === "petani" ? "Profil saya" : defaultLabel;
        return (
          <Button asChild key={href} variant="ghost" className={collapsed ? "farm-button-ghost justify-start px-3 lg:justify-center lg:px-0" : "farm-button-ghost justify-start px-3"}>
            <Link href={href} onNavigate={onNavigate} title={collapsed ? label : undefined} aria-label={label} aria-current={segment === itemSegment ? "page" : undefined} className="aria-[current=page]:bg-(--farm-nav-active) aria-[current=page]:text-(--farm-accent)">
              <Icon size={18} className="shrink-0" aria-hidden="true" />
              <span className={collapsed ? "lg:sr-only" : undefined}>{label}</span>
            </Link>
          </Button>
        );
      })}
    </nav>
  );
}
