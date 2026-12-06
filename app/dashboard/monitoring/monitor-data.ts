import type { PumpReading, WaterReading } from "@/lib/monitoring";
import type { sensorTypes } from "../lahan/sensor-types";

export type Pump = {
  id: number;
  name: string;
  active: boolean;
  automatic: boolean;
  sensors: { id: number; name: string; type: keyof typeof sensorTypes; active: boolean; reportingIntervalMs: number }[];
};

export type Reading = WaterReading & { receivedAt: number };
export type Connection = "loading" | "ready" | "error";

const dateTime = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Jakarta",
});

export function timestamp(value?: number) {
  if (value === undefined || !Number.isFinite(value) || value < 1e9 || value > 8.64e15) return 0;
  return value < 1e12 ? value * 1000 : value;
}

export function isOnline(value: number | undefined, now: number, offlineAfterMs: number) {
  const time = timestamp(value);
  return time > 0 && time - now <= 5000 && now - time < offlineAfterMs;
}

export function formatUpdatedAt(value?: number) {
  const time = timestamp(value);
  return time ? dateTime.format(time) + " WIB" : "—";
}

export function latestReadings<T extends PumpReading | WaterReading>(
  previous: Map<string, T>,
  items: T[],
  keyOf: (item: T) => string,
) {
  const next = new Map(items.map((item) => {
    const key = keyOf(item);
    const existing = previous.get(key);
    return [key, existing && JSON.stringify(existing) === JSON.stringify(item) ? existing : item];
  }));
  return previous.size === next.size && [...next].every(([key, item]) => previous.get(key) === item)
    ? previous : next;
}

const waterHeightFormat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

export function formatWaterHeight(height?: number) {
  if (height === undefined || height < 0 || !Number.isFinite(height)) return;
  return waterHeightFormat.format(height) + " cm";
}

export function tankFillPercent(height?: number, tankHeight?: number) {
  if (height === undefined || height < 0 || tankHeight === undefined || tankHeight <= 0) return;
  return Math.min(100, height / tankHeight * 100);
}
