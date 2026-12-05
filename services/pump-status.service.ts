import { ServerValue, type Database } from "firebase-admin/database";
import { db } from "../lib/db.ts";
import { firebaseDeviceKey, readNodeTelemetry, readPumpDemand } from "../lib/monitoring.ts";
import { measurementKeys } from "../lib/sensor-logging-policy.ts";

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
      id: true,
      name: true,
      power: true,
      powerUnit: true,
      flowRate: true,
      field: { select: { id: true, name: true, address: true } },
      sensors: { where: { type: { not: "WATER_FLOW" } }, select: { name: true, active: true, reportingIntervalMs: true } },
    },
  });
  const pumpNames = countNames(pumps);
  const sensorNames = countNames(pumps.flatMap(({ sensors }) => sensors));

  await Promise.all(pumps.map(async ({ id, name, power, powerUnit, flowRate, field, sensors }) => {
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
    const levels = states.flatMap(({ level }) => level === undefined ? [] : [level]);
    const details = {
      ...context, status_sensor: states, sensor_on: on, sensor_off: off,
      masalah_sensor: reasons,
    };
    const ref = database.ref(path);
    try {
      if (!canWrite()) {
        console.warn("Penulisan pompa dilewati karena Firebase tidak terhubung atau worker berhenti", details);
        return;
      }
      const previous = await ref.get().then((snapshot) => snapshot.val(), () => null);
      // Read dashboard settings after telemetry so a mode change during collection takes effect.
      const control = await db.fieldPump.findUnique({
        where: { id, name },
        select: { active: true, automatic: true },
      });
      if (!control || !canWrite()) return;

      const { active, automatic } = control;
      const running = automatic ? reasons.length === 0 && on > 0 : active;
      const status = running ? "ON" : "OFF";
      const mode = automatic ? "AUTO" : "MANUAL";
      const condition = automatic && reasons.length ? "FAIL_SAFE" : "NORMAL";
      await ref.set({
        nama_pompa: name,
        status_pompa: status,
        mode,
        kondisi: condition,
        uptime_ms: Math.floor(process.uptime() * 1000),
        updated_at: ServerValue.TIMESTAMP,
        jumlah_sensor: sensors.length,
        sensor_on: on,
        sensor_off: off,
        status_sensor: Object.fromEntries(states.flatMap(({ name, status }) => status ? [[name, status]] : [])),
        level_minimum: levels.length ? Math.min(...levels) : null,
        level_maksimum: levels.length ? Math.max(...levels) : null,
        batas_on: finiteNumber(previous?.batas_on) ?? null,
        batas_off: finiteNumber(previous?.batas_off) ?? null,
      });
      console.info("Penulisan pompa berhasil", { ...details, keputusan: status, mode, kondisi: condition });
    } catch (error) {
      console.error("Penulisan pompa gagal", { ...details, error: error instanceof Error ? error.name : "UnknownError" });
    }
    try {
      if (!canWrite()) return;
      const snapshot = await database.ref(`/status_relay_pompa/${name}`).get();
      const telemetry = readNodeTelemetry(snapshot.val());
      const updatedAt = telemetry?.updatedAt;
      if (!telemetry?.pumpStatus || telemetry.online === false || updatedAt === undefined ||
          !Number.isSafeInteger(updatedAt) || updatedAt < 1e9) return;
      const timestamp = updatedAt < 1e12 ? updatedAt * 1000 : updatedAt;
      const age = Date.now() - timestamp;
      if (age >= 15_000 || age < -futureToleranceMs) return;
      const recordedAt = new Date(timestamp);
      const status = telemetry.pumpStatus;
      await db.$transaction(async (tx) => {
        // Serialize history writes for the same pump across worker instances.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(4157, ${id}::integer)`;
        const latest = await tx.actuatorHistory.findFirst({
          where: { pumpId: id },
          orderBy: { id: "desc" },
          select: { status: true, recordedAt: true },
        });
        if (latest && (latest.status === status || latest.recordedAt >= recordedAt)) return;
        const flowLogs = await tx.sensorLog.findMany({
          where: {
            sensor: { pumpId: id, type: "WATER_FLOW", active: true },
            recordedAt: { gte: new Date(recordedAt.getTime() - 120_000), lte: recordedAt },
          },
          orderBy: { recordedAt: "desc" },
          take: 1,
          select: { data: true, recordedAt: true },
        });
        const flowLog = flowLogs[0];
        const data = flowLog?.data as Record<string, unknown> | undefined;
        const measuredFlowRate = measurementKeys.WATER_FLOW
          .map((key) => finiteNumber(data?.[key]))
          .find((value) => value !== undefined && value >= 0);
        await tx.actuatorHistory.create({
          data: {
            fieldId: field.id,
            pumpId: id,
            pumpName: name,
            fieldName: field.name,
            address: field.address,
            status,
            initial: !latest,
            power,
            powerUnit,
            flowRate,
            measuredFlowRate,
            flowMeasuredAt: measuredFlowRate === undefined ? undefined : flowLog.recordedAt,
            recordedAt,
          },
        });
      });
    } catch (error) {
      console.error("Pencatatan histori aktuator gagal", { ...details, error: error instanceof Error ? error.name : "UnknownError" });
    }
  }));
}
