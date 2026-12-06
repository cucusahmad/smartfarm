"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { HistoryPoint } from "@/components/sensor-history-chart";

const SensorHistoryChart = dynamic(
  () => import("@/components/sensor-history-chart").then((module) => module.SensorHistoryChart),
  { ssr: false, loading: () => <p role="status">Memuat grafik…</p> },
);

export function FarmerHistory({ sensorId }: { sensorId: number }) {
  const [hours, setHours] = useState("24");
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ request: string; points?: HistoryPoint[] }>();
  const request = `${sensorId}/${hours}/${retry}`;

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ sensor: String(sensorId), key: "tinggi_air_cm", hours });
    void fetch(`/api/sensor-history?${query}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Permintaan riwayat gagal");
        const { points } = await response.json() as { points: HistoryPoint[] };
        if (!controller.signal.aborted) setResult({ request, points });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ request });
      });
    return () => controller.abort();
  }, [sensorId, hours, request]);

  return (
    <div className="mt-3 space-y-3">
      <label className="grid gap-1 font-semibold">
        Rentang riwayat
        <select className="min-h-12 w-full rounded-xl border border-green-300 bg-white px-3"
          value={hours} onChange={(event) => setHours(event.target.value)}>
          <option value="1">1 jam terakhir</option>
          <option value="24">24 jam terakhir</option>
          <option value="168">7 hari terakhir</option>
        </select>
      </label>
      {result?.request !== request ? <p role="status">Memuat riwayat air…</p> : result.points ? (
        result.points.length > 0 ? <SensorHistoryChart points={result.points} parameter="tinggi air (cm)" />
          : <p>Belum ada catatan ketinggian air pada rentang ini.</p>
      ) : (
        <div>
          <p role="alert">Riwayat air gagal dimuat.</p>
          <button type="button" className="min-h-12 font-bold text-green-800 underline"
            onClick={() => setRetry((attempt) => attempt + 1)}>Coba lagi</button>
        </div>
      )}
    </div>
  );
}
