import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getDatabase } from "firebase-admin/database";
import { db } from "@/lib/db";
import { firebaseConfig } from "@/lib/firebase-config";
import { fieldScope, requireUser } from "@/lib/session";
import { firebaseDeviceKey, isSensorOnline, readNodeTelemetry, readPump, readWater } from "@/lib/monitoring";
import { isOnline } from "./monitoring/monitor-data";
import { Dashboard } from "./dashboard";

export const instant = false;

// Only read paths derived from the user's scoped inventory.
async function snapshots(paths: Set<string>) {
  const values = new Map<string, unknown>();
  if (!paths.size) return { data: values, now: Date.now() };
  try {
    const name = "live-monitor";
    const app = getApps().find(a => a.name === name) ?? initializeApp({
      credential: applicationDefault(),
      databaseURL: process.env.FIREBASE_DATABASE_URL || firebaseConfig.databaseURL,
    }, name);
    const database = getDatabase(app);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reads = Array.from(paths, async path => {
      const snapshot = await database.ref(path).get();
      values.set(path, snapshot.val());
    });
    await Promise.race([
      Promise.allSettled(reads),
      new Promise(resolve => { timer = setTimeout(resolve, 5000); }),
    ]);
    clearTimeout(timer);
  } catch {
    console.warn("Telemetri dashboard tidak tersedia");
  }
  return { data: values, now: Date.now() };
}

export default async function DashboardPage() {
  const user = await requireUser();
  const fields = await db.farmField.findMany({
    where: fieldScope(user),
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: {
      id: true, name: true, address: true, area: true,
      pumps: { select: {
        name: true, active: true,
        sensors: { select: { name: true, type: true, active: true, latestReading: true } },
      } },
    },
  });
  const paths = new Set<string>();
  for (const { pumps } of fields) for (const pump of pumps) {
    if (firebaseDeviceKey(pump.name)) paths.add("monitoring_pompa/" + pump.name);
    for (const sensor of pump.sensors) {
      if (sensor.type !== "WATER_LEVEL" && firebaseDeviceKey(sensor.name) && sensor.name !== "esp32_01")
        paths.add("monitoring_sensor/" + sensor.name);
    }
  }
  const { data, now } = await snapshots(paths);

  const rows = fields.map(({ id, name, address, area, pumps }) => {
    let online = 0, needs = 0, on = 0, off = 0, sensors = 0;
    let check = !pumps.length;
    for (const pump of pumps) {
      const command = readPump(pump.name, data.get("monitoring_pompa/" + pump.name), new Set());
      if (command && isOnline(command.updated_at, now, 15000)) {
        if (command.status_pompa === "ON") on++;
        else off++;
      } else check = true;
      if (!pump.active || !pump.sensors.some(s => s.type === "WATER_LEVEL")) check = true;
      for (const sensor of pump.sensors) {
        sensors++;
        const water = sensor.type === "WATER_LEVEL";
        const raw = water ? sensor.latestReading : data.get("monitoring_sensor/" + sensor.name);
        const node = readNodeTelemetry(raw);
        if (!sensor.active || node?.online === false || !isSensorOnline(node?.updatedAt, now)) {
          check = true;
          continue;
        }
        online++;
        if (!water) continue;
        const reading = raw && typeof raw === "object" ? readWater(sensor.name, { ...raw, nama_sensor: sensor.name }) : undefined;
        if (!reading || !reading.status_pompa || reading.jarak_cm < 0 || reading.tinggi_air_cm < 0) check = true;
        else if (reading.status_pompa === "ON") needs++;
      }
    }
    return { id, name, address, area: area.toNumber(), sensors, online, needs, pumps: pumps.length, on, off,
      condition: check ? "check" as const : needs ? "dry" as const : "ok" as const };
  });
  return <Dashboard fields={rows} farmer={user.role === "PETANI"} />;
}
