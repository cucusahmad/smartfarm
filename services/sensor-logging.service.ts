import { setTimeout as sleep } from "node:timers/promises";
import { db } from "../lib/db.ts";
import { due, firebasePath, validReading } from "../lib/sensor-logging-policy.ts";
import type { Prisma } from "../app/generated/prisma/client.ts";

type Candidate = Prisma.PumpSensorGetPayload<{ include: { pump: { include: { field: true } } } }>;
type Grants = Record<string, string[]>;

export function parsePathGrants(input: string): Grants {
  const grants: unknown = JSON.parse(input);
  if (!grants || typeof grants !== "object" || Array.isArray(grants) ||
      !Object.entries(grants).every(([id, paths]) => /^[1-9]\d*$/.test(id) && Array.isArray(paths) &&
        paths.every((path) => typeof path === "string" && firebasePath(path) === path))) {
    throw new Error("SENSOR_FIREBASE_PATH_GRANTS must map owner IDs to canonical Firebase paths.");
  }
  return grants as Grants;
}

function usesProcessedReading(sensor: { type: string; jarak_permukaan_cm: number | null; firebasePath: string }) {
  return sensor.type === "WATER_LEVEL" &&
    (sensor.jarak_permukaan_cm !== null || sensor.firebasePath.startsWith("/monitoring_air/"));
}

async function persistReading(sensor: Candidate, payload: unknown) {
  return db.$transaction(async (tx) => {
    // Serialize competing workers and changes to the master sensor.
    await tx.$queryRaw`SELECT id FROM "PumpSensor" WHERE id = ${sensor.id} FOR UPDATE`;
    const current = await tx.pumpSensor.findFirst({
      where: {
        id: sensor.id, pumpId: sensor.pumpId, firebasePath: sensor.firebasePath,
        type: sensor.type, active: true, loggingEnabled: true,
        pump: { field: { ownerId: sensor.pump.field.ownerId } },
      },
    });
    const now = new Date();
    if (current && usesProcessedReading(current)) {
      payload = current.latestReading;
    }
    const recordedAt = validReading(payload, sensor.type, now.getTime());
    if (!current || !recordedAt || !due(current.lastLoggedAt, current.loggingIntervalSeconds, now.getTime())) return false;
    const latest = await tx.sensorLog.findFirst({
      where: { sensorId: sensor.id }, orderBy: { recordedAt: "desc" }, select: { recordedAt: true },
    });
    if (latest && latest.recordedAt >= recordedAt) return false;

    const inserted = await tx.sensorLog.createMany({
      data: [{ sensorId: sensor.id, data: payload as Prisma.InputJsonObject, recordedAt, createdAt: now }],
      skipDuplicates: true,
    });
    if (!inserted.count) return false;
    await tx.pumpSensor.update({ where: { id: sensor.id }, data: { lastLoggedAt: now } });
    return true;
  });
}


type Listen = (path: string, receive: (payload: unknown) => void, cancel: (error: Error) => void) => () => void;

type Subscription = {
  sensor: Candidate;
  path: string;
  payload?: unknown;
  stop?: () => void;
  retryAt: number;
  failures: number;
};

export class SensorLoggingService {
  private readonly subscriptions = new Map<number, Subscription>();
  private denied = 0;

  constructor(grants: Grants, listen: Listen) {
    this.grants = grants;
    this.listen = listen;
  }
  private readonly grants: Grants;
  private readonly listen: Listen;

  async refresh() {
    const sensors = await db.pumpSensor.findMany({
      where: { active: true, loggingEnabled: true, firebasePath: { not: "" } },
      include: { pump: { include: { field: true } } },
    });
    const allowed = new Set<number>();
    let denied = 0;

    for (const sensor of sensors) {
      const path = firebasePath(sensor.firebasePath);
      if (!path || !this.grants[sensor.pump.field.ownerId]?.includes(path)) {
        denied++;
        continue;
      }
      allowed.add(sensor.id);
      const previous = this.subscriptions.get(sensor.id);
      if (previous && previous.sensor.firebasePath === sensor.firebasePath &&
          usesProcessedReading(previous.sensor) === usesProcessedReading(sensor) &&
          previous.sensor.pumpId === sensor.pumpId && previous.sensor.type === sensor.type &&
          previous.sensor.pump.field.ownerId === sensor.pump.field.ownerId) {
        previous.sensor = sensor;
        continue;
      }
      previous?.stop?.();
      this.subscriptions.set(sensor.id, { sensor, path, retryAt: 0, failures: 0 });
    }

    for (const [id, subscription] of this.subscriptions) {
      if (allowed.has(id)) continue;
      subscription.stop?.();
      this.subscriptions.delete(id);
      console.info("Sensor listener removed", id);
    }
    if (denied !== this.denied) console.info("Sensors without Firebase path authorization", denied);
    this.denied = denied;
  }

  connect() {
    for (const subscription of this.subscriptions.values()) {
      if (usesProcessedReading(subscription.sensor) || subscription.stop || Date.now() < subscription.retryAt) continue;
      const id = subscription.sensor.id;
      const cancel = (error: Error) => {
        failed = true;
        subscription.stop?.();
        subscription.stop = undefined;
        subscription.payload = undefined;
        subscription.retryAt = Date.now() + Math.min(60_000, 1000 * 2 ** Math.min(subscription.failures++, 6));
        console.error("Sensor listener failed", id, error.name);
      };
      let failed = false;
      try {
        const stop = this.listen(subscription.path, (payload) => {
          if (failed) return;
          subscription.failures = 0;
          subscription.payload = payload;
        }, cancel);
        if (failed) stop();
        else {
          subscription.stop = stop;
          console.info("Sensor listener attached", id);
        }
      } catch (error) {
        cancel(error instanceof Error ? error : new Error("Unknown listener error"));
      }
    }
  }

  async flush(connected: () => boolean, signal?: AbortSignal) {
    let saved = 0;
    let errors = this.denied;
    const subscriptions = [...this.subscriptions.values()];
    for (const subscription of subscriptions) {
      if (!connected() || signal?.aborted) break;
      const { sensor, payload } = subscription;
      const now = Date.now();
      if (!due(sensor.lastLoggedAt, sensor.loggingIntervalSeconds, now) ||
          (!usesProcessedReading(sensor) &&
            !validReading(payload, sensor.type, now))) continue;

      for (let attempt = 0; connected() && !signal?.aborted; attempt++) {
        if (subscription.payload !== payload && !usesProcessedReading(sensor)) break;
        try {
          if (await persistReading(sensor, payload)) {
            saved++;
            sensor.lastLoggedAt = new Date();
            if (subscription.payload === payload) subscription.payload = undefined;
          }
          break;
        } catch (error) {
          if (attempt === 2) {
            errors++;
            console.error("Sensor write failed", sensor.id, error instanceof Error ? error.name : "UnknownError");
            break;
          }
          await sleep(250 * 2 ** attempt, undefined, { signal }).catch(() => {});
        }
      }
    }
    errors += subscriptions.filter((subscription) => subscription.failures > 0).length;
    return { saved, errors };
  }

  close() {
    for (const subscription of this.subscriptions.values()) subscription.stop?.();
    this.subscriptions.clear();
  }
}

