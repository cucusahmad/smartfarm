"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Activity, AlertTriangle, Radio, Waves } from "lucide-react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { sensorTypes } from "../lahan/sensor-types";
import { updateFieldPump } from "../lahan/actions";
import { Button } from "@/components/ui/button";
import type { NodeTelemetry, PumpReading, WaterReading } from "@/lib/monitoring";
import { isSensorOnline } from "@/lib/monitoring";
import { PumpTiming, type LivePumpRuntime } from "./pump-timing";
import { PumpIllustration } from "@/components/pump-illustration";
import { useNetworkOnline } from "@/components/use-network-online";
import { formatUpdatedAt, isOnline, latestReadings, timestamp, type Connection, type Pump, type Reading } from "./monitor-data";
import { LiveMonitorHeader, MonitorSummary, PumpMonitorCard, WaterSensorCard } from "./monitor-components";
import { WaterTankGauge } from "./water-tank-gauge";

const timeFormat = new Intl.DateTimeFormat("id-ID", { timeStyle: "medium", timeZone: "Asia/Jakarta" });
const dateTimeFormat = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Jakarta",
});

export function LiveMonitor({ fieldId, fieldName, pumps: initialPumps, dashboard = false, canControl = true }: {
  fieldId: number; fieldName: string; pumps: Pump[]; dashboard?: boolean; canControl?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState(false);
  const [now, setNow] = useState(0);
  const [lastUpdate, setLastUpdate] = useState<number>();
  const close = useCallback(() => dialog.current?.close(), []);
  const toggleFullscreen = useCallback(async () => {
    const element = viewport.current;
    if (!element) return;
    try {
      if (document.fullscreenElement === element) await document.exitFullscreen();
      else await element.requestFullscreen();
      setFullscreenError(false);
    } catch {
      setFullscreenError(true);
    }
  }, []);

  useEffect(() => {
    function onFullscreenChange() {
      setFullscreen(document.fullscreenElement === viewport.current && !!viewport.current);
    }
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  useEffect(() => {
    if (!open && !dashboard) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [open, dashboard]);

  const initialPumpsRef = useRef(initialPumps);
  useEffect(() => { initialPumpsRef.current = initialPumps; }, [initialPumps]);
  const [livePumps, setLivePumps] = useState<Pump[] | null>(null);
  const [readings, setReadings] = useState(new Map<string, WaterReading>());
  const [sensorNodes, setSensorNodes] = useState(new Map<string, NodeTelemetry>());
  const [pumpNodes, setPumpNodes] = useState(new Map<string, NodeTelemetry>());
  const [history, setHistory] = useState(new Map<string, Reading[]>());
  const [pumpReadings, setPumpReadings] = useState(new Map<string, PumpReading>());
  const [runtime, setRuntime] = useState<LivePumpRuntime[]>([]);
  const networkOnline = useNetworkOnline();
  const [streamConnection, setConnection] = useState<Connection>("loading");

  const connection = networkOnline ? streamConnection : "error";
  const connectionMessage = networkOnline ? "Data terbaru belum tersedia. Mencoba menyambung kembali…" : "Koneksi internet tidak tersedia.";

  useEffect(() => {
    if (!networkOnline) return;
    const events = new EventSource("/api/monitoring/" + fieldId + "?live=1");
    events.addEventListener("pump-runtime", (event: MessageEvent<string>) => setRuntime(JSON.parse(event.data)));
    let errorTimer: ReturnType<typeof setTimeout> | undefined;

    events.addEventListener("devices", (event: MessageEvent<string>) => {
      const devices = JSON.parse(event.data) as Pump[];
      setLivePumps((previous) => {
        const existing = previous ?? initialPumpsRef.current;
        const byId = new Map(existing.map((pump) => [pump.id, pump]));
        const next = devices.map((pump) => {
          const current = byId.get(pump.id);
          return current && JSON.stringify(current) === JSON.stringify(pump) ? current : pump;
        });
        return existing.length === next.length && next.every((pump, index) => pump === existing[index])
          ? previous : next;
      });
    });
    events.onmessage = (event: MessageEvent<string>) => {
      clearTimeout(errorTimer);
      errorTimer = undefined;
      const data = JSON.parse(event.data) as {
        readings: WaterReading[];
        pumpReadings: PumpReading[];
        sensorNodes?: [string, NodeTelemetry][];
        pumpNodes?: [string, NodeTelemetry][];
      };
      const receivedAt = Date.now();
      const next = new Map(data.readings.map((reading) => [reading.nama_sensor, { ...reading, receivedAt }]));

      setReadings(next);
      setSensorNodes(new Map(data.sensorNodes ?? []));
      setPumpNodes(new Map(data.pumpNodes ?? []));
      setPumpReadings((previous) => latestReadings(previous, data.pumpReadings, (reading) => reading.nama_pompa));
      setHistory((previous) => {
        const updated = new Map(previous);
        for (const [name, reading] of next) {
          const samples = updated.get(name) ?? [];
          const last = samples.at(-1);
          if (
            last && last.updated_at === reading.updated_at && last.uptime_ms === reading.uptime_ms &&
            last.jarak_cm === reading.jarak_cm && last.tinggi_air_cm === reading.tinggi_air_cm &&
            last.status === reading.status && last.tinggi_tangki_cm === reading.tinggi_tangki_cm &&
            last.batas_on === reading.batas_on && last.batas_off === reading.batas_off
          ) continue;
          updated.set(name, [...samples.slice(-59), reading]);
        }
        return updated;
      });
      setNow(receivedAt);
      const latest = latestUpdate(data.readings, data.pumpReadings);
      if (latest !== undefined) setLastUpdate((previous) => Math.max(previous ?? 0, latest));
      setConnection("ready");
    };
    events.onerror = () => {
      // Give the automatic reconnect time to resume before clearing the readings.
      errorTimer ??= setTimeout(() => {
        setConnection("error");
        setReadings(new Map());
        setPumpReadings(new Map());
      }, 4000);
    };

    return () => {
      clearTimeout(errorTimer);
      events.close();
      setConnection("loading");
      setReadings(new Map());
      setPumpReadings(new Map());
      setSensorNodes(new Map());
      setPumpNodes(new Map());
      setRuntime([]);
    };
  }, [fieldId, networkOnline]);

  const pumps = livePumps ?? initialPumps;
  const sensors = pumps.flatMap((pump) => pump.sensors);
  const sensorCount = sensors.length;
  const reportingSensorCount = sensors.filter((sensor) =>
    sensor.type === "WATER_LEVEL" && readings.has(sensor.name)).length;
  const sensorStatus = connection === "loading" ? "Menunggu data" : "Data belum tersedia";

  function onPumpSaved(updated: Pick<Pump, "id" | "active" | "automatic">) {
    setLivePumps((current) => (current ?? initialPumps).map((item) =>
      item.id === updated.id ? { ...item, ...updated } : item));
  }

  if (dashboard) {
    const waterSensors = sensors.filter((sensor) => sensor.type === "WATER_LEVEL");

    return (
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(260px,1fr)]">
        <section className="farm-divider min-w-0 space-y-3 rounded-xl border p-4">
          <h3 className="font-bold">Sensor air</h3>
          {connection === "error" && <p role="status" className="farm-text-muted text-sm">{connectionMessage}</p>}
          {waterSensors.length ? waterSensors.map((sensor) => (
            <div key={sensor.id}>
              <SensorCard sensor={sensor} reading={sensor.active && isSensorOnline(sensorNodes.get(sensor.name)?.updatedAt, now) ? readings.get(sensor.name) : undefined}
                history={history.get(sensor.name) ?? []} waiting={connection === "loading"} />
              <p className="farm-text-muted mt-1 text-sm">
                {sensor.active && isSensorOnline(sensorNodes.get(sensor.name)?.updatedAt, now) ? "ONLINE" : "OFFLINE"}
                {" · Terakhir mengirim "}{formatUpdatedAt(sensorNodes.get(sensor.name)?.updatedAt)}
              </p>
            </div>
          )) : <p className="farm-text-muted text-sm">Belum ada sensor ketinggian air di lahan ini.</p>}
        </section>
        <section className="farm-divider min-w-0 space-y-3 rounded-xl border p-4">
          <h3 className="font-bold">Kontrol pompa</h3>
          {pumps.length ? pumps.map((pump) => {
            const node = pumpNodes.get(pump.name);
            const actual = connection === "ready" && node?.online !== false && isOnline(node?.updatedAt, now, 15_000)
              ? node?.pumpStatus : undefined;
            return (
              <div key={pump.id}>
                {canControl ? (
                  <PumpControls pump={pump} reading={connection === "ready" && isOnline(pumpReadings.get(pump.name)?.updated_at, now, 15_000) ? pumpReadings.get(pump.name) : undefined} onSaved={onPumpSaved} available={connection === "ready"} />
                ) : (
                  <p className="farm-text-muted text-sm wrap-anywhere">{pump.name} · {(connection === "ready" && pumpReadings.get(pump.name)?.status_pompa) || "Status belum tersedia"}</p>
                )}
                <p className="farm-text-muted mt-1 text-sm">
                  Status relai {actual ?? "belum tersedia"} · {pump.automatic ? "AUTO" : "MANUAL"}
                </p>
                {connection === "ready" && <PumpTiming runtime={runtime.find(({ id }) => id === pump.id)} automatic={pump.automatic} now={now} />}
              </div>
            );
          }) : <p className="farm-text-muted text-sm">Belum ada pompa di lahan ini.</p>}
        </section>
      </div>
    );
  }

  return (
    <>
      <dl className="farm-divider mt-4 grid gap-3 border-y py-4 text-sm sm:grid-cols-3">
        <div>
          <dt className="farm-text-muted">Sensor terpasang</dt>
          <dd className="mt-1 font-semibold">{sensorCount}</dd>
        </div>
        <div>
          <dt className="farm-text-muted">Sensor dengan data</dt>
          <dd className="mt-1 font-semibold">{sensorCount && connection !== "ready" ? sensorStatus : reportingSensorCount}</dd>
        </div>
        <div>
          <dt className="farm-text-muted">Pompa terpasang</dt>
          <dd className="mt-1 font-semibold">{pumps.length}</dd>
        </div>
      </dl>

      {pumps.length === 0 ? (
        <p className="farm-text-muted mt-4 text-sm">Belum ada pompa di lahan ini.</p>
      ) : (
        <ul aria-label="Pompa dan sensor" className="mt-4 space-y-3">
          {pumps.map((pump) => {
            const telemetry = connection === "ready" ? pumpReadings.get(pump.name) : undefined;
            return (
              <li key={pump.id} className="farm-divider rounded-xl border p-4 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <h3 className="min-w-0 font-semibold wrap-anywhere">{pump.name}</h3>
                  <p className={telemetry?.status_pompa === "ON" ? "farm-text-accent font-semibold" : "farm-text-muted font-semibold"}>
                    {telemetry?.status_pompa ?? "Status belum tersedia"}{telemetry?.mode && ` · ${telemetry.mode}`}
                  </p>
                </div>
                {pump.sensors.length === 0 ? (
                  <p className="farm-text-muted mt-2">Belum ada sensor.</p>
                ) : (
                  <ul aria-label="Sensor terpasang" className="farm-divider mt-3 space-y-2 border-t pt-3">
                    {pump.sensors.map((sensor) => (
                      <li key={sensor.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <div className="min-w-0 wrap-anywhere">
                          <p>{sensor.name}</p>
                          <p className="farm-text-muted text-xs">{sensorTypes[sensor.type].name}</p>
                        </div>
                        <span className="farm-text-muted text-xs">{(connection === "ready" && sensor.type === "WATER_LEVEL" && readings.get(sensor.name)?.status) || sensorStatus}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <button
        type="button"
        aria-haspopup="dialog"
        className="farm-button-primary mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold"
        onClick={() => {
          dialog.current?.showModal();
          setNow(Date.now());
          setOpen(true);
        }}
      >
        <Activity size={17} aria-hidden="true" /> Live Monitor
      </button>
      <dialog
        ref={dialog}
        aria-label={`Live Monitor · ${fieldName}`}
        onClose={() => {
          if (viewport.current && document.fullscreenElement === viewport.current) void document.exitFullscreen().catch(() => {});
          setOpen(false);
          setFullscreenError(false);
        }}
        className={`agri-monitor fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-0 bg-[#F8FAFC] p-0 text-slate-900 [color-scheme:light]`}
      >
        {open && (
          <div ref={viewport} className="h-full w-full overflow-y-auto overscroll-contain bg-[#F8FAFC] text-slate-900">
            <LiveMonitorHeader fieldName={fieldName} connection={connection} fullscreen={fullscreen}
              updatedAt={connection === "ready" ? lastUpdate : undefined} onFullscreen={toggleFullscreen} onClose={close} />
            <div className="mx-auto w-full max-w-[100rem] space-y-5 px-4 py-5 sm:px-8 sm:py-7">
              {fullscreenError && <p role="status" className="text-sm text-slate-700">Mode layar penuh tidak tersedia di browser ini.</p>}
              <LiveReadings pumps={pumps} readings={readings} history={history} pumpReadings={pumpReadings}
                sensorNodes={sensorNodes} pumpNodes={pumpNodes} connection={connection} connectionMessage={connectionMessage} now={now} onPumpSaved={onPumpSaved} canControl={canControl} runtime={runtime} />
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}

function PumpControls({ pump, reading, onSaved, available, compact = false }: {
  pump: Pump;
  reading?: PumpReading;
  compact?: boolean;
  available: boolean;
  onSaved: (pump: Pick<Pump, "id" | "active" | "automatic">) => void;
}) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function save(change: { automatic: boolean } | { active: boolean }) {
    if (!navigator.onLine || !available || pending) return;
    setPending(true);
    setMessage("");
    try {
      const updated = await updateFieldPump(pump.id, change);
      if (updated && navigator.onLine) onSaved(updated);
      else setMessage("Perintah pompa belum dapat dikonfirmasi.");
    } catch {
      setMessage("Pengaturan gagal disimpan. Coba lagi.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={compact ? "space-y-3 border-t border-slate-200 pt-4 text-sm" : "farm-divider space-y-3 rounded-xl border p-3 text-sm"}>
      {!compact && <div className="flex items-center gap-3"><PumpIllustration className="agri-pump-art" /><h4 className="font-semibold wrap-anywhere">{pump.name}</h4></div>}
      {!compact && <p className="farm-text-muted">
        Perintah pompa {reading?.status_pompa ?? "belum tersedia"}{reading?.mode && ` · ${reading.mode}`}
      </p>}
      <div role="group" aria-label={`Mode operasi ${pump.name}`} className="grid grid-cols-2 gap-2">
        {[true, false].map((automatic) => (
          <Button key={String(automatic)} type="button" variant={pump.automatic === automatic ? "outline" : "ghost"}
            aria-pressed={pump.automatic === automatic} disabled={pending || !available}
            onClick={() => { if (pump.automatic !== automatic) void save({ automatic }); }}>
            {automatic ? "Otomatis" : "Manual"}
          </Button>
        ))}
      </div>
      {!pump.automatic && (
        <div role="group" aria-label={`Perintah manual ${pump.name}`} className="grid grid-cols-2 gap-2">
          {[true, false].map((active) => (
            <Button key={String(active)} type="button" variant={pump.active === active ? "default" : "outline"}
              disabled={pending || !available} aria-pressed={pump.active === active}
              onClick={() => { if (pump.active !== active) void save({ active }); }}>
              {active ? "Nyalakan (ON)" : "Matikan (OFF)"}
            </Button>
          ))}
        </div>
      )}
      <p role="status" className={compact ? "text-slate-600" : "farm-text-muted"}>{pending ? "Menyimpan…" : available ? message : ""}</p>
    </div>
  );
}

const emptyHistory: Reading[] = [];

function latestUpdate(readings: WaterReading[], pumpReadings: PumpReading[]) {
  let last = 0;
  for (const readingsByName of [readings, pumpReadings]) {
    for (const reading of readingsByName) last = Math.max(last, timestamp(reading.updated_at));
  }
  return last || undefined;
}

function LiveReadings({ pumps, readings, history, pumpReadings, sensorNodes, pumpNodes, connection, connectionMessage, now, onPumpSaved, canControl, runtime }: {
  pumps: Pump[];
  readings: Map<string, WaterReading>;
  history: Map<string, Reading[]>;
  pumpReadings: Map<string, PumpReading>;
  sensorNodes: Map<string, NodeTelemetry>;
  pumpNodes: Map<string, NodeTelemetry>;
  runtime: LivePumpRuntime[];
  connection: Connection;
  connectionMessage: string;
  now: number;
  canControl: boolean;
  onPumpSaved: (pump: Pick<Pump, "id" | "active" | "automatic">) => void;
}) {
  if (connection === "loading") {
    return (
      <div role="status" className="space-y-5">
        <span className="sr-only">Memuat telemetri perangkat…</span>
        <div aria-hidden="true" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((item) => <div key={item} className="h-32 rounded-xl border border-slate-200 bg-slate-100 motion-safe:animate-pulse" />)}
        </div>
        <div aria-hidden="true" className="h-40 rounded-xl border border-slate-200 bg-slate-100 motion-safe:animate-pulse" />
        <div aria-hidden="true" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((item) => <div key={item} className="h-64 rounded-xl border border-slate-200 bg-slate-100 motion-safe:animate-pulse" />)}
        </div>
      </div>
    );
  }

  const sensorItems = pumps.flatMap((pump) => pump.sensors.map((sensor) => {
    const reading = sensor.type === "WATER_LEVEL" ? readings.get(sensor.name) : undefined;
    const node = sensorNodes.get(sensor.name);
    const online = sensor.active && isSensorOnline(node?.updatedAt, now);
    return { sensor, reading, node, pumpName: pump.name, online };
  }));
  const onlineSensors = sensorItems.filter(({ online }) => online);
  const pumpItems = pumps.map((pump) => {
    const reading = pumpReadings.get(pump.name);
    const node = pumpNodes.get(pump.name);
    const workerOnline = connection === "ready" && isOnline(reading?.updated_at, now, 15_000);
    const nodeOnline = connection === "ready" && node?.online !== false && isOnline(node?.updatedAt, now, 15_000);
    return { pump, reading, workerOnline, node, nodeOnline };
  });
  const onlinePumps = pumpItems.filter(({ workerOnline }) => workerOnline);

  return (
    <>
      {connection === "error" && (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          <AlertTriangle size={18} className="shrink-0" aria-hidden="true" /> {connectionMessage}
        </p>
      )}
      <MonitorSummary total={sensorItems.length} online={onlineSensors.length}
        needsWater={onlineSensors.filter(({ sensor }) => readings.get(sensor.name)?.status_pompa === "ON").length}
        pumpsOn={onlinePumps.filter(({ reading }) => reading?.status_pompa === "ON").length}
        pumpsReporting={onlinePumps.length} pumpTotal={pumps.length} connection={connection} />
      <section aria-label="Monitoring pompa" className="space-y-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Radio size={19} className="text-[#059669]" aria-hidden="true" /> Monitoring Pompa</h3>
        {pumpItems.length ? pumpItems.map(({ pump, reading, workerOnline, node, nodeOnline }) => (
          <PumpMonitorCard key={pump.id} pump={pump} reading={reading} workerOnline={workerOnline}
            node={node} nodeOnline={nodeOnline}>
            {connection === "ready" && <PumpTiming runtime={runtime.find(({ id }) => id === pump.id)} automatic={pump.automatic} now={now} />}
            {canControl && <PumpControls pump={pump} onSaved={onPumpSaved} available={connection === "ready"} compact />}
          </PumpMonitorCard>
        )) : <EmptyState>Belum ada pompa di lahan ini.</EmptyState>}
      </section>
      <section aria-label="Monitoring sensor" className="space-y-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Waves size={19} className="text-[#059669]" aria-hidden="true" /> Monitoring Sensor</h3>
        {sensorItems.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {sensorItems.map(({ sensor, reading, node, pumpName, online }) => (
              <WaterSensorCard key={sensor.id} sensor={sensor} pumpName={pumpName} online={online}
                reading={reading} node={node}
                history={sensor.type === "WATER_LEVEL" ? history.get(sensor.name) ?? emptyHistory : emptyHistory} />
            ))}
          </div>
        ) : <EmptyState>Belum ada sensor terpasang di lahan ini.</EmptyState>}
      </section>
    </>
  );
}

function EmptyState({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-sm text-slate-600">{children}</p>;
}

function updatedAt(value?: number) {
  if (value === undefined) return;
  if (value < 1_000_000_000 || value > 8.64e15) return value;
  return dateTimeFormat.format(value < 1e12 ? value * 1000 : value);
}

function ReadingDetails({ values }: { values: [string, ReactNode][] }) {
  return (
    <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
      {values.map(([label, value]) => value == null ? null : (
        <div key={label}><dt className="farm-text-muted">{label}</dt><dd className="font-semibold wrap-anywhere">{value}</dd></div>
      ))}
    </dl>
  );
}

function SensorCard({ sensor, reading, history, waiting, expanded = false }: {
  sensor: Pump["sensors"][number];
  reading?: WaterReading;
  history: Reading[];
  waiting: boolean;
  expanded?: boolean;
}) {
  return (
    <article className={`farm-divider min-w-0 rounded-xl border p-4 ${expanded ? "farm-dashboard-header sm:p-5" : ""}`}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="font-semibold wrap-anywhere">{sensor.name}</h4>
          <p className="farm-text-muted text-xs">{sensorTypes[sensor.type].name}</p>
        </div>
        {reading && <span className="farm-text-accent text-xs font-bold">{reading.status}</span>}
      </header>
      {reading ? (
        <>
          <div className="mt-3"><WaterTankGauge distance={reading.jarak_cm} height={reading.tinggi_air_cm}
            tankHeight={reading.tinggi_tangki_cm} min={reading.batas_on} max={reading.batas_off} /></div>
          <ReadingDetails values={[
          ["Jarak ke tanah", reading.jarak_permukaan_cm == null ? undefined : reading.jarak_permukaan_cm + " cm"],
          ["Koreksi", reading.koreksi_cm == null ? undefined : reading.koreksi_cm + " cm"],
          ["Referensi efektif", reading.tinggi_tangki_cm === undefined ? undefined : `${reading.tinggi_tangki_cm} cm`],
          ["Permintaan pompa", reading.status_pompa],
          ["Diperbarui", updatedAt(reading.updated_at)],
          ["Uptime", `${Math.floor(reading.uptime_ms / 1000)} dtk`],
          ]} />
        </>
      ) : (
        <p className="farm-text-muted mt-3 text-sm">
          {waiting ? "Menunggu data sensor…" : history.length ? "Data terbaru belum tersedia." : "Belum ada pembacaan untuk nama sensor ini."}
        </p>
      )}
      {!!history.length && (
        <figure className="mt-4">
          <figcaption className="farm-text-muted mb-2 text-xs">Riwayat ketinggian air (cm)</figcaption>
          <div className={expanded ? "h-56 min-w-0 lg:h-72" : "h-40 min-w-0"}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history} margin={{ top: 8, right: 18, bottom: 0, left: 0 }}>
                <XAxis dataKey="receivedAt" type="number" domain={["dataMin", "dataMax"]} tickFormatter={(value) => timeFormat.format(value)} tick={{ fontSize: 10 }} />
                <YAxis domain={[0, "auto"]} width={40} tick={{ fontSize: 10 }} />
                <Tooltip labelFormatter={(value) => timeFormat.format(Number(value))} />
                <Line dataKey="tinggi_air_cm" name="Ketinggian air" unit=" cm" stroke="var(--farm-chart-line)" strokeWidth={2} dot={history.length === 1} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </figure>
      )}
    </article>
  );
}



