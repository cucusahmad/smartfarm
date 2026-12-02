import { ServerValue, type Database } from "firebase-admin/database";
import { db } from "../lib/db.ts";
import { firebaseDeviceKey, readPumpDemand } from "../lib/monitoring.ts";

const futureToleranceMs = 5000;

type SensorState = {
  name: string;
  status?: "ON" | "OFF";
  level?: number;
  reason?: string;
};

function finiteNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function evaluateSensor(name: string, value: unknown, intervalMs: number, now: number): SensorState {
  if (value == null) return { name, reason: "data Firebase hilang" };
  if (typeof value !== "object" || Array.isArray(value)) return { name, reason: "payload tidak valid" };

  const data = value as Record<string, unknown>;
  const status = readPumpDemand(data);
  if (!status || (data.nama_sensor !== undefined && data.nama_sensor !== name) ||
      data.sensor_valid === false || data.online === false || data.offline === true ||
      (typeof data.status === "string" && ["INVALID", "OFFLINE"].includes(data.status.toUpperCase()))) {
    return { name, reason: "identitas, status pompa, atau koneksi sensor tidak valid" };
  }

  const updated = finiteNumber(data.updated_at);
  if (updated === undefined || !Number.isSafeInteger(updated) || updated < 1e9) {
    return { name, reason: "updated_at tidak valid" };
  }
  const timestamp = updated < 1e12 ? updated * 1000 : updated;
  if (timestamp - now > futureToleranceMs) return { name, reason: "updated_at berada di masa depan" };

  if (now - timestamp >= 2 * intervalMs) return { name, reason: "data sensor kedaluwarsa" };

  const level = finiteNumber(data.level_persen);
  return { name, status, level: level !== undefined && level >= 0 && level <= 100 ? level : undefined };
}

function countNames(devices: { name: string }[]) {
  const counts = new Map<string, number>();
  for (const { name } of devices) counts.set(name, (counts.get(name) ?? 0) + 1);
  return counts;
}

export async function syncPumpStatuses(database: Database, canWrite: () => boolean) {
  const pumps = await db.fieldPump.findMany({
    select: {
      name: true,
      field: { select: { name: true } },
      sensors: { select: { name: true, active: true, reportingIntervalMs: true } },
    },
  });
  const pumpNames = countNames(pumps);
  const sensorNames = countNames(pumps.flatMap(({ sensors }) => sensors));

  await Promise.all(pumps.map(async ({ name, field, sensors }) => {
    const path = `/monitoring_pompa/${name}`;
    const context = { pompa: name, lahan: field.name, path, sensor: sensors.map((sensor) => sensor.name) };
    if (!firebaseDeviceKey(name) || pumpNames.get(name) !== 1) {
      console.error("Penulisan pompa dilewati", { ...context, alasan: "Nama pompa tidak valid atau dipakai lebih dari sekali" });
      return;
    }

    const states = await Promise.all(sensors.map(async (sensor): Promise<SensorState> => {
      const { name } = sensor;
      if (!sensor.active) return { name, reason: "sensor dinonaktifkan" };
      if (!firebaseDeviceKey(name) || sensorNames.get(name) !== 1) {
        return { name, reason: "nama sensor tidak valid atau dipakai lebih dari sekali" };
      }
      try {
        const snapshot = await database.ref(`/monitoring_air/${name}`).get();
        return evaluateSensor(name, snapshot.val(), sensor.reportingIntervalMs, Date.now());
      } catch {
        return { name, reason: "pembacaan Firebase gagal" };
      }
    }));

    const on = states.filter(({ status }) => status === "ON").length;
    const off = states.filter(({ status }) => status === "OFF").length;
    const reasons = states.flatMap(({ name, reason }) => reason ? [`${name}: ${reason}`] : []);
    if (!states.length) reasons.push("tidak ada sensor terkait");
    const status = reasons.length === 0 && on > 0 ? "ON" : "OFF";
    const levels = states.flatMap(({ level }) => level === undefined ? [] : [level]);
    const details = {
      ...context, status_sensor: states, sensor_on: on, sensor_off: off, keputusan: status, fail_safe: reasons,
    };
    const ref = database.ref(path);
    try {
      if (!canWrite()) {
        console.warn("Penulisan pompa dilewati karena Firebase tidak terhubung atau worker berhenti", details);
        return;
      }
      // Existing pump-level thresholds are metadata. Retain only these configuration fields.
      const previous = await ref.get().then((snapshot) => snapshot.val(), () => null);
      const batasOn = finiteNumber(previous?.batas_on);
      const batasOff = finiteNumber(previous?.batas_off);
      if (!canWrite()) {
        console.warn("Penulisan pompa dilewati karena Firebase tidak terhubung atau worker berhenti", details);
        return;
      }
      await ref.set({
        nama_pompa: name,
        status_pompa: status,
        jumlah_sensor: states.length,
        sensor_on: on,
        sensor_off: off,
        mode: "AUTO",
        kondisi: reasons.length ? "FAIL_SAFE" : "NORMAL",
        status_sensor: Object.fromEntries(states.flatMap(({ name, status }) => status ? [[name, status]] : [])),
        ...(levels.length ? { level_minimum: Math.min(...levels), level_maksimum: Math.max(...levels) } : {}),
        ...(batasOn !== undefined ? { batas_on: batasOn } : {}),
        ...(batasOff !== undefined ? { batas_off: batasOff } : {}),
        uptime_ms: Math.floor(process.uptime() * 1000),
        updated_at: ServerValue.TIMESTAMP,
      });
      console.info("Penulisan pompa berhasil", details);
    } catch (error) {
      console.error("Penulisan pompa gagal", { ...details, error: error instanceof Error ? error.name : "UnknownError" });
    }
  }));
}
