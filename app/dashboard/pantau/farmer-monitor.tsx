"use client";

import { useEffect, useRef, useState } from "react";
import { Droplet, History, House, Sprout, UserRound, Waves } from "lucide-react";
import type { NodeTelemetry, WaterReading } from "@/lib/monitoring";
import { updateFieldPump } from "../lahan/actions";
import { isOnline, timestamp, type Connection, type Pump } from "../monitoring/monitor-data";
import { FarmerHistory } from "./farmer-history";
import styles from "./farmer-monitor.module.css";

type Field = { id: number; name: string };
type Sensor = Pump["sensors"][number];
type LiveData = {
  readings: WaterReading[];
  sensorNodes: [string, NodeTelemetry][];
  pumpNodes: [string, NodeTelemetry][];
};
type View = "Beranda" | "Pompa" | "Riwayat" | "Profil";
const navigation = [
  { view: "Beranda", icon: House },
  { view: "Pompa", icon: Droplet },
  { view: "Riwayat", icon: History },
  { view: "Profil", icon: UserRound },
] as const;

const conditions = {
  NORMAL: { label: "Air Cukup", style: "bg-green-100 text-green-950" },
  RENDAH: { label: "Air Rendah", style: "bg-red-100 text-red-950" },
  PENUH: { label: "Air Penuh", style: "bg-sky-100 text-sky-950" },
  OFFLINE: { label: "Sensor Tidak Terhubung", style: "bg-slate-100 text-slate-800" },
};
const card = "min-w-0 rounded-2xl border border-green-100 bg-white p-4 shadow-sm sm:p-5";
const button = "min-h-12 rounded-xl px-3 py-2 font-bold focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
const secondary = button + " border border-green-200 bg-green-50 text-green-950";

