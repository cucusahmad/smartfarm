import { ServerValue, type Database } from "firebase-admin/database";
import { deviceName, processWater, sourceTime } from "../lib/irrigation.ts";
import type { Prisma } from "../app/generated/prisma/client.ts";
import { db } from "../lib/db.ts";
import { firebaseDeviceKey, readNodeTelemetry, readWaterThresholds } from "../lib/monitoring.ts";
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

async function evaluateSensor(id: number, pumpId: number, name: string, value: unknown): Promise<SensorState> {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "PumpSensor" WHERE id = ${id} FOR UPDATE`;
    const sensor = await tx.pumpSensor.findFirst({ where: { id, pumpId, active: true, type: "WATER_LEVEL" } });
    const invalid = { name, reason: "pengukuran tidak valid atau kedaluwarsa" };
    if (!sensor || deviceName(sensor) !== name) return invalid;
    const now = Date.now();
    const raw = value && typeof value === "object" && !Array.isArray(value)
      ? { ...value } as Record<string, unknown> : null;
    if (raw?.nama_sensor !== undefined && raw.nama_sensor !== name) return invalid;
    const time = sourceTime(raw?.updated_at);
    const last = sensor.latestReading as Record<string, unknown> | null;
    if (!time || time > now + futureToleranceMs || time < sourceTime(last?.updated_at)) return invalid;
    if (time === sourceTime(last?.updated_at) && now - time >= 120_000) return invalid;
    const fresh = now - time < 120_000;
    const reading = processWater(name, raw, sensor, sensor.lastRequest, now);
    const latest = reading ?? { nama_sensor: name, updated_at: raw?.updated_at, sensor_valid: false };
    if (time !== sourceTime(last?.updated_at) || Boolean(reading) !== Boolean(last?.status_pompa)) {
      await tx.pumpSensor.update({ where: { id }, data: {
        latestReading: latest as Prisma.InputJsonObject,
        lastRequest: fresh ? reading?.status_pompa : undefined,
      } });
    }
    if (!reading || !fresh) return invalid;
    const data: Record<string, unknown> = reading;
    const percent = finiteNumber(data.level_persen);
    const height = finiteNumber(data.tinggi_air_cm);
    const depth = finiteNumber(data.tinggi_tangki_cm);
    const level = percent ?? (depth && depth > 0 && height !== undefined ? height / depth * 100 : undefined);
    return { name, status: reading.status_pompa, level: level !== undefined && level >= 0 && level <= 100 ? level : undefined,
      ...readWaterThresholds(data) };
  });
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
      sensors: { where: { type: "WATER_LEVEL" }, select: { id: true, firebasePath: true, name: true, active: true } },
    },
  });
  const pumpNames = countNames(pumps);
  const sensorNames = countNames(pumps.flatMap(({ sensors }) => sensors.map(sensor => ({ name: deviceName(sensor) }))));

  await Promise.all(pumps.map(async ({ id, name, power, powerUnit, flowRate, field, sensors }) => {
    const path = `/monitoring_pompa/${name}`;
    const context = { pompa: name, lahan: field.name, path, sensor: sensors.map((sensor) => sensor.name) };
    if (!firebaseDeviceKey(name) || pumpNames.get(name) !== 1) {
      console.error("Penulisan pompa dilewati", { ...context, alasan: "Nama pompa tidak valid atau dipakai lebih dari sekali" });
      return;
    }

    const states = await Promise.all(sensors.map(async (sensor): Promise<SensorState> => {
      const name = deviceName(sensor);
      if (!sensor.active) return { name, reason: "sensor dinonaktifkan" };
      if (!firebaseDeviceKey(name) || sensorNames.get(name) !== 1) {
        return { name, reason: "nama sensor tidak valid atau dipakai lebih dari sekali" };
      }
      try {
        const snapshot = await database.ref(`/monitoring_air/${name}`).get();
        return await evaluateSensor(sensor.id, id, name, snapshot.val());
      } catch (error) {
        console.error("Gagal memproses sensor", sensor.id, error instanceof Error ? error.name : "UnknownError");
        return { name, reason: "pemrosesan sensor gagal" };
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

        const unsafe = control.automatic && !on && !off;
        const runtime = unsafe
          ? { runningSince: null, countdownStartedAt: null, offAt: null }
          : resolvePumpRuntime(control, on > 0, new Date());
        const status = runtime.runningSince ? "ON" : "OFF";
        const mode = control.automatic ? "AUTO" : "MANUAL";
        const condition = unsafe ? "FAIL_SAFE" : "NORMAL";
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
          level_unit: "%",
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
