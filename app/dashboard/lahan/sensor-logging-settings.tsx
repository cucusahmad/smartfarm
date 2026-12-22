"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { intervalOptions, maxInterval, maxRetention, retentionOptions } from "@/lib/sensor-logging-policy";

export type LoggingValues = {
  active: boolean;
  loggingEnabled: boolean;
  loggingIntervalSeconds: number;
  retentionDays: number | null;
  firebasePath: string;
  lastLoggedAt: Date | null;
};

const selectClass = "farm-input h-12 w-full rounded-xl border px-3";
const formatter = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

export function SensorLoggingSettings({ sensor, path }: { sensor?: LoggingValues; path?: string }) {
  const seconds = sensor?.loggingIntervalSeconds ?? 300;
  const [interval, setIntervalOption] = useState(Object.hasOwn(intervalOptions, seconds) ? String(seconds) : "custom");
  const [custom, setCustom] = useState(String(seconds));
  const days = sensor ? sensor.retentionDays : 365;
  const [retention, setRetention] = useState(days === null ? "unlimited" : retentionOptions.includes(days) ? String(days) : "custom");
  const [enabled, setEnabled] = useState(sensor?.loggingEnabled ?? true);
  const [active, setActive] = useState(sensor?.active ?? true);
  const selectedSeconds = Number(interval === "custom" ? custom : interval);
  const daily = enabled && active && selectedSeconds >= 5 && selectedSeconds <= maxInterval ? 86_400 / selectedSeconds : 0;
  return (
    <fieldset className="farm-divider grid gap-3 rounded-xl border p-4 text-sm">
      <legend className="px-1 font-bold">Penyimpanan riwayat sensor</legend>
      <label className="flex items-center gap-2"><input type="checkbox" name="sensorActive" checked={active} onChange={(event) => setActive(event.target.checked)} /> Sensor aktif</label>
      <label className="flex items-center gap-2"><input type="checkbox" name="loggingEnabled" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} /> Simpan riwayat sensor</label>
      <label className="grid gap-2">Lokasi pembacaan sensor
        <Input className="farm-input" name="firebasePath" maxLength={1024} key={path === undefined ? "custom" : "auto"} readOnly={path !== undefined} value={path} defaultValue={path === undefined ? sensor?.firebasePath : undefined} placeholder="/monitoring_air/air01" />
        <span className="farm-text-muted text-xs">Riwayat mulai dicatat setelah lokasi diisi dan operator memberikan akses.</span>
      </label>
      <label className="grid gap-2">Interval penyimpanan
        <select name="interval" className={selectClass} value={interval} onChange={(event) => setIntervalOption(event.target.value)}>
          {Object.entries(intervalOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          <option value="custom">Interval kustom</option>
        </select>
      </label>
      {interval === "custom" && <label className="grid gap-2">Interval dalam detik
        <Input className="farm-input" type="number" name="customInterval" min={5} max={maxInterval} required value={custom} onChange={(event) => setCustom(event.target.value)} />
      </label>}
      <label className="grid gap-2">Retensi
        <select name="retention" className={selectClass} value={retention} onChange={(event) => setRetention(event.target.value)}>
          {retentionOptions.map((value) => <option key={value} value={value}>{value} hari</option>)}
          <option value="unlimited">Tanpa batas</option>
          <option value="custom">Retensi kustom</option>
        </select>
      </label>
      {retention === "custom" && <label className="grid gap-2">Retensi dalam hari
        <Input className="farm-input" type="number" name="customRetention" min={1} max={maxRetention} required defaultValue={days ?? 365} />
      </label>}
      <p className="farm-text-muted">Estimasi {formatter.format(daily)} pengukuran per hari dan {formatter.format(daily * 365)} per tahun.</p>
      <p>Terakhir disimpan {sensor?.lastLoggedAt ? sensor.lastLoggedAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }) + " WIB" : "—"}</p>
    </fieldset>
  );
}
