"use client";

import { sensorMeasurementLabel } from "@/components/sensor-measurement-label";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const tick = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

export type HistoryPoint = { time: number; value: number };

export function SensorHistoryChart({ points, parameter }: { points: HistoryPoint[]; parameter: string }) {
  const label = sensorMeasurementLabel(parameter);
  if (!points.length) return <p className="py-4 text-sm">Belum ada pengukuran {label} pada rentang ini.</p>;
  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 text-sm">Rata-rata {label} per kelompok waktu (WIB)</figcaption>
      <div className="h-64 min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ right: 16, top: 8 }}>
            <XAxis dataKey="time" type="number" domain={["dataMin", "dataMax"]} tickFormatter={(time) => tick.format(time)} tick={{ fontSize: 11 }} />
            <YAxis width={55} tick={{ fontSize: 11 }} domain={["auto", "auto"]} />
            <Tooltip labelFormatter={(time) => tick.format(Number(time))} />
            <Line dataKey="value" name={label} stroke="#059669" strokeWidth={2} dot={points.length === 1} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
