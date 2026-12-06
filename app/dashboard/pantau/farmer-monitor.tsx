"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUpRight, Bell, ChevronDown, CircleAlert, Clock3, Droplet, History, House, LogOut, Power, Sprout, UserRound, Waves, WifiOff } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PumpIllustration } from "@/components/pump-illustration";
import { useNetworkOnline } from "@/components/use-network-online";
import { formatUpdatedAt, formatWaterHeight, tankFillPercent } from "../monitoring/monitor-data";
import { isSensorOnline } from "@/lib/monitoring";
import { PumpTiming, type LivePumpRuntime } from "../monitoring/pump-timing";
import type { NodeTelemetry, WaterReading } from "@/lib/monitoring";
import { updateFieldPump } from "../lahan/actions";
import { isOnline, timestamp, type Connection, type Pump } from "../monitoring/monitor-data";
import { FarmerHistory } from "./farmer-history";
import styles from "./farmer-monitor.module.css";

type Field = { id: number; name: string };
type Sensor = Pump["sensors"][number];
type PumpSettings = Pick<Pump, "id" | "automatic" | "active">;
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
  NORMAL: { label: "Air Cukup", tone: "green" },
  RENDAH: { label: "Air Rendah", tone: "amber" },
  PENUH: { label: "Batas Isi Tercapai", tone: "blue" },
};
const card = styles.card;

