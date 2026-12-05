import { memo, useId, type ReactNode } from "react";
import {
  Activity, AlertTriangle, Clock, Droplet, Gauge, MapPin, Maximize, Minimize,
  Power, Radio, Waves, X,
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { NodeTelemetry, PumpReading, WaterReading } from "@/lib/monitoring";
import { sensorTypes } from "../lahan/sensor-types";
import { formatUpdatedAt, timestamp, type Connection, type Pump, type Reading } from "./monitor-data";
import styles from "./water-tank.module.css";
import { MonitorHistoryChart } from "./monitor-history-chart";

const cardClass = "rounded-xl border-slate-200 shadow-sm shadow-slate-900/5";
const tones = {
  emerald: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  blue: "bg-blue-50 text-blue-800 ring-blue-200",
  amber: "bg-amber-50 text-amber-900 ring-amber-200",
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
  red: "bg-red-50 text-red-800 ring-red-200",
};
const statusTones: Record<string, keyof typeof tones> = {
  PENUH: "emerald", NORMAL: "blue", RENDAH: "amber", ERROR: "red", ON: "emerald", ONLINE: "emerald", REALTIME: "emerald",
};
const timeFormat = new Intl.DateTimeFormat("id-ID", { timeStyle: "medium", timeZone: "Asia/Jakarta" });

export function DeviceStatusBadge({ status, pulse = false }: { status: string; pulse?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${tones[statusTones[status] ?? "slate"]}`}>
      {pulse && <span aria-hidden="true" className="size-2 rounded-full bg-[#059669] motion-safe:animate-pulse" />}
      {status.replaceAll("_", " ")}
    </span>
  );
}

export const LiveMonitorHeader = memo(function LiveMonitorHeader({
  fieldName, connection, updatedAt, fullscreen, onFullscreen, onClose,
}: {
  fieldName: string; connection: Connection; updatedAt?: number; fullscreen: boolean;
  onFullscreen: () => void; onClose: () => void;
}) {
  return (
    <header className="sticky top-0 z-10 shrink-0 border-b border-slate-200 bg-white">
      <div className="mx-auto grid max-w-[100rem] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 px-4 py-4 sm:px-8 lg:grid-cols-[minmax(0,1fr)_auto_auto] lg:gap-x-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-[#059669]">
            <Activity size={23} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Live Monitor</h2>
            <p className="flex items-start gap-1 text-sm text-slate-600">
              <MapPin size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span className="wrap-anywhere">{fieldName}</span>
            </p>
          </div>
        </div>
        <div className="col-span-2 row-start-2 flex flex-wrap items-center gap-x-4 gap-y-2 lg:col-span-1 lg:col-start-2 lg:row-start-1">
          <span role="status">
            <DeviceStatusBadge status={connection === "ready" ? "REALTIME" : connection === "loading" ? "MENGHUBUNGKAN" : "TERPUTUS"} pulse={connection === "ready"} />
          </span>
          <span className="flex items-center gap-1.5 text-sm text-slate-600">
            <Clock size={15} aria-hidden="true" /> Pembaruan terakhir <span className="font-medium tabular-nums text-slate-800">{formatUpdatedAt(updatedAt)}</span>
          </span>
        </div>
        <div className="col-start-2 row-start-1 flex gap-1.5 lg:col-start-3">
          <Button type="button" variant="outline" className="size-11 px-0" aria-label={fullscreen ? "Keluar dari layar penuh" : "Layar penuh"} aria-pressed={fullscreen} onClick={onFullscreen}>
            {fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
          </Button>
          <Button type="button" variant="outline" className="size-11 px-0 sm:w-auto sm:px-3" aria-label="Tutup Live Monitor" onClick={onClose}>
            <X size={18} /> <span className="hidden sm:inline">Tutup</span>
          </Button>
        </div>
      </div>
    </header>
  );
});

export const MonitorSummary = memo(function MonitorSummary({
  total, online, needsWater, pumpsOn, pumpsReporting, pumpTotal, connection,
}: {
  total: number; online: number; needsWater: number; pumpsOn: number; pumpsReporting: number; pumpTotal: number; connection: Connection;
}) {
  const available = connection === "ready";
  const items = [
    { label: "Total Sensor", value: total, detail: "Sensor terpasang", icon: Gauge, color: "bg-slate-100 text-slate-700" },
    { label: "Sensor Online", value: available ? online : "—", detail: "Telemetri terkini", icon: Radio, color: "bg-emerald-50 text-[#059669]" },
    { label: "Membutuhkan Air", value: available ? needsWater : "—", detail: "Sensor meminta pompa ON", icon: Droplet, color: "bg-amber-50 text-amber-700" },
    { label: "Perintah Pompa", value: available && pumpsReporting ? `${pumpsOn} ON` : "—", detail: `${pumpTotal} pompa terpasang`, icon: Power, color: "bg-emerald-50 text-[#059669]" },
  ];

  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      {items.map(({ label, value, detail, icon: Icon, color }) => (
        <Card key={label} className={`${cardClass} p-3 sm:p-4`}>
          <div className={`mb-3 grid size-9 place-items-center rounded-lg ${color}`}><Icon size={19} aria-hidden="true" /></div>
          <dt className="text-sm font-medium text-slate-600">{label}</dt>
          <dd className="mt-0.5 text-3xl font-bold tracking-tight tabular-nums">{value}</dd>
          <dd className="mt-1 text-sm text-slate-600">{detail}</dd>
        </Card>
      ))}
    </dl>
  );
});

function measurement(value?: number, unit = "") {
  return value === undefined || value < 0 ? "—" : `${value}${unit}`;
}

function Metrics({ values }: { values: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 content-start gap-x-3 gap-y-3 text-sm">
      {values.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-slate-600">{label}</dt>
          <dd className="mt-0.5 font-semibold tabular-nums wrap-anywhere">{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

function nodeMetrics(node?: NodeTelemetry): [string, ReactNode][] {
  const battery = [
    node?.batteryPercent === undefined ? undefined : `${node.batteryPercent}%`,
    node?.batteryVoltage === undefined ? undefined : `${node.batteryVoltage} V`,
  ].filter(Boolean).join(" · ");

  return [
    ["Baterai panel surya", battery || undefined],
    ["Kekuatan sinyal", node?.rssi === undefined ? undefined : `${node.rssi} dBm`],
  ];
}

export const PumpMonitorCard = memo(function PumpMonitorCard({
  pump, reading, workerOnline, node, nodeOnline, children,
}: {
  pump: Pump; reading?: PumpReading; workerOnline: boolean; node?: NodeTelemetry; nodeOnline: boolean; children: ReactNode;
}) {
  const telemetry = workerOnline ? reading : undefined;
  const running = telemetry?.status_pompa === "ON";
  const missing = reading?.kondisi === "SENSOR_HILANG";

  return (
    <Card className={`${cardClass} p-4 sm:p-5`}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.25fr)] lg:gap-5">
        <div className="flex items-start gap-3">
          <span className={`grid size-14 shrink-0 place-items-center rounded-xl ${running ? "bg-emerald-50 text-[#059669]" : "bg-slate-100 text-slate-600"}`}>
            <Power size={27} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h4 className="text-lg font-semibold wrap-anywhere">{pump.name}</h4>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <DeviceStatusBadge status={nodeOnline ? "ONLINE" : node?.updatedAt || node?.online === false ? "OFFLINE" : "KONEKSI_TIDAK_DIKETAHUI"} />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-slate-600">
              <span>Perintah worker</span>
              {telemetry ? <DeviceStatusBadge status={telemetry.status_pompa} pulse={running} /> : <span>—</span>}
              {telemetry?.mode && <DeviceStatusBadge status={telemetry.mode} />}
            </div>
            <p className="mt-2 text-sm text-slate-600">Kondisi perangkat <span className="font-semibold text-slate-800">{missing ? "Sensor hilang" : telemetry?.kondisi?.replaceAll("_", " ") ?? "—"}</span></p>
          </div>
        </div>
        <div className="border-t border-slate-200 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
          <Metrics values={[
            ["Jumlah sensor", telemetry?.jumlah_sensor ?? pump.sensors.length],
            ["Sensor ON", measurement(telemetry?.sensor_on)],
            ["Sensor OFF", measurement(telemetry?.sensor_off)],
            ["Level minimum", measurement(telemetry?.level_minimum, "%")],
            ["Level maksimum", measurement(telemetry?.level_maksimum, "%")],
          ]} />
        </div>
        <div className="border-t border-slate-200 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
          <Metrics values={[
            ["Batas pengisian ON", measurement(telemetry?.batas_on, "%")],
            ["Batas pengisian OFF", measurement(telemetry?.batas_off, "%")],
            ["Pembaruan terakhir", formatUpdatedAt(reading?.updated_at)],
            ["Uptime", measurement(telemetry?.uptime_ms === undefined ? undefined : Math.floor(telemetry.uptime_ms / 1000), " dtk")],
            ["Status relay", nodeOnline ? node?.pumpStatus : undefined],
            ...nodeMetrics(nodeOnline ? node : undefined),
          ]} />
        </div>
      </div>
      {missing && (
        <p className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm font-medium text-amber-900">
          <AlertTriangle size={18} className="shrink-0" aria-hidden="true" />
          {workerOnline ? "Pompa melaporkan sensor hilang. Sebagian pembacaan mungkin tidak tersedia." : "Kondisi terakhir yang tercatat adalah sensor hilang."}
        </p>
      )}
      {children}
      {!!telemetry && Object.keys(telemetry.status_sensor).length > 0 && (
        <details className="mt-4 border-t border-slate-200 pt-3 text-sm">
          <summary className="cursor-pointer font-medium text-slate-700">Status sensor menurut pompa</summary>
          <div className="mt-3"><Metrics values={Object.entries(telemetry.status_sensor)} /></div>
        </details>
      )}
    </Card>
  );
});

const tankScale = [0, 20, 40, 60, 80, 100];
const tankY = (percent: number) => 106 - percent;

function WaterTank({ level, min, max }: { level?: number; min?: number; max?: number }) {
  const id = useId();
  const clipId = `${id}-clip`;
  const waterId = `${id}-water`;
  const glassId = `${id}-glass`;

  return (
    <svg aria-hidden="true" className="h-28 w-full min-w-0" viewBox="0 0 94 112">
      <defs>
        <clipPath id={clipId}><rect x="9" y="6" width="48" height="100" rx="8" /></clipPath>
        <linearGradient id={waterId} x2="0%" y2="100%">
          <stop stopColor="#38bdf8" stopOpacity=".55" />
          <stop offset="1" stopColor="#2563eb" stopOpacity=".75" />
        </linearGradient>
        <linearGradient id={glassId}>
          <stop stopColor="#bfdbfe" stopOpacity=".4" />
          <stop offset=".48" stopColor="white" stopOpacity=".3" />
          <stop offset="1" stopColor="#dbeafe" stopOpacity=".5" />
        </linearGradient>
      </defs>
      <rect x="9" y="6" width="48" height="100" rx="8" fill={`url(#${glassId})`} />
      <g clipPath={`url(#${clipId})`}>
        <g className="transition-transform duration-700 ease-out motion-reduce:transition-none"
          style={{ transform: `translateY(${tankY(level ?? 0)}px)` }}>
          <path className={styles.wave} fill={`url(#${waterId})`}
            d="M9 2 q12 -4 24 0 t24 0 t24 0 t24 0 V102 H9 Z" />
        </g>
        <path d="M14 17 V94" stroke="white" strokeOpacity=".65" strokeLinecap="round" />
      </g>
      <rect x="9" y="6" width="48" height="100" rx="8" fill="none" stroke="#94a3b8" />
      {tankScale.map((tick) => (
        <g key={tick} className="fill-slate-600 text-[9px] tabular-nums">
          <path d={`M59 ${tankY(tick)} h5`} stroke="#94a3b8" />
          <text x="67" y={tankY(tick)} dominantBaseline="central">{tick}%</text>
        </g>
      ))}
      {min !== undefined && (
        <path d={`M8 ${tankY(min)} H58`} className="stroke-amber-600" strokeDasharray="3 2" strokeWidth="1.5" />
      )}
      {max !== undefined && (
        <path d={`M8 ${tankY(max)} H58`} className="stroke-emerald-600" strokeDasharray="3 2" strokeDashoffset="2.5" strokeWidth="1.5" />
      )}
    </svg>
  );
}

function WaterTankGauge({ level, height, min, max, stored }: {
  level?: number; height?: number; min?: number; max?: number; stored: boolean;
}) {
  return (
    <div className="grid grid-cols-[3fr_2fr] items-center rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-600">{stored ? "Level air terakhir" : "Level air"}</p>
        <p className="text-4xl font-bold tracking-tight tabular-nums">{measurement(level, "%")}</p>
        <p className="mt-0.5 text-sm text-slate-600">Tinggi air {measurement(height, " cm")}</p>
        <p className="mt-2 flex flex-wrap gap-x-2 text-sm font-medium text-slate-700">
          <span>Min {measurement(min, "%")}</span>
          <span>Maks {measurement(max, "%")}</span>
        </p>
      </div>
      <WaterTank level={level} min={min} max={max} />
    </div>
  );
}

const SensorRealtimeChart = memo(function SensorRealtimeChart({ history, online }: { history: Reading[]; online: boolean }) {
  const fillId = useId();
  const samples = history.flatMap((reading) => reading.tinggi_air_cm < 0 || reading.jarak_cm < 0
    ? [] : [{ time: timestamp(reading.updated_at) || reading.receivedAt, level: reading.level_persen }])
    .sort((a, b) => a.time - b.time);

  return (
    <figure className="border-t border-slate-200 pt-3">
      <figcaption className="mb-2 flex flex-wrap items-center justify-between gap-1 text-sm">
        <span className="font-semibold">Riwayat level air</span>
        <span className="text-slate-600">{samples.length} pengukuran{!online && samples.length > 0 && " tersimpan"}</span>
      </figcaption>
      <div className="h-36 min-w-0">
        {samples.length === 0 ? (
          <p className="grid h-full place-items-center rounded-lg border border-dashed border-slate-200 px-3 text-center text-sm text-slate-600">Belum ada pengukuran untuk grafik.</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={samples} margin={{ top: 8, right: 10, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#059669" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="#059669" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="time" type="number" domain={["dataMin", "dataMax"]} tickFormatter={(value) => timeFormat.format(value)} tick={{ fontSize: 12, fill: "#475569" }} minTickGap={32} tickLine={false} axisLine={false} />
              <YAxis domain={[0, 100]} allowDataOverflow ticks={[0, 20, 80, 100]} tickFormatter={(value) => `${value}%`} width={42} tick={{ fontSize: 12, fill: "#475569" }} tickLine={false} axisLine={false} />
              <Tooltip labelFormatter={(value) => formatUpdatedAt(Number(value))} />
              <Area type="monotone" dataKey="level" name="Level air" unit="%" stroke="#059669" strokeWidth={2} fill={`url(#${fillId})`} dot={samples.length === 1} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </figure>
  );
});

export const WaterSensorCard = memo(function WaterSensorCard({
  sensor, pumpName, reading, node, online, history,
}: {
  sensor: Pump["sensors"][number]; pumpName: string; reading?: WaterReading; node?: NodeTelemetry; online: boolean; history: Reading[];
}) {
  const current = online ? reading : undefined;
  const invalid = !!current && (current.tinggi_air_cm < 0 || current.jarak_cm < 0);
  const valid = invalid ? undefined : current;
  const stored = online ? undefined : history.findLast((sample) => sample.tinggi_air_cm >= 0 && sample.jarak_cm >= 0);
  const gaugeReading = valid ?? stored;
  const min = (current ?? stored)?.batas_on;
  const max = (current ?? stored)?.batas_off;
  const isWaterSensor = sensor.type === "WATER_LEVEL";

  return (
    <Card className={`${cardClass} min-w-0 space-y-4 p-4`}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700">
            <Waves size={19} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h4 className="font-semibold wrap-anywhere">{sensor.name}</h4>
            <p className="text-sm text-slate-600">{sensorTypes[sensor.type].name} · {pumpName}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <DeviceStatusBadge status={!sensor.active ? "NONAKTIF" : online ? "ONLINE" : "OFFLINE"} />
          {current && <DeviceStatusBadge status={invalid ? "ERROR" : current.status} />}
        </div>
      </header>
      <Metrics values={nodeMetrics(online ? node : undefined)} />
      {isWaterSensor ? (
        <>
          <WaterTankGauge level={gaugeReading?.level_persen} height={gaugeReading?.tinggi_air_cm} stored={stored !== undefined}
            min={min !== undefined && min >= 0 && min <= 100 ? min : undefined}
            max={max !== undefined && max >= 0 && max <= 100 ? max : undefined} />
          <Metrics values={[
            ["Jarak sensor", measurement(current?.jarak_cm, " cm")],
            ["Tinggi air", measurement(current?.tinggi_air_cm, " cm")],
            ["Tinggi tangki", measurement(current?.tinggi_tangki_cm, " cm")],
            ["Permintaan pompa", current?.status_pompa],
            ["Pembaruan terakhir", formatUpdatedAt(reading?.updated_at ?? history.at(-1)?.updated_at)],
          ]} />
          <MonitorHistoryChart sensor={sensor}>
            <SensorRealtimeChart history={history} online={online} />
          </MonitorHistoryChart>
        </>
      ) : <MonitorHistoryChart sensor={sensor} />}
    </Card>
  );
});


