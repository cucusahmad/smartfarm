import { applicationDefault } from "firebase-admin/app";
import { firebaseConfig } from "@/lib/firebase-config";
import { firebaseDeviceKey, readPump, type PumpReading } from "@/lib/monitoring";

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
      `${process.env.FIREBASE_DATABASE_URL || firebaseConfig.databaseURL}/monitoring_pompa/${encodeURIComponent(name)}.json`,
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
