import { applicationDefault } from "firebase-admin/app";
import { deviceName } from "@/lib/irrigation";
import { firebaseConfig } from "@/lib/firebase-config";
import { firebaseDeviceKey, readPump, type PumpReading } from "@/lib/monitoring";

function pumpTelemetryUrl(name: string) {
  const databaseUrl = process.env.FIREBASE_DATABASE_URL || firebaseConfig.databaseURL;
  return `${databaseUrl.replace(/\/$/, "")}/monitoring_pompa/${encodeURIComponent(name)}.json`;
}

export async function readPumpStatuses(pumps: {
  name: string;
  sensors: { name: string; firebasePath: string; type: string }[];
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
    const reading = readPump(name, await response.json(), new Set(sensors.filter(sensor => sensor.type === "WATER_LEVEL").map(deviceName)));
    if (!reading) return;
    const updatedAt = reading.updated_at ?? 0;
    const timestamp = updatedAt < 1e12 ? updatedAt * 1000 : updatedAt;
    readings.set(name, { ...reading, stale: timestamp < Date.now() - 15_000 });
  }));
  return readings;
}
