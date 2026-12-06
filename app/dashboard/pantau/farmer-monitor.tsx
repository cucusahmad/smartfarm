"use client";

import { useEffect, useId, useState } from "react";
import { ArrowDown, ArrowUpRight, Bell, ChevronDown, CircleAlert, Clock3, Droplet, History, House, LogOut, Power, Sprout, UserRound, Waves, WifiOff } from "lucide-react";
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
  PENUH: { label: "Air Penuh", tone: "blue" },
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
        <div className={styles.brand}><span><Sprout size={22} aria-hidden="true" /></span> SmartFarm</div>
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
        ? { ...conditions.PENUH, text: "Air penuh di titik pemantauan yang terhubung." }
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
              <p role="status">Sambungan terputus.</p>
              <button type="button" className={styles.button} onClick={() => window.location.reload()}>Muat ulang halaman</button>
            </div>
          )}
        </section>
      )}
      <section hidden={view !== "Beranda" && view !== "Pompa"} className={`${styles.deviceGrid} ${styles.pumpGrid}`} aria-label="Pompa air">
        <h2 className={styles.heading}><Droplet size={19} aria-hidden="true" />Pompa air</h2>
        {connection === "loading" && !pumps.length && <p role="status">Memuat pompa…</p>}
        {connection === "ready" && !pumps.length && <p className={card}>Belum ada pompa di lahan ini.</p>}
        {pumpItems.map((item) => <PumpCard key={item.pump.id} {...item} connection={connection} onSaved={onPumpSaved} />)}
      </section>
      {view === "Beranda" && connection !== "loading" && (
        <>
          <section className={`${styles.deviceGrid} ${styles.sensorGrid}`} aria-label="Titik pemantauan">
            <h2 className={styles.heading}><Waves size={19} aria-hidden="true" />Pemantauan air</h2>
            {connection === "ready" && !sensors.length && <p className={card}>Belum ada sensor di lahan ini.</p>}
            {sensors.map((item) => <SensorCard key={item.sensor.id} {...item} now={now} />)}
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

function PumpCard({ pump, online, actual, connection, onSaved }: {
  pump: Pump;
  online: boolean;
  actual?: "ON" | "OFF";
  connection: Connection;
  onSaved: (pump: PumpSettings) => void;
}) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function save(change: { automatic: boolean } | { active: boolean }) {
    setPending(true);
    setMessage("");
    try {
      const updated = await updateFieldPump(pump.id, change);
      if (updated) onSaved(updated);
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
        <PumpIllustration />
        <div className={styles.deviceInfo}>
          <h3>{pump.name}</h3>
          <p className={styles.connection} data-online={online}>
            {connection === "loading" ? "Memeriksa sambungan…" : online ? "Pompa terhubung" : "Pompa tidak terhubung"}
          </p>
          <p className={styles.badge} data-tone={actual === "ON" ? "green" : "gray"} aria-live="polite">
            <Power size={14} aria-hidden="true" />{actual === "ON" ? "Menyala" : actual === "OFF" ? "Mati" : "Status Belum Diketahui"}
          </p>
        </div>
      </div>
      <div role="group" aria-label={`Mode pompa ${pump.name}`} className={styles.segmented}>
        <button type="button" className={styles.button} aria-pressed={pump.automatic}
          disabled={pending} onClick={() => { if (!pump.automatic) void save({ automatic: true }); }}>Otomatis</button>
        <button type="button" className={styles.button} aria-pressed={!pump.automatic}
          disabled={pending} onClick={() => { if (pump.automatic) void save({ automatic: false }); }}>Manual</button>
      </div>
      {!pump.automatic && (
        <div role="group" aria-label={`Perintah manual ${pump.name}`} className={styles.commands}>
          <button type="button" className={`${styles.button} ${styles.turnOn}`} aria-pressed={pump.active}
            disabled={pending} onClick={() => { if (!pump.active) void save({ active: true }); }}>Nyalakan (ON)</button>
          <button type="button" className={`${styles.button} ${styles.turnOff}`} aria-pressed={!pump.active}
            disabled={pending} onClick={() => { if (pump.active) void save({ active: false }); }}>Matikan (OFF)</button>
        </div>
      )}
      <p role="status" className={styles.feedback}>
        {pending ? "Menyimpan…" : message}
      </p>
    </article>
  );
}

function PumpIllustration() {
  const id = useId();
  return (
    <svg className={styles.pumpArt} viewBox="0 0 144 112" aria-hidden="true">
      <defs>
        <linearGradient id={id + "-motor"} x2="0" y2="1">
          <stop stopColor="#43A27F" />
          <stop offset="1" stopColor="#145442" />
        </linearGradient>
        <linearGradient id={id + "-housing"} x2="1" y2="1">
          <stop stopColor="#7AC4B4" />
          <stop offset=".56" stopColor="#347E72" />
          <stop offset="1" stopColor="#164C47" />
        </linearGradient>
      </defs>
      <ellipse cx="73" cy="95" rx="54" ry="6" fill="#16352A" opacity=".1" />
      <path d="M34 81h13l-3 10H28zm49 0h16l5 10H80z" fill="#244B45" />
      <rect x="22" y="89" width="89" height="6" rx="3" fill="#28534A" />
      <path d="M80 49V29a9 9 0 0 1 9-9h21v14H96v15" fill="#589B91" stroke="#326C65" strokeWidth="2" />
      <rect x="108" y="17" width="7" height="20" rx="2" fill="#2C6E65" />
      <rect x="33" y="43" width="29" height="10" rx="3" fill="#204E42" />
      <rect x="17" y="51" width="66" height="32" rx="14" fill={`url(#${id}-motor)`} />
      <path d="M22 58h47m-49 6h49m-49 6h49m-46 6h46" stroke="#B5E3CE" strokeOpacity=".55" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M96 59h29v16H96z" fill="#6AAC9F" stroke="#34776D" strokeWidth="2" />
      <rect x="123" y="56" width="6" height="22" rx="2" fill="#2D6B63" />
      <circle cx="83" cy="67" r="24" fill={`url(#${id}-housing)`} />
      <circle cx="83" cy="67" r="17" fill="#2B6D65" stroke="#A6D9CB" />
      <circle cx="83" cy="67" r="12" fill="#195C53" />
      <path d="M83 59c-2 4-5 6-5 9a5 5 0 0 0 10 0c0-3-3-5-5-9Z" fill="#DBF4EC" />
      <path d="M83 46v1m0 40v1M62 67h1m40 0h1" stroke="#D1EFE4" strokeWidth="2" strokeLinecap="round" />
    </svg>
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
  const condition = reading ? conditions[reading.status] : undefined;
  return (
    <article className={card}>
      <div className={styles.sensorHeader}>
        <span><Waves size={19} aria-hidden="true" /></span>
        <div className={styles.deviceInfo}>
          <h3>{sensor.name}</h3>
          <p className={styles.connection} data-online={online}>{online ? "Sensor terhubung" : "Sensor tidak terhubung"}</p>
        </div>
      </div>
      {sensor.type === "WATER_LEVEL" && (
        <div className={styles.measurement}>
          <div>
            {reading ? <p className={styles.level}>{Math.round(reading.tinggi_air_cm)} <span>cm</span></p>
              : <p className={styles.noReading}>Tinggi air belum tersedia</p>}
            {online && condition && <p className={styles.badge} data-tone={condition.tone}>{condition.label}</p>}
            {!online && reading && <p className={styles.badge} data-tone="gray">Data Terakhir</p>}
          </div>
          <div aria-hidden="true" className={styles.gauge} data-online={online}>
            {reading && reading.level_persen > 0 && <div className={styles.water} style={{ height: `${reading.level_persen}%` }}>
              <svg viewBox="0 0 84 14" preserveAspectRatio="none">
                <path d="M0 7 Q 10 1 21 7 T 42 7 T 63 7 T 84 7 V14 H0Z" fill="currentColor" />
              </svg>
            </div>}
          </div>
        </div>
      )}
      <p className={styles.updated}><Clock3 size={15} aria-hidden="true" />{relativeTime(reading?.updated_at ?? node?.updatedAt, now)}</p>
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
