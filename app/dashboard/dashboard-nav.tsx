"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Activity, History, LayoutDashboard, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";

const items = [
  { href: "/dashboard", segment: null, label: "Ringkasan", icon: LayoutDashboard },
  { href: "/dashboard/lahan", segment: "lahan", label: "Manajemen lahan", icon: MapPin },
  { href: "/dashboard/monitoring", segment: "monitoring", label: "Monitoring lahan", icon: Activity },
  { href: "/dashboard/sensor-history", segment: "sensor-history", label: "Histori Sensor", icon: History },
  { href: "/dashboard/actuator-history", segment: "actuator-history", label: "Histori Aktuator", icon: History },
];

export function DashboardNav({ collapsed, onNavigate }: { collapsed: boolean; onNavigate: () => void }) {
  const segment = useSelectedLayoutSegment();

  return (
    <nav aria-label="Navigasi dashboard" className="grid gap-2">
      {items.map(({ href, segment: itemSegment, label, icon: Icon }) => (
        <Button asChild key={href} variant="ghost" className={collapsed ? "farm-button-ghost justify-start px-3 lg:justify-center lg:px-0" : "farm-button-ghost justify-start px-3"}>
          <Link href={href} onNavigate={onNavigate} title={collapsed ? label : undefined} aria-label={label} aria-current={segment === itemSegment ? "page" : undefined} className="aria-[current=page]:bg-(--farm-nav-active) aria-[current=page]:text-(--farm-accent)">
            <Icon size={18} className="shrink-0" aria-hidden="true" />
            <span className={collapsed ? "lg:sr-only" : undefined}>{label}</span>
          </Link>
        </Button>
      ))}
    </nav>
  );
}
