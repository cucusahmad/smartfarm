"use client";

import { SunMoon } from "lucide-react";

export function ThemeSelect() {
  return (
    <label className="farm-theme inline-flex w-fit items-center gap-2 rounded-xl border px-3 text-sm font-semibold">
      <SunMoon size={16} aria-hidden="true" />
      <select
        aria-label="Tema tampilan"
        className="h-10 bg-transparent"
        defaultValue="system"
        ref={(select) => {
          if (select) select.value = document.documentElement.dataset.theme ?? "system";
        }}
        onChange={(event) => {
          const theme = event.currentTarget.value;
          document.documentElement.dataset.theme = theme;
          try {
            localStorage.setItem("smartfarm-theme", theme);
          } catch {
            // The selected theme still applies to this page when storage is unavailable.
          }
        }}
      >
        <option value="system">Sistem</option>
        <option value="light">Terang</option>
        <option value="dark">Gelap</option>
      </select>
    </label>
  );
}
