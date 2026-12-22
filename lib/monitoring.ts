type PowerStatus = "ON" | "OFF";

const sensorOfflineAfterMs = 30 * 60_000;

export function isSensorOnline(updatedAt: number | undefined, now: number) {
  if (!Number.isSafeInteger(updatedAt) || updatedAt === undefined || updatedAt < 1e9) return false;
  const time = updatedAt < 1e12 ? updatedAt * 1000 : updatedAt;
  return time - now <= 5000 && now - time < sensorOfflineAfterMs;
}

export type NodeTelemetry = {
  batteryPercent?: number;
  batteryVoltage?: number;
  rssi?: number;
  online?: boolean;
  updatedAt?: number;
  pumpStatus?: PowerStatus;
};

export type WaterReading = {
  nama_sensor: string;
  jarak_permukaan_cm?: number;
  koreksi_cm?: number;
  level_persen?: number;
  batas_unit?: string;
  jarak_cm: number;
  tinggi_air_cm: number;
  tinggi_tangki_cm?: number;
  status: "NORMAL" | "RENDAH" | "PENUH";
  status_pompa?: PowerStatus;
  batas_on?: number;
  batas_off?: number;
  updated_at?: number;
  uptime_ms: number;
};

export type PumpReading = {
  nama_pompa: string;
  status_pompa: PowerStatus;
  jumlah_sensor?: number;
  sensor_on?: number;
  sensor_off?: number;
  level_minimum?: number;
  level_maksimum?: number;
  batas_on?: number;
  batas_off?: number;
  kondisi?: string;
  mode?: string;
  updated_at?: number;
  uptime_ms?: number;
  status_sensor: Record<string, PowerStatus>;
};

export function firebaseDeviceKey(name: string) {
  return name.length > 0 && Buffer.byteLength(name, "utf8") <= 768 &&
    !/[.#$\[\]\/]/u.test(name) &&
    Array.from(name).every((character) => character.charCodeAt(0) >= 32 && character.charCodeAt(0) !== 127);
}

function record(value: unknown): Record<string, unknown> | undefined {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
}

function number(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
}

export function readNodeTelemetry(value: unknown): NodeTelemetry | undefined {
  const data = record(value);
  if (!data) return;
  const percent = number(data.baterai_persen ?? data.battery_percent);
  const voltage = number(data.baterai_volt ?? data.battery_voltage);
  const rssi = number(data.rssi_dbm ?? data.rssi);
  return {
    batteryPercent: percent !== undefined && percent >= 0 && percent <= 100 ? percent : undefined,
    batteryVoltage: voltage !== undefined && voltage >= 0 ? voltage : undefined,
    rssi: rssi !== undefined && rssi < 0 ? rssi : undefined,
    online: data.offline === true || data.status === "OFFLINE" ? false :
      typeof data.online === "boolean" ? data.online : undefined,
    updatedAt: number(data.updated_at),
    pumpStatus: power(data.status_pompa),
  };
}

function power(value: unknown): PowerStatus | undefined {
  if (typeof value === "string") value = value.trim().toUpperCase();
  if (value === "ON" || value === "OFF") return value;
}

export function readPumpDemand(value: unknown) {
  return power(record(value)?.status_pompa);
}

export function readWaterThresholds(data: Record<string, unknown>) {
  if (data.batas_unit !== "cm") return {};
  const on = number(data.batas_on);
  const off = number(data.batas_off);
  return {
    batas_on: on !== undefined && on >= 0 ? on : undefined,
    batas_off: off !== undefined && off >= 0 ? off : undefined,
  };
}

export function readWater(name: string, value: unknown): WaterReading | undefined {
  const data = record(value);
  if (!data || data.nama_sensor !== name || name === "esp32_01") return;

  const distance = number(data.jarak_cm);
  const height = number(data.tinggi_air_cm);
  const uptime = number(data.uptime_ms);
  const status = data.status;
  if (distance === undefined || height === undefined ||
      uptime === undefined || uptime < 0 || (status !== "NORMAL" && status !== "RENDAH" && status !== "PENUH")) return;

  return {
    nama_sensor: name,
    jarak_permukaan_cm: number(data.jarak_permukaan_cm),
    koreksi_cm: number(data.koreksi_cm),
    level_persen: number(data.level_persen),
    batas_unit: data.batas_unit === "cm" ? "cm" : undefined,
    jarak_cm: distance,
    tinggi_air_cm: height,
    tinggi_tangki_cm: number(data.tinggi_tangki_cm),
    status,
    status_pompa: power(data.status_pompa),
    ...readWaterThresholds(data),
    updated_at: number(data.updated_at),
    uptime_ms: uptime,
  };
}

export function readPump(name: string, value: unknown, sensorNames: ReadonlySet<string>): PumpReading | undefined {
  const data = record(value);
  if (!data || data.nama_pompa !== name) return;
  const status = power(data.status_pompa);
  if (!status) return;

  const sensorStates = record(data.status_sensor);
  const statuses = Object.entries(sensorStates ?? {}).flatMap(([sensor, value]) => {
    const state = power(value);
    return sensorNames.has(sensor) && state ? [[sensor, state] as const] : [];
  });

  return {
    nama_pompa: name,
    status_pompa: status,
    jumlah_sensor: number(data.jumlah_sensor),
    sensor_on: number(data.sensor_on),
    sensor_off: number(data.sensor_off),
    level_minimum: data.level_unit !== "cm" ? number(data.level_minimum) : undefined,
    level_maksimum: data.level_unit !== "cm" ? number(data.level_maksimum) : undefined,
    ...readWaterThresholds(data),
    kondisi: typeof data.kondisi === "string" ? data.kondisi : undefined,
    mode: typeof data.mode === "string" ? data.mode : undefined,
    updated_at: number(data.updated_at),
    uptime_ms: number(data.uptime_ms),
    status_sensor: Object.fromEntries(statuses),
  };
}
