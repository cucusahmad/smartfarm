"use client";

import { sensorMeasurementLabel } from "@/components/sensor-measurement-label";
import { useEffect, useState, type ReactNode } from "react";
import { SensorHistoryChart, type HistoryPoint } from "@/components/sensor-history-chart";
import { measurementKeys } from "@/lib/sensor-logging-policy";
import type { Pump } from "./monitor-data";

const periods = [["1", "1 jam terakhir"], ["6", "6 jam terakhir"], ["24", "24 jam terakhir"], ["168", "7 hari terakhir"], ["720", "30 hari terakhir"]];
const inputClass = "min-h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm";

export function MonitorHistoryChart({ sensor, children }: { sensor: Pump["sensors"][number]; children?: ReactNode }) {
  const keys = measurementKeys[sensor.type];
  const [period, setPeriod] = useState(children ? "realtime" : "");
  const [key, setKey] = useState(sensor.type === "WATER_LEVEL" ? "tinggi_air_cm" : keys[0]);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [result, setResult] = useState<{ url: string; points?: HistoryPoint[] }>();
  const params = new URLSearchParams({ sensor: String(sensor.id), key });
  if (period === "custom") {
    if (start && end) {
      params.set("start", start);
      params.set("end", end);
    }
  } else {
    params.set("hours", period);
  }
  const url = period && period !== "realtime" && (period !== "custom" || (start && end && start <= end))
    ? `/api/sensor-history?${params}` : "";

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    void fetch(url, { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("History request failed");
      const data = await response.json() as { points: HistoryPoint[] };
      if (!controller.signal.aborted) setResult({ url, points: data.points });
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ url });
    });
    return () => controller.abort();
  }, [url]);

  return (
    <section className="space-y-2" aria-label={`Grafik ${sensor.name}`}>
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-xs">Rentang grafik
          <select className={inputClass} value={period} onChange={(event) => setPeriod(event.target.value)}>
            {children && <option value="realtime">Realtime</option>}
            {!children && <option value="">Pilih rentang</option>}
            {periods.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            <option value="custom">Rentang kustom</option>
          </select>
        </label>
        {period && period !== "realtime" && <label className="grid gap-1 text-xs">Parameter
          <select className={inputClass} value={key} onChange={(event) => setKey(event.target.value)}>
            {keys.map((value) => <option key={value} value={value}>{sensorMeasurementLabel(value)}</option>)}
          </select>
        </label>}
        {period === "custom" && <>
          <label className="grid gap-1 text-xs">Mulai (WIB)<input type="datetime-local" className={inputClass} value={start} onChange={(event) => setStart(event.target.value)} /></label>
          <label className="grid gap-1 text-xs">Sampai (WIB)<input type="datetime-local" className={inputClass} value={end} onChange={(event) => setEnd(event.target.value)} /></label>
        </>}
      </div>
      {!period ? null : period === "realtime" ? children : !url ?
        <p role="status" className="text-sm">Pilih tanggal dan waktu awal serta akhir.</p> :
        result?.url !== url ? <p role="status" className="text-sm">Memuat histori…</p> :
        result.points ? <SensorHistoryChart points={result.points} parameter={key} /> :
        <p role="alert" className="text-sm text-red-700">Histori gagal dimuat.</p>}
    </section>
  );
}