export function FarmerMonitor({ fields, username, fontClassName }: { fields: Field[]; username: string; fontClassName: string }) {
  const [fieldId, setFieldId] = useState(fields[0]?.id);
  const [view, setView] = useState<View>("Beranda");
  const field = fields.find(({ id }) => id === fieldId) ?? fields[0];

  function navigate(next: View) {
    setView(next);
    window.scrollTo(0, 0);
  }

  return (
    <div className={`${styles.shell} ${fontClassName}`}>
      <header className={styles.header}>
        <div className={styles.brand}><Image src="/agriconnect.svg" width={36} height={36} alt="" /> AgriConnect</div>
        <div className={styles.headerAccount}><UserRound size={17} aria-hidden="true" /><span>{username}</span></div>
      </header>
      <main className={styles.main}>
        {view === "Profil" && (
          <section className={`${card} ${styles.profile}`}>
            <div className={styles.profileIdentity}>
              <span className={styles.profileIcon}><UserRound aria-hidden="true" /></span>
              <div><h1>Profil</h1><p>{username}</p></div>
            </div>
            <form action="/api/auth/logout" method="post">
              <button className={`${styles.button} ${styles.logout}`}><LogOut size={17} aria-hidden="true" />Keluar</button>
            </form>
          </section>
        )}
        {view !== "Profil" && fields.length > 1 && (
          <label className={styles.fieldPicker}>
            Pilih lahan
            <select className={styles.select}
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
      <nav aria-label="Navigasi petani" className={styles.nav}>
        <div className={styles.navItems}>
          {navigation.map(({ view: item, icon: Icon }) => (
            <button key={item} type="button" onClick={() => navigate(item)}
              aria-current={view === item ? "page" : undefined}
              className={styles.navButton}>
              <span><Icon size={20} aria-hidden="true" /></span> {item}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

function FieldMonitor({ field, view }: { field: Field; view: View }) {
  const [pumps, setPumps] = useState<Pump[]>([]);
  const networkOnline = useNetworkOnline();
  const [streamConnection, setConnection] = useState<Connection>("loading");
  const [live, setLive] = useState<LiveData>();
  const [runtime, setRuntime] = useState<LivePumpRuntime[]>([]);
  const [lastReadings, setLastReadings] = useState(new Map<string, WaterReading>());
  const [recentStops, setRecentStops] = useState(new Map<string, number>());
  const [now, setNow] = useState(0);

  const connection = networkOnline ? streamConnection : "error";

  useEffect(() => {
    if (!networkOnline) return;
    const stream = new EventSource(`/api/monitoring/${field.id}?live=1`);
    stream.addEventListener("pump-runtime", (event: MessageEvent<string>) => setRuntime(JSON.parse(event.data)));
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
      setConnection("loading");
      setRuntime([]);
      window.clearInterval(timer);
    };
  }, [field.id, networkOnline]);

  const currentReadings = new Map(live?.readings.map((reading) => [reading.nama_sensor, reading]));
  const sensorNodes = new Map(live?.sensorNodes);
  const pumpNodes = new Map(live?.pumpNodes);
  const sensors = pumps.flatMap(({ sensors }) => sensors.map((sensor) => {
    const current = currentReadings.get(sensor.name);
    const node = sensorNodes.get(sensor.name);
    const reading = sensor.type === "WATER_LEVEL" ? current ?? lastReadings.get(sensor.name) : undefined;
    const online = sensor.active && isSensorOnline(node?.updatedAt ?? current?.updated_at ?? reading?.updated_at, now);
    return { sensor, reading, node, online };
  }));
  const water = sensors.filter(({ sensor }) => sensor.type === "WATER_LEVEL");
  const low = water.filter(({ reading, online }) => online && reading?.status === "RENDAH").length;
  const unavailable = water.filter(({ online }) => !online).length;
  const disconnected = sensors.filter(({ online }) => !online).length;
  const pumpItems = pumps.map((pump) => {
    const node = pumpNodes.get(pump.name);
    const online = connection === "ready" && node?.online !== false && isOnline(node?.updatedAt, now, 15_000);
    return { pump, online, actual: online ? node?.pumpStatus : undefined };
  });
  const running = pumpItems.filter(({ actual }) => actual === "ON").length;
  const stopped = pumpItems.some(({ pump, actual }) =>
    pump.automatic && actual === "OFF" && now - (recentStops.get(pump.name) ?? 0) < 60_000);
  const condition = !water.length || unavailable === water.length
    ? { label: water.length ? "Perangkat Tidak Terhubung" : "Kondisi Air Belum Diketahui", tone: "gray", text: water.length
      ? "Kondisi air belum dapat dipastikan." : "Belum ada data ketinggian air untuk lahan ini." }
    : low ? { label: "Membutuhkan Air", tone: "amber", text: "Lahan Anda membutuhkan pengairan." }
      : water.filter(({ online }) => online).every(({ reading }) => reading?.status === "PENUH")
        ? { ...conditions.PENUH, text: "Air telah mencapai batas berhenti isi di titik pemantauan yang terhubung." }
        : { ...conditions.NORMAL, text: "Air mencukupi di titik pemantauan yang terhubung." };

  function onPumpSaved(updated: PumpSettings) {
    setPumps((current) => current.map((pump) => pump.id === updated.id ? { ...pump, ...updated } : pump));
  }

  return (
    <>
      {view !== "Profil" && (
        <section className={view === "Beranda" ? styles.hero : styles.pageHeading}>
          <div className={styles.fieldIdentity}>
            <span><Sprout size={24} aria-hidden="true" /></span>
            <h1>{field.name}</h1>
          </div>
          {view === "Beranda" && (connection === "loading" ? <p className={styles.fieldStatus} role="status">Memuat kondisi lahan…</p> : (
            <div className={styles.fieldStatus}>
              <p className={styles.badge} data-tone={condition.tone}><Waves size={16} aria-hidden="true" />{condition.label}</p>
              <p>{condition.text}</p>
              {unavailable > 0 && unavailable < water.length && (
                <p className={styles.partial}><WifiOff size={15} aria-hidden="true" />Kondisi air di sebagian titik belum diketahui.</p>
              )}
            </div>
          ))}
          {connection === "error" && (
            <div className={styles.connectionError}>
              <p role="status">{networkOnline ? "Sambungan terputus." : "Koneksi internet tidak tersedia."}</p>
              <button type="button" className={styles.button} onClick={() => window.location.reload()}>Muat ulang halaman</button>
            </div>
          )}
        </section>
      )}
      <section hidden={view !== "Beranda" && view !== "Pompa"} className={`${styles.deviceGrid} ${styles.pumpGrid}`} aria-label="Pompa air">
        <h2 className={styles.heading}><Droplet size={19} aria-hidden="true" />Pompa air</h2>
        {connection === "loading" && !pumps.length && <p role="status">Memuat pompa…</p>}
        {connection === "ready" && !pumps.length && <p className={card}>Belum ada pompa di lahan ini.</p>}
        {pumpItems.map((item) => <PumpCard key={item.pump.id} {...item} connection={connection} onSaved={onPumpSaved}
          runtime={runtime.find(({ id }) => id === item.pump.id)} now={now} />)}
      </section>
      {view === "Beranda" && connection !== "loading" && (
        <>
          <section className={`${styles.deviceGrid} ${styles.sensorGrid}`} aria-label="Titik pemantauan">
            <h2 className={styles.heading}><Waves size={19} aria-hidden="true" />Pemantauan air</h2>
            {connection === "ready" && !sensors.length && <p className={card}>Belum ada sensor di lahan ini.</p>}
            {sensors.map((item) => <SensorCard key={item.sensor.id} {...item} />)}
          </section>
          <div className={styles.overview}>
            {((sensors.length > 0 && connection === "ready") || running > 0 || stopped) && (
              <section className={card}>
                <h2 className={styles.heading}><Bell size={19} aria-hidden="true" />Pemberitahuan</h2>
                <ul className={styles.notices}>
                  {low > 0 && <li data-tone="amber"><CircleAlert size={17} aria-hidden="true" />Air di sawah mulai berkurang.</li>}
                  {running > 0 && <li data-tone="blue"><Droplet size={17} aria-hidden="true" />Pompa sedang mengisi air.</li>}
                  {stopped && <li data-tone="gray"><Power size={17} aria-hidden="true" />Pompa telah dimatikan.</li>}
                  {water.length > 0 && !unavailable && !low && <li data-tone="green"><Waves size={17} aria-hidden="true" />Ketinggian air sudah mencukupi.</li>}
                  {disconnected > 0 && <li data-tone="gray"><WifiOff size={17} aria-hidden="true" />Ada sensor yang tidak terhubung.</li>}
                </ul>
              </section>
            )}
            {(connection === "ready" || sensors.length > 0) && (
              <section className={card}>
                <h2 className={styles.heading}>Ringkasan perangkat</h2>
                <dl className={styles.stats}>
                  {[
                    { label: "Titik pemantauan air", count: water.length, icon: Waves, tone: "blue" },
                    { label: "Titik yang membutuhkan air", count: connection === "ready" ? low : "—", icon: ArrowDown, tone: "amber" },
                    { label: "Sensor tidak terhubung", count: disconnected, icon: WifiOff, tone: "gray" },
                    { label: "Pompa yang sedang menyala", count: connection === "ready" ? running : "—", icon: Power, tone: "green" },
                  ].map(({ label, count, icon: Icon, tone }) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd><span data-tone={tone}><Icon size={17} aria-hidden="true" /></span>{count}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </div>
        </>
      )}
      {view === "Riwayat" && (
        <section className={card}>
          <Link href="/dashboard/actuator-history" className="mb-3 inline-block underline">History Pompa</Link>
          <h2 className={styles.heading}><History size={19} aria-hidden="true" />Riwayat air</h2>
          {water.length ? <HistoryPicker sensors={water.map(({ sensor }) => sensor)} /> : (
            <p className="mt-2">{connection === "loading" ? "Memuat titik pemantauan…" : connection === "error"
              ? "Riwayat dapat dibuka setelah sambungan pulih." : "Belum ada titik pemantauan air."}</p>
          )}
        </section>
      )}
    </>
  );
}

function PumpCard({ pump, online, actual, connection, onSaved, runtime, now }: {
  pump: Pump;
  online: boolean;
  actual?: "ON" | "OFF";
  connection: Connection;
  runtime?: LivePumpRuntime;
  now: number;
  onSaved: (pump: PumpSettings) => void;
}) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function save(change: { automatic: boolean } | { active: boolean }) {
    if (!navigator.onLine || connection !== "ready" || pending) return;
    setPending(true);
    setMessage("");
    try {
      const updated = await updateFieldPump(pump.id, change);
      if (updated && navigator.onLine) onSaved(updated);
      else setMessage("Tidak dapat menjalankan perintah. Silakan coba kembali.");
    } catch {
      setMessage("Tidak dapat menjalankan perintah. Silakan coba kembali.");
    } finally {
      setPending(false);
    }
  }

  return (
    <article className={card}>
      <div className={styles.pumpHeader}>
        <PumpIllustration className={styles.pumpArt} />
        <div className={styles.deviceInfo}>
          <h3>{pump.name}</h3>
          <p className={styles.connection} data-online={online}>
            {connection === "loading" ? "Memeriksa sambungan…" : online ? "Pompa terhubung" : "Pompa tidak terhubung"}
          </p>
          <p className={styles.badge} data-tone={actual === "ON" ? "green" : "gray"} aria-live="polite">
            <Power size={14} aria-hidden="true" />{actual ?? "Status Belum Diketahui"}
          </p>
        </div>
      </div>
      {connection === "ready" && <PumpTiming runtime={runtime} automatic={pump.automatic} now={now} />}
      <div role="group" aria-label={`Mode pompa ${pump.name}`} className={styles.segmented}>
        <button type="button" className={styles.button} aria-pressed={pump.automatic}
          disabled={pending || connection !== "ready"} onClick={() => { if (!pump.automatic) void save({ automatic: true }); }}>Otomatis</button>
        <button type="button" className={styles.button} aria-pressed={!pump.automatic}
          disabled={pending || connection !== "ready"} onClick={() => { if (pump.automatic) void save({ automatic: false }); }}>Manual</button>
      </div>
      {!pump.automatic && (
        <div role="group" aria-label={`Perintah manual ${pump.name}`} className={styles.commands}>
          <button type="button" className={`${styles.button} ${styles.turnOn}`} aria-pressed={pump.active}
            disabled={pending || connection !== "ready"} onClick={() => { if (!pump.active) void save({ active: true }); }}>Nyalakan (ON)</button>
          <button type="button" className={`${styles.button} ${styles.turnOff}`} aria-pressed={!pump.active}
            disabled={pending || connection !== "ready"} onClick={() => { if (pump.active) void save({ active: false }); }}>Matikan (OFF)</button>
        </div>
      )}
      <p role="status" className={styles.feedback}>
        {pending ? "Menyimpan…" : connection === "ready" ? message : ""}
      </p>
    </article>
  );
}

function SensorCard({ sensor, reading, node, online }: {
  sensor: Sensor; reading?: WaterReading; node?: NodeTelemetry; online: boolean;
}) {
  const [details, setDetails] = useState(false);
  const condition = reading ? conditions[reading.status] : undefined;
  const height = formatWaterHeight(reading?.tinggi_air_cm);
  const fill = tankFillPercent(reading?.tinggi_air_cm, reading?.tinggi_tangki_cm);
  return (
    <article className={card}>
      <div className={styles.sensorHeader}>
        <span><Waves size={19} aria-hidden="true" /></span>
        <div className={styles.deviceInfo}>
          <h3>{sensor.name}</h3>
          <p className={styles.connection} data-online={online}>{online ? "ONLINE" : "OFFLINE"}</p>
        </div>
      </div>
      {sensor.type === "WATER_LEVEL" && (
        <div className={styles.measurement}>
          <div>
            {height ? <p className={styles.level}>{height}</p>
              : <p className={styles.noReading}>Tinggi air belum tersedia</p>}
            {online && condition && <p className={styles.badge} data-tone={condition.tone}>{condition.label}</p>}
            {!online && reading && <p className={styles.badge} data-tone="gray">Data Terakhir</p>}
          </div>
          {fill !== undefined && <div aria-hidden="true" className={styles.gauge} data-online={online}>
            {fill > 0 && <div className={styles.water} style={{ height: `${fill}%` }}>
              <svg viewBox="0 0 84 14" preserveAspectRatio="none">
                <path d="M0 7 Q 10 1 21 7 T 42 7 T 63 7 T 84 7 V14 H0Z" fill="currentColor" />
              </svg>
            </div>}
          </div>}
        </div>
      )}
      <p className={styles.updated}><Clock3 size={15} aria-hidden="true" />{formatUpdatedAt(node?.updatedAt ?? reading?.updated_at)}</p>
      <button type="button" className={`${styles.button} ${styles.detailsButton}`} aria-expanded={details}
        onClick={() => setDetails(!details)}>{details ? "Tutup Detail" : "Lihat Detail"}
        {details ? <ChevronDown size={17} aria-hidden="true" /> : <ArrowUpRight size={17} aria-hidden="true" />}
      </button>
      {details && (
        <div className={styles.details}>
          <dl>
            <div><dt className="font-semibold">Baterai panel surya</dt><dd>{node?.batteryPercent !== undefined ? `${Math.round(node.batteryPercent)}%` : "Belum tersedia"}</dd></div>
            <div><dt className="font-semibold">Kekuatan sinyal</dt><dd>{node?.rssi === undefined ? "Belum tersedia" : node.rssi >= -67 ? "Kuat" : node.rssi >= -80 ? "Sedang" : "Lemah"}</dd></div>
            {sensor.type === "WATER_LEVEL" && <>
              <div><dt className="font-semibold">Batas mulai isi air</dt><dd>{formatWaterHeight(reading?.batas_on) ?? "Belum tersedia"}</dd></div>
              <div><dt className="font-semibold">Batas berhenti isi air</dt><dd>{formatWaterHeight(reading?.batas_off) ?? "Belum tersedia"}</dd></div>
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
      <label className={styles.filter}>
        Titik pemantauan
        <select className={styles.select} value={sensor.id} onChange={(event) => setSelected(Number(event.target.value))}>
          {sensors.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <FarmerHistory key={sensor.id} sensorId={sensor.id} />
    </>
  );
}
