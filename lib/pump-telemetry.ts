import { applicationDefault } from "firebase-admin/app";
import { firebaseConfig } from "@/lib/firebase-config";
import { firebaseDeviceKey, readPump, type PumpReading } from "@/lib/monitoring";

function pumpTelemetryUrl(name: string) {
  const databaseUrl = process.env.FIREBASE_DATABASE_URL || firebaseConfig.databaseURL;
  return `${databaseUrl.replace(/\/$/, "")}/monitoring_pompa/${encodeURIComponent(name)}.json`;
}

export async function initializePumpTelemetry(name: string) {
  const { access_token } = await applicationDefault().getAccessToken();
  const response = await fetch(pumpTelemetryUrl(name), {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${access_token}`,
      "Content-Type": "application/json",
      "If-Match": "null_etag",
    },
    body: JSON.stringify({
      batas_off: null,
      batas_on: null,
      jumlah_sensor: null,
      kondisi: "",
      level_maksimum: null,
      level_minimum: null,
      mode: "",
      nama_pompa: name,
      sensor_off: null,
      sensor_on: null,
      status_pompa: "",
      status_sensor: {},
      updated_at: null,
      uptime_ms: null,
    }),
    signal: AbortSignal.timeout(8000),
  });
  await response.body?.cancel();
  // Firebase returns 412 when the node already exists.
  if (!response.ok && response.status !== 412) {
    throw new Error(`Firebase pump initialization failed (HTTP ${response.status})`);
  }
}

export async function readPumpStatuses(pumps: {
  name: string;
  sensors: { name: string }[];
}[]) {
  const readings = new Map<string, PumpReading & { stale: boolean }>();
  const registered = pumps.filter(({ name }) => firebaseDeviceKey(name));
  if (!registered.length) return readings;

  const token = await applicationDefault().getAccessToken().catch(() => undefined);
  if (!token) return readings;

  await Promise.allSettled(registered.map(async ({ name, sensors }) => {
    const response = await fetch(
      pumpTelemetryUrl(name),
      {
        headers: { Authorization: `Bearer ${token.access_token}` },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!response.ok) return;
    const reading = readPump(name, await response.json(), new Set(sensors.map((sensor) => sensor.name)));
    if (!reading) return;
    const updatedAt = reading.updated_at ?? 0;
    const timestamp = updatedAt < 1e12 ? updatedAt * 1000 : updatedAt;
    readings.set(name, { ...reading, stale: timestamp < Date.now() - 15_000 });
  }));
  return readings;
}
