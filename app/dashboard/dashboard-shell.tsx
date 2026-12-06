"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Sun, X } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import type { UserRole } from "@/app/generated/prisma/enums";
import { DashboardNav } from "./dashboard-nav";

function toggleTheme() {
  const root = document.documentElement;
  const isDark = root.dataset.theme
    ? root.dataset.theme === "dark"
    : window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = isDark ? "light" : "dark";
  root.dataset.theme = theme;
  try {
    localStorage.setItem("smartfarm-theme", theme);
  } catch {
    // The theme still applies when storage is unavailable.
  }
}

export function DashboardShell({ username, role, children }: { username: string; role: UserRole; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const sidebarLabel = collapsed ? "Perluas sidebar" : "Ciutkan sidebar";
  const mobileLabel = mobileOpen ? "Tutup navigasi" : "Buka navigasi";

  return (
    <div className="farm-shell agri-admin min-h-dvh">
      <header className="farm-dashboard-header agri-header farm-divider sticky top-0 z-30 flex items-center justify-between gap-2 border-b px-3 sm:px-6">
        <div className="flex items-center gap-2 sm:gap-4">
          <Button type="button" variant="ghost" className="farm-button-ghost size-10 px-0 lg:hidden" aria-controls="dashboard-sidebar" aria-expanded={mobileOpen} aria-label={mobileLabel} onClick={() => setMobileOpen(!mobileOpen)}>
            {mobileOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </Button>
          <Button type="button" variant="ghost" className="farm-button-ghost hidden size-10 px-0 lg:inline-flex" aria-controls="dashboard-sidebar" aria-expanded={!collapsed} aria-label={sidebarLabel} title={sidebarLabel} onClick={() => setCollapsed(!collapsed)}>
            {collapsed ? <PanelLeftOpen size={20} aria-hidden="true" /> : <PanelLeftClose size={20} aria-hidden="true" />}
          </Button>
          <Brand />
        </div>
        <div className="flex items-center gap-1 sm:gap-3">
          <Button type="button" variant="ghost" className="farm-button-ghost size-10 px-0" aria-label="Ganti tema terang atau gelap" title="Ganti tema terang atau gelap" onClick={toggleTheme}>
            <Moon size={19} className="farm-theme-moon" aria-hidden="true" />
            <Sun size={19} className="farm-theme-sun" aria-hidden="true" />
          </Button>
          <Button type="button" variant="ghost" className="farm-button-ghost h-10 gap-2 px-1.5 sm:px-2" aria-label={`Akun ${username}`} popoverTarget="dashboard-account">
            <span className="farm-icon grid size-8 shrink-0 place-items-center rounded-full" aria-hidden="true">{username.slice(0, 1).toUpperCase()}</span>
            <span className="hidden max-w-36 truncate sm:inline">{username}</span>
            <ChevronDown size={14} aria-hidden="true" />
          </Button>
        </div>
        <div popover="auto" id="dashboard-account" className="farm-panel fixed inset-auto top-[4.5rem] right-3 m-0 w-60 p-2 sm:right-6">
          <p className="farm-divider mb-1 border-b px-3 py-2 text-sm font-semibold wrap-anywhere">{username}</p>
          <form action="/api/auth/logout" method="post">
            <Button type="submit" variant="ghost" className="farm-button-ghost w-full justify-start px-3">
              <LogOut size={17} aria-hidden="true" /> Keluar
            </Button>
          </form>
        </div>
      </header>
      <div className={collapsed ? "lg:grid lg:grid-cols-[72px_minmax(0,1fr)]" : "lg:grid lg:grid-cols-[230px_minmax(0,1fr)]"}>
        <aside id="dashboard-sidebar" className={`farm-sidebar agri-sidebar farm-divider border-b p-3 lg:sticky lg:top-16 lg:block lg:h-[calc(100dvh-4rem)] lg:self-start lg:overflow-y-auto lg:border-r lg:border-b-0 lg:py-5 ${mobileOpen ? "block" : "hidden"}`}>
          <p className={collapsed ? "sr-only" : "agri-role"}>{role === "SUPERADMIN" ? "Superadmin" : "Kelompok tani"}</p>
          <DashboardNav role={role} collapsed={collapsed} onNavigate={() => setMobileOpen(false)} />
        </aside>
        <main className="mx-auto w-full min-w-0 max-w-[1680px] px-3 py-5 sm:px-6 lg:px-8 lg:py-7">
          {children}
        </main>
      </div>
    </div>
  );
}
