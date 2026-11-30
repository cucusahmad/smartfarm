"use client";

import { useState } from "react";
import { Droplets, Layers3, Radio, Zap } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/card";

const samples = [
  { time: "06.00", level: 54 }, { time: "06.30", level: 59 }, { time: "07.00", level: 57 },
  { time: "07.30", level: 71 }, { time: "08.00", level: 68 }, { time: "08.30", level: 81 },
];

export function DashboardDemo() {
  const [mode, setMode] = useState("Otomatis");
  const pumpActive = mode === "Otomatis";
  const metrics = [
    { icon: Layers3, label: "Total lahan", value: 2, detail: "Lahan A dan Lahan B" },
    { icon: Radio, label: "Total sensor", value: 4, detail: "3 online · 1 offline" },
    { icon: Zap, label: "Total pompa", value: 3, detail: pumpActive ? "1 aktif · 2 tidak aktif" : "0 aktif · 3 tidak aktif" },
    { icon: Droplets, label: "Water level", value: "81%", detail: "162 cm · Sensor 1" },
  ];

  return <>
    <div className="sf-metrics">{metrics.map(({ icon: Icon, label, value, detail }) => <Card key={label} className="sf-metric">
      <p><Icon size={16} aria-hidden="true" />{label}</p><strong>{value}</strong><small>{detail}</small>
    </Card>)}</div>
    <div className="sf-dash-lower">
    <Card className="sf-chart-panel">
      <h4>Monitoring level air</h4>
      <p>Lahan A · Sensor 1 · Level air (%)</p>
      <div className="sf-chart">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 220 }}>
          <AreaChart data={samples} accessibilityLayer margin={{ top: 12, right: 16, left: 0, bottom: 0 }}>
            <defs><linearGradient id="sf-chart-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#16a34a" stopOpacity={0.28} /><stop offset="100%" stopColor="#16a34a" stopOpacity={0.02} /></linearGradient></defs>
            <CartesianGrid stroke="#e1ebe4" vertical={false} />
            <XAxis dataKey="time" tick={{ fontSize: 12, fill: "#52645a" }} axisLine={false} tickLine={false} minTickGap={22} />
            <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fontSize: 12, fill: "#52645a" }} width={37} axisLine={false} tickLine={false} />
            <Tooltip formatter={(value) => [`${value}%`, "Level air"]} />
            <Area type="monotone" dataKey="level" stroke="#15803d" strokeWidth={3} fill="url(#sf-chart-fill)" isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <details className="sf-chart-data">
        <summary>Lihat data grafik</summary>
        <table><caption className="sr-only">Level air berdasarkan waktu</caption><thead><tr><th scope="col">Waktu (WIB)</th><th scope="col">Level air</th></tr></thead><tbody>
          {samples.map(({ time, level }) => <tr key={time}><td>{time}</td><td>{level}%</td></tr>)}
        </tbody></table>
      </details>
    </Card>
    <Card className="sf-control-panel">
      <h4>Status pengairan</h4>
      <p>Lahan A · Pompa 1</p>
      <fieldset className="sf-modes">
        <legend>Mode pengairan demo</legend>
        {["Otomatis", "Manual"].map((option) => <label key={option} className={mode === option ? "sf-mode-selected" : undefined}>
          <input type="radio" name="sf-demo-mode" value={option} checked={mode === option} onChange={() => setMode(option)} className="sr-only" />{option}
        </label>)}
      </fieldset>
      <dl className="sf-device-list">
        <div><dt>ESP32 · Sensor 1</dt><dd className="sf-online">Online</dd></div>
        <div><dt>Pompa 1</dt><dd className={pumpActive ? "sf-online" : undefined}>{pumpActive ? "Aktif" : "Tidak aktif"}</dd></div>
      </dl>
      <p className="sf-demo-note" aria-live="polite">{pumpActive ? "Dalam simulasi otomatis, pompa ditampilkan aktif." : "Dalam simulasi manual, pompa ditampilkan tidak aktif."}</p>
    </Card>
    </div>
  </>;
}
