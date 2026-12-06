import { ServerValue, type Database } from "firebase-admin/database";
import { db } from "../lib/db.ts";
import { firebaseDeviceKey, isSensorOnline, readNodeTelemetry, readPumpDemand, readWaterThresholds } from "../lib/monitoring.ts";
import { measurementKeys } from "../lib/sensor-logging-policy.ts";
import { resolvePumpRuntime } from "../lib/pump-runtime.ts";

const futureToleranceMs = 5000;

type SensorState = {
  name: string;
  status?: "ON" | "OFF";
  level?: number;
  batas_on?: number;
  batas_off?: number;
  reason?: string;
};

function finiteNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function evaluateSensor(name: string, value: unknown, now: number): SensorState {
  if (value == null) return { name, reason: "data Firebase hilang" };
  if (typeof value !== "object" || Array.isArray(value)) return { name, reason: "payload tidak valid" };

  const data = value as Record<string, unknown>;
  if (!isSensorOnline(finiteNumber(data.updated_at), now)) {
    return { name, reason: "sensor OFFLINE berdasarkan updated_at" };
  }
  const status = readPumpDemand(data);
  if (!status || (data.nama_sensor !== undefined && data.nama_sensor !== name) ||
      data.sensor_valid === false ||
      (typeof data.status === "string" && data.status.toUpperCase() === "INVALID")) {
    return { name, reason: "identitas atau data kontrol sensor tidak valid" };
  }

  const level = finiteNumber(data.tinggi_air_cm);
  return { name, status, level: level !== undefined && level >= 0 ? level : undefined, ...readWaterThresholds(data) };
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
      sensors: { where: { type: { not: "WATER_FLOW" } }, select: { name: true, active: true } },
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
        return evaluateSensor(name, snapshot.val(), Date.now());
      } catch {
        return { name, reason: "pembacaan Firebase gagal" };
      }
    }));

    const on = states.filter(({ status }) => status === "ON").length;
    const off = states.filter(({ status }) => status === "OFF").length;
    const reasons = states.flatMap(({ name, reason }) => reason ? [`${name}: ${reason}`] : []);
    if (!states.length) reasons.push("tidak ada sensor terkait");
    const levels = states.flatMap(({ level }) => level === undefined ? [] : [level]);
    const { batas_on, batas_off } = states[0] ?? {};
    const sharedThresholds = batas_on !== undefined && batas_off !== undefined &&
      states.every((state) => state.batas_on === batas_on && state.batas_off === batas_off);
    const details = {
      ...context, status_sensor: states, sensor_on: on, sensor_off: off,
      masalah_sensor: reasons,
    };
    const ref = database.ref(path);
    let tahap = "transaksi PostgreSQL";
    try {
      if (!canWrite()) {
        console.warn("Penulisan pompa dilewati karena Firebase tidak terhubung atau worker berhenti", details);
        return;
      }
      const result = await db.$transaction(async (tx) => {
        // Serialize Firebase commands with dashboard mode changes and other workers.
        await tx.$queryRaw`SELECT id FROM "FieldPump" WHERE id = ${id} FOR UPDATE`;
        const control = await tx.fieldPump.findUnique({
          where: { id, name },
          select: { active: true, automatic: true, runningSince: true, countdownStartedAt: true, offAt: true },
        });
        if (!control || !canWrite()) return;

        const runtime = resolvePumpRuntime(control, on > 0, new Date());
        const status = runtime.runningSince ? "ON" : "OFF";
        const mode = control.automatic ? "AUTO" : "MANUAL";
        const condition = control.automatic && status === "OFF" && reasons.length ? "FAIL_SAFE" : "NORMAL";
        tahap = "penulisan Firebase";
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
          level_unit: "cm",
          batas_on: sharedThresholds ? batas_on : null,
          batas_off: sharedThresholds ? batas_off : null,
          batas_unit: sharedThresholds ? "cm" : null,
        });
        tahap = "penyimpanan runtime PostgreSQL";
        if (runtime.runningSince !== control.runningSince ||
            runtime.countdownStartedAt !== control.countdownStartedAt || runtime.offAt !== control.offAt) {
          await tx.fieldPump.update({ where: { id }, data: runtime });
        }
        tahap = "commit PostgreSQL";
        return { keputusan: status, mode, kondisi: condition };
      }, { timeout: 15_000 });
      if (result) console.info("Penulisan pompa berhasil", { ...details, ...result });
    } catch (error) {
      const code = error instanceof Error && "code" in error && typeof error.code === "string"
        ? error.code
        : undefined;
      console.error("Penulisan pompa gagal", {
        ...details, tahap, error: error instanceof Error ? error.name : "UnknownError", kode: code,
      });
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
