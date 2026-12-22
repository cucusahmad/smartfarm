import { isSensorOnline, readPumpDemand } from "./monitoring.ts";

export type Irrigation = {
  jarak_permukaan_cm: number | null;
  koreksi_cm: number;
  batas_on: number;
  batas_off: number;
  batas_unit: string;
};

export function deviceName(sensor: { name: string; firebasePath: string }) {
  return /^\/monitoring_air\/([^/]+)$/.exec(sensor.firebasePath)?.[1] ?? sensor.name;
}

// A02YYUW firmware accepts 30–4500 mm.
function inRange(value: unknown): value is number {
  return typeof value === "number" && value >= 3 && value <= 450;
}

export function effectiveDistance(config: Irrigation) {
  const { jarak_permukaan_cm: ground, koreksi_cm, batas_on, batas_off, batas_unit } = config;
  if (!inRange(ground) || ![koreksi_cm, batas_on, batas_off].every(Number.isFinite)) return;
  const depth = ground + koreksi_cm;
  if (batas_unit === "cm" && inRange(depth) && batas_on >= 0 && batas_on < batas_off &&
      batas_off + 3 <= depth) return depth;
}

export function sourceTime(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1e9
    ? value < 1e12 ? value * 1000 : value : 0;
}

export function processWater(name: string, raw: unknown, config: Irrigation,
  previous: "ON" | "OFF" | null, now: number) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return;
  const data = raw as Record<string, unknown>;
  const { updated_at, uptime_ms, jarak_cm } = data;
  if (typeof updated_at !== "number" || !isSensorOnline(updated_at, now) ||
      data.sensor_valid === false || data.online === false || data.offline === true ||
      ["INVALID", "OFFLINE"].includes(String(data.status).toUpperCase())) return;
  if (config.jarak_permukaan_cm === null) {
    const status_pompa = readPumpDemand(data);
    if (!status_pompa || (data.nama_sensor !== undefined && data.nama_sensor !== name) ||
        (jarak_cm !== undefined && !inRange(jarak_cm)) ||
        (data.tinggi_air_cm !== undefined && !(typeof data.tinggi_air_cm === "number" &&
          Number.isFinite(data.tinggi_air_cm) && data.tinggi_air_cm >= 0))) return;
    return { ...data, nama_sensor: name, updated_at, status_pompa };
  }
  const depth = effectiveDistance(config);
  if (!depth || data.nama_sensor !== name || !inRange(jarak_cm) ||
      typeof uptime_ms !== "number" || !Number.isSafeInteger(uptime_ms) || uptime_ms < 0) return;
  const { jarak_permukaan_cm, koreksi_cm, batas_on, batas_off } = config;
  const height = Math.max(0, Number((depth - jarak_cm).toPrecision(14)));
  const status = height <= batas_on ? "RENDAH" : height >= batas_off ? "PENUH" : "NORMAL";
  const status_pompa: "ON" | "OFF" = status === "RENDAH" ? "ON" : status === "PENUH" ? "OFF" : previous ?? "OFF";
  return {
    nama_sensor: name, jarak_cm, jarak_permukaan_cm, koreksi_cm, tinggi_tangki_cm: depth,
    tinggi_air_cm: height, level_persen: height / depth * 100, batas_on, batas_off,
    batas_unit: "cm", status, status_pompa, updated_at, uptime_ms,
  };
}
