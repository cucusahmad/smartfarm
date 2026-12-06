"use client";

import { startTransition, useActionState } from "react";
import { Button } from "@/components/ui/button";
import { useNetworkOnline } from "@/components/use-network-online";
import { Input } from "@/components/ui/input";
import { saveFieldPump } from "./actions";
import { pumpMeasurements, pumpPowerSources, pumpPowerUnits } from "./pump-fields";

const selectClass = "farm-input h-12 w-full rounded-xl border px-3";
const labelClass = "grid gap-2 text-sm font-semibold";

type PumpValues = {
  id: number;
  name: string;
  pumpType: string;
  powerSource: string;
  powerUnit: string;
  automatic: boolean;
  active: boolean;
} & Record<(typeof pumpMeasurements)[number]["key"], string>;

export function PumpForm({ fieldId, pump }: { fieldId: number; pump?: PumpValues }) {
  const online = useNetworkOnline();
  const [error, action, pending] = useActionState(saveFieldPump.bind(null, fieldId, pump?.id ?? null), "");

  return (
    <form action={action} className="mt-4" onSubmit={(event) => {
      event.preventDefault();
      if (!navigator.onLine || pending) return;
      const values = new FormData(event.currentTarget);
      startTransition(() => action(values));
    }}>
      <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Nama pompa
          <Input className="farm-input" name="name" defaultValue={pump?.name} placeholder="Contoh: pompa01" maxLength={100} required />
          <span className="farm-text-muted text-xs font-normal">Gunakan nama yang sama dengan pengenal perangkat pompa.</span>
        </label>
        <label className={labelClass}>
          Jenis pompa
          <Input className="farm-input" name="pumpType" defaultValue={pump?.pumpType} placeholder="Contoh: sentrifugal atau celup" maxLength={100} required />
        </label>
        {[
          { name: "powerSource", label: "Sumber tenaga", choices: pumpPowerSources, value: pump?.powerSource },
          { name: "powerUnit", label: "Satuan daya", choices: pumpPowerUnits, value: pump?.powerUnit },
        ].map(({ name, label, choices, value }) => (
          <label className={labelClass} key={name}>
            {label}
            <select className={selectClass} name={name} defaultValue={value ?? ""} required>
              <option value="" disabled>Pilih {label.toLowerCase()}</option>
              {choices.map((choice) => <option key={choice}>{choice}</option>)}
            </select>
          </label>
        ))}
        {pumpMeasurements.map(({ key, label, unit }) => (
          <label className={labelClass} key={key}>
            {unit ? `${label} (${unit})` : label}
            <Input className="farm-input" name={key} defaultValue={pump?.[key]} inputMode="decimal" maxLength={15} pattern="[0-9]{1,10}([.,][0-9]{1,4})?" required />
          </label>
        ))}
        <label className={labelClass}>
          Mode
          <select className={selectClass} name="mode" defaultValue={pump?.automatic ? "automatic" : "manual"}>
            <option value="manual">Manual</option>
            <option value="automatic">Otomatis</option>
          </select>
        </label>
        <label className={labelClass}>
          Status
          <select className={selectClass} name="status" defaultValue={pump?.active ? "on" : "off"}>
            <option value="off">OFF</option>
            <option value="on">ON</option>
          </select>
        </label>
        <Button className="farm-button-primary w-fit self-end" type="submit" disabled={!online || pending}>
          {pending ? "Menyimpan…" : "Simpan pompa"}
        </Button>
      </fieldset>
      {!online && <p role="status" className="farm-text-muted mt-3 text-sm">Koneksi internet tidak tersedia.</p>}
      {error && <p role="alert" className="farm-text-error mt-3 text-sm">{error.includes("Firebase") ? "Pengaturan pompa belum dapat disimpan. Periksa nama perangkat dan coba kembali." : error}</p>}
    </form>
  );
}