export function FarmerMonitor({ fields, username }: { fields: Field[]; username: string }) {
  const [fieldId, setFieldId] = useState(fields[0]?.id);
  const [view, setView] = useState<View>("Beranda");
  const field = fields.find(({ id }) => id === fieldId) ?? fields[0];

  function navigate(next: View) {
    setView(next);
    window.scrollTo(0, 0);
  }

  return (
    <div className="min-h-dvh bg-green-50 text-slate-950">
      <header className="border-b border-green-100 bg-white">
        <div className="mx-auto flex max-w-xl items-center gap-2 px-4 py-3 font-bold text-green-950">
          <Sprout aria-hidden="true" className="text-green-700" /> SmartFarm
        </div>
      </header>
      <main className="mx-auto max-w-xl space-y-4 px-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))]">
        {view === "Profil" && (
          <section className={card}>
            <h1 className="text-2xl font-bold">Profil</h1>
            <p className="mt-2 wrap-anywhere">{username}</p>
            <form action="/api/auth/logout" method="post">
              <button className={secondary + " mt-4 w-full"}>Keluar</button>
            </form>
          </section>
        )}
        {view !== "Profil" && fields.length > 1 && (
          <label className="grid gap-1 font-semibold">
            Pilih lahan
            <select className="min-h-12 w-full min-w-0 rounded-xl border border-green-300 bg-white px-3"
              value={field?.id} onChange={(event) => setFieldId(Number(event.target.value))}>
              {fields.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
        )}
        {field ? <FieldMonitor key={field.id} field={field} view={view} /> : view !== "Profil" && (
          <section className={card}>
            <h1 className="text-2xl font-bold">Lahan Anda</h1>
            <p className="mt-2">Belum ada lahan yang ditetapkan untuk akun Anda.</p>
          </section>
        )}
      </main>
      <nav aria-label="Navigasi petani" className="fixed inset-x-0 bottom-0 z-20 border-t border-green-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid max-w-xl grid-cols-4 gap-1 px-2 py-2">
          {navigation.map(({ view: item, icon: Icon }) => (
            <button key={item} type="button" onClick={() => navigate(item)}
              aria-current={view === item ? "page" : undefined}
              className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-sm font-semibold text-slate-700 aria-[current=page]:bg-green-100 aria-[current=page]:text-green-950">
              <Icon size={21} aria-hidden="true" /> {item}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

function FieldMonitor({ field, view }: { field: Field; view: View }) {
  const [pumps, setPumps] = useState<Pump[]>([]);
  const [connection, setConnection] = useState<Connection>("loading");
  const [live, setLive] = useState<LiveData>();
  const [lastReadings, setLastReadings] = useState(new Map<string, WaterReading>());
  const [recentStops, setRecentStops] = useState(new Map<string, number>());
  const [now, setNow] = useState(0);

  useEffect(() => {
    const stream = new EventSource(`/api/monitoring/${field.id}?live=1`);
    let previousPumpNodes = new Map<string, NodeTelemetry>();
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    stream.addEventListener("devices", (event: MessageEvent<string>) => setPumps(JSON.parse(event.data) as Pump[]));
    stream.onmessage = (event) => {
      const data = JSON.parse(event.data) as LiveData;
      const receivedAt = Date.now();
      const stopped = data.pumpNodes.filter(([name, node]) => {
        const previous = previousPumpNodes.get(name);
        return previous?.pumpStatus === "ON" && node.pumpStatus === "OFF" && node.online !== false &&
          timestamp(node.updatedAt) > timestamp(previous.updatedAt) && isOnline(node.updatedAt, receivedAt, 15_000);
      });
      if (stopped.length) {
        setRecentStops((previous) => new Map([
          ...previous,
          ...stopped.map(([name, node]) => [name, timestamp(node.updatedAt)] as const),
        ]));
      }
      previousPumpNodes = new Map(data.pumpNodes);
      setLastReadings((previous) => new Map([
        ...previous,
        ...data.readings.map((reading) => [reading.nama_sensor, reading] as const),
      ]));
      setLive(data);
      setNow(receivedAt);
      setConnection("ready");
    };
    stream.onerror = () => setConnection("error");
    return () => {
      stream.close();
      window.clearInterval(timer);
    };
  }, [field.id]);

  const currentReadings = new Map(live?.readings.map((reading) => [reading.nama_sensor, reading]));
  const sensorNodes = new Map(live?.sensorNodes);
  const pumpNodes = new Map(live?.pumpNodes);
  const sensors = pumps.flatMap(({ sensors }) => sensors.map((sensor) => {
    const current = currentReadings.get(sensor.name);
    const node = sensorNodes.get(sensor.name);
    const reading = sensor.type === "WATER_LEVEL" ? current ?? lastReadings.get(sensor.name) : undefined;
    const online = sensor.active && connection === "ready" && node?.online !== false &&
      (sensor.type !== "WATER_LEVEL" || !!current) &&
      isOnline(sensor.type === "WATER_LEVEL" ? current?.updated_at : node?.updatedAt, now, sensor.reportingIntervalMs * 2);
    return { sensor, reading, node, online };
  }));
  const water = sensors.filter(({ sensor }) => sensor.type === "WATER_LEVEL");
  const low = water.filter(({ reading, online }) => online && reading?.status === "RENDAH").length;
  const unavailable = water.filter(({ online }) => !online).length;
  const disconnected = sensors.filter(({ online }) => !online).length;
  const pumpItems = pumps.map((pump) => {
    const node = pumpNodes.get(pump.name);
    const online = connection === "ready" && node?.online !== false && isOnline(node?.updatedAt, now, 15_000);
    return { pump, node, online, actual: online ? node?.pumpStatus : undefined };
  });
  const running = pumpItems.filter(({ actual }) => actual === "ON").length;
  const stopped = pumpItems.some(({ pump, actual }) =>
    pump.automatic && actual === "OFF" && now - (recentStops.get(pump.name) ?? 0) < 60_000);
  const condition = !water.length || unavailable
    ? { label: "Perangkat Tidak Terhubung", style: conditions.OFFLINE.style, text: !water.length
      ? "Belum ada data ketinggian air untuk lahan ini."
      : unavailable === water.length ? "Kondisi air belum dapat dipastikan."
        : "Sebagian sensor tidak terhubung. Kondisi air belum dapat dipastikan." }
    : low ? { label: "Membutuhkan Air", style: "bg-orange-100 text-orange-950", text: "Lahan Anda membutuhkan pengairan." }
      : water.every(({ reading }) => reading?.status === "PENUH")
        ? { ...conditions.PENUH, text: "Air sudah penuh di semua titik pemantauan." }
        : { ...conditions.NORMAL, text: "Kondisi air lahan Anda mencukupi." };

  return (
    <>
      {view !== "Profil" && (
        <section className={card}>
          <h1 className="text-2xl font-bold wrap-anywhere">{field.name}</h1>
          {view === "Beranda" && (connection === "loading" ? <p className="mt-2" role="status">Memuat kondisi lahan…</p> : (
            <div className={`mt-3 rounded-xl p-3 ${condition.style}`}>
              <p className="flex items-center gap-2 text-xl font-bold"><Waves className="shrink-0" aria-hidden="true" />{condition.label}</p>
              <p className="mt-1">{condition.text}</p>
            </div>
          ))}
          {connection === "error" && (
            <div className="mt-2 text-slate-700">
              <p role="status">Sambungan terputus.</p>
              <button type="button" className="min-h-12 font-bold text-green-800 underline"
                onClick={() => window.location.reload()}>Muat ulang halaman</button>
            </div>
          )}
        </section>
      )}
      <section hidden={view !== "Beranda" && view !== "Pompa"} className="space-y-3" aria-label="Pompa air">
        <h2 className="text-xl font-bold">Pompa air</h2>
        {connection === "loading" && !pumps.length && <p role="status">Memuat pompa…</p>}
        {connection === "ready" && !pumps.length && <p className={card}>Belum ada pompa di lahan ini.</p>}
        {pumpItems.map((item) => <PumpCard key={item.pump.id} {...item} connection={connection} now={now}
          onSaved={(updated) => setPumps((previous) => previous.map((pump) => pump.id === updated.id ? { ...pump, ...updated } : pump))} />)}
      </section>
      {view === "Beranda" && connection !== "loading" && (
        <>
          {((sensors.length > 0 && connection === "ready") || running > 0 || stopped) && (
            <section className={card}>
              <h2 className="text-xl font-bold">Pemberitahuan</h2>
              <ul className="mt-2 list-disc space-y-1 ps-5">
                {low > 0 && <li>Air di sawah mulai berkurang.</li>}
                {running > 0 && <li>Pompa sedang mengisi air.</li>}
                {stopped && <li>Pompa telah dimatikan.</li>}
                {water.length > 0 && !unavailable && !low && <li>Ketinggian air sudah mencukupi.</li>}
                {disconnected > 0 && <li>Ada sensor yang tidak terhubung.</li>}
              </ul>
            </section>
          )}
          <section className="space-y-3" aria-label="Titik pemantauan">
            <h2 className="text-xl font-bold">Pemantauan air</h2>
            {connection === "ready" && !sensors.length && <p className={card}>Belum ada sensor di lahan ini.</p>}
            {sensors.map((item) => <SensorCard key={item.sensor.id} {...item} now={now} />)}
          </section>
          {(connection === "ready" || sensors.length > 0) && (
            <section className={card}>
              <h2 className="text-xl font-bold">Ringkasan perangkat</h2>
              <dl className="mt-2 space-y-2">
                {[
                  ["Titik pemantauan air", water.length],
                  ["Titik yang membutuhkan air", connection === "ready" ? low : "—"],
                  ["Sensor tidak terhubung", disconnected],
                  ["Pompa yang sedang menyala", connection === "ready" ? running : "—"],
                ].map(([label, count]) => (
                  <div key={label} className="flex items-center justify-between gap-3">
                    <dt>{label}</dt><dd className="text-xl font-bold">{count}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </>
      )}
      {view === "Riwayat" && (
        <section className={card}>
          <h2 className="text-xl font-bold">Riwayat air</h2>
          {water.length ? <HistoryPicker sensors={water.map(({ sensor }) => sensor)} /> : (
            <p className="mt-2">{connection === "loading" ? "Memuat titik pemantauan…" : connection === "error"
              ? "Riwayat dapat dibuka setelah sambungan pulih." : "Belum ada titik pemantauan air."}</p>
          )}
        </section>
      )}
    </>
  );
}

function PumpCard({ pump, node, online, actual, connection, now, onSaved }: {
  pump: Pump;
  node?: NodeTelemetry;
  online: boolean;
  actual?: "ON" | "OFF";
  connection: Connection;
  now: number;
  onSaved: (pump: Pick<Pump, "id" | "automatic" | "active">) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const savingRef = useRef(false);
  const [target, setTarget] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [request, setRequest] = useState<{ active: boolean; savedAt: number }>();
  const currentRequest = !pump.automatic && request?.active === pump.active ? request : undefined;
  const matches = actual === (pump.active ? "ON" : "OFF");
  const confirmed = !!currentRequest && matches && timestamp(node?.updatedAt) >= currentRequest.savedAt;
  const waiting = !pump.automatic && (currentRequest ? !confirmed : !matches);

  async function save(change: { automatic: boolean } | { active: boolean }) {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      const result = await updateFieldPump(pump.id, change);
      if (!result) {
        setError("Perintah tidak bisa disimpan. Periksa mode pompa, lalu coba lagi.");
        return;
      }
      const { savedAt, ...updated } = result;
      onSaved(updated);
      setRequest("active" in change ? { active: change.active, savedAt } : undefined);
    } catch {
      setError("Perintah belum bisa dipastikan tersimpan. Periksa sambungan dan status pompa.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <article className={card}>
      <div className="flex items-center gap-3">
        <svg viewBox="0 0 64 64" width="62" height="62" className="shrink-0 rounded-xl bg-sky-50 p-1" aria-hidden="true">
          <path d="M10 49h41M19 34H8V21h13m27 14h9V19h-9" fill="none" stroke="#0369a1" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx="34" cy="32" r="17" fill="#15803d" />
          <path d="M34 20c-3 5-8 9-8 15a8 8 0 0 0 16 0c0-6-5-10-8-15Z" fill="#fff" />
        </svg>
        <div className="min-w-0">
          <h3 className="text-lg font-bold wrap-anywhere">{pump.name}</h3>
          <p className="text-xl font-bold" aria-live="polite">{actual === "ON" ? "Menyala" : actual === "OFF" ? "Mati" : "Status Belum Diketahui"}</p>
          <p className="text-sm text-slate-700">{connection === "loading" ? "Memeriksa sambungan…" : online ? "Pompa terhubung" : "Pompa tidak terhubung"}</p>
        </div>
      </div>
      <fieldset className="mt-4" disabled={saving || connection !== "ready"}>
        <legend className="mb-2 font-semibold">Mode pompa</legend>
        <div className="grid grid-cols-2 gap-2">
          {[true, false].map((automatic) => (
            <button key={String(automatic)} type="button" aria-pressed={pump.automatic === automatic}
              className={secondary + " aria-pressed:bg-green-800 aria-pressed:text-white"}
              onClick={() => { if (pump.automatic !== automatic) void save({ automatic }); }}>
              {automatic ? "OTOMATIS" : "MANUAL"}
            </button>
          ))}
        </div>
      </fieldset>
      <p className="mt-2 text-slate-700">{pump.automatic
        ? "Pompa akan menyala dan mati secara otomatis sesuai kebutuhan air."
        : "Anda bisa menyalakan atau mematikan pompa."}</p>
      <div className="mt-3 grid gap-2">
        {[true, false].map((active) => (
          <button key={String(active)} type="button" disabled={pump.automatic || saving || connection !== "ready"}
            className={button + (active ? " bg-green-700 text-white" : " bg-red-700 text-white")}
            onClick={() => { setTarget(active); dialog.current?.showModal(); }}>
            {active ? "NYALAKAN POMPA" : "MATIKAN POMPA"}
          </button>
        ))}
      </div>
      <div className="text-sm" role="status">
        {saving && <p className="mt-2">Mengirim perintah…</p>}
        {error && <p className="mt-2 font-semibold text-red-800">{error}</p>}
        {!saving && waiting && <p className="mt-2 font-semibold text-orange-900">
          {currentRequest && now - currentRequest.savedAt >= 25_000 ? "Pompa belum merespons perintah." : "Menunggu respons pompa"}
        </p>}
        {!saving && confirmed && !currentRequest.active && <p className="mt-2 text-green-900">Pompa telah dimatikan.</p>}
      </div>
      <dialog ref={dialog} aria-label="Konfirmasi perintah pompa"
        className="m-auto w-[calc(100%_-_2rem)] max-w-sm rounded-2xl bg-white p-5 text-slate-950 shadow-xl backdrop:bg-black/50">
        <form onSubmit={(event) => {
          event.preventDefault();
          dialog.current?.close();
          if (!pump.automatic && connection === "ready") void save({ active: target });
        }}>
          <p className="text-xl font-bold">{target ? "Nyalakan pompa?" : "Matikan pompa?"}</p>
          <p className="mt-1 wrap-anywhere">{pump.name}</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" className={secondary} autoFocus onClick={() => dialog.current?.close()}>Batal</button>
            <button type="submit" className={button + (target ? " bg-green-700 text-white" : " bg-red-700 text-white")}
              disabled={pump.automatic || saving || connection !== "ready"}>{target ? "Ya, nyalakan" : "Ya, matikan"}</button>
          </div>
        </form>
      </dialog>
    </article>
  );
}

function relativeTime(value: number | undefined, now: number) {
  const time = timestamp(value);
  if (!time) return "Waktu pembaruan belum tersedia";
  const minutes = Math.max(0, Math.floor((now - time) / 60_000));
  if (minutes < 1) return "Baru saja";
  if (minutes < 60) return `${minutes} menit yang lalu`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours} jam yang lalu` : `${Math.floor(hours / 24)} hari yang lalu`;
}

function SensorCard({ sensor, reading, node, online, now }: {
  sensor: Sensor; reading?: WaterReading; node?: NodeTelemetry; online: boolean; now: number;
}) {
  const [details, setDetails] = useState(false);
  const condition = online ? reading ? conditions[reading.status] : undefined : conditions.OFFLINE;
  return (
    <article className={card}>
      <h3 className="text-lg font-bold wrap-anywhere">{sensor.name}</h3>
      <p className="text-sm text-slate-700">{online ? "Sensor terhubung" : "Sensor tidak terhubung"}</p>
      {sensor.type === "WATER_LEVEL" && (
        <div className={`mt-3 flex items-center gap-4 rounded-xl p-3 ${condition?.style ?? conditions.OFFLINE.style}`}>
          <div aria-hidden="true" className="relative h-20 w-14 shrink-0 overflow-hidden rounded-xl border-2 border-current">
            {reading && <div className={`absolute inset-x-0 bottom-0 ${online ? "bg-sky-500" : "bg-slate-400"} ${online ? styles.water : ""}`}
              style={{ height: `${reading.level_persen}%` }} />}
          </div>
          <div className="min-w-0">
            {reading ? <p className="text-3xl font-bold">{Math.round(reading.tinggi_air_cm)} <span className="text-base">CM</span></p>
              : <p className="font-semibold">Tinggi air belum tersedia</p>}
            {online && condition && <p className="font-semibold">{condition.label}</p>}
            {!online && reading && <p className="font-semibold">Data terakhir</p>}
          </div>
        </div>
      )}
      <p className="mt-2 text-sm text-slate-700">{relativeTime(reading?.updated_at ?? node?.updatedAt, now)}</p>
      <button type="button" className={secondary + " mt-3 w-full"} aria-expanded={details}
        onClick={() => setDetails(!details)}>{details ? "Tutup Detail" : "Lihat Detail"}</button>
      {details && (
        <div className="mt-4 space-y-3">
          <dl className="space-y-2">
            <div><dt className="font-semibold">Baterai panel surya</dt><dd>{node?.batteryPercent !== undefined ? `${Math.round(node.batteryPercent)}%` : "Belum tersedia"}</dd></div>
            <div><dt className="font-semibold">Kekuatan sinyal</dt><dd>{node?.rssi === undefined ? "Belum tersedia" : node.rssi >= -67 ? "Kuat" : node.rssi >= -80 ? "Sedang" : "Lemah"}</dd></div>
            {sensor.type === "WATER_LEVEL" && <>
              <div><dt className="font-semibold">Mulai isi air</dt><dd>{reading?.batas_on === undefined ? "Belum tersedia" : `${reading.batas_on}%`}</dd></div>
              <div><dt className="font-semibold">Berhenti isi air</dt><dd>{reading?.batas_off === undefined ? "Belum tersedia" : `${reading.batas_off}%`}</dd></div>
            </>}
          </dl>
          {sensor.type === "WATER_LEVEL" && <FarmerHistory sensorId={sensor.id} />}
        </div>
      )}
    </article>
  );
}

function HistoryPicker({ sensors }: { sensors: Sensor[] }) {
  const [selected, setSelected] = useState(sensors[0].id);
  const sensor = sensors.find(({ id }) => id === selected) ?? sensors[0];
  return (
    <>
      <label className="mt-3 grid gap-1 font-semibold">
        Titik pemantauan
        <select className={secondary + " w-full min-w-0"} value={sensor.id} onChange={(event) => setSelected(Number(event.target.value))}>
          {sensors.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <FarmerHistory key={sensor.id} sensorId={sensor.id} />
    </>
  );
}
