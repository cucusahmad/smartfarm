import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import { ServerValue, type Database } from "firebase-admin/database";
import pg from "pg";
import { isSensorOnline, readPump, readWater } from "../lib/monitoring.ts";
import { fieldScope } from "../lib/field-scope.ts";
import { effectiveDistance, processWater } from "../lib/irrigation.ts";
import { resolvePumpRuntime } from "../lib/pump-runtime.ts";
import { due, firebasePath, loggingSettings, validReading } from "../lib/sensor-logging-policy.ts";

const water = { tinggi_air_cm: 16, jarak_cm: 12, metadata: { unit: "cm" } };

const irrigation = { jarak_permukaan_cm: 20, koreksi_cm: 0, batas_on: 2, batas_off: 5, batas_unit: "cm" };
test("jarak mentah, koreksi, batas fisik, dan hysteresis", () => {
  const now = Date.now();
  const raw = { nama_sensor: "air01", jarak_cm: 12, updated_at: now, uptime_ms: 125000 };
  const sample = (jarak_cm: unknown, koreksi_cm = 0, previous: "ON" | "OFF" | null = null) =>
    processWater("air01", { ...raw, jarak_cm }, { ...irrigation, koreksi_cm }, previous, now);
  assert.deepEqual(sample(12), { ...raw, ...irrigation, tinggi_tangki_cm: 20, tinggi_air_cm: 8,
    level_persen: 40, status: "PENUH", status_pompa: "OFF" });
  assert.equal(readWater("air01", sample(12, 0.5))?.tinggi_air_cm, 8.5);
  assert.equal(readWater("air01", sample(12, -0.5))?.tinggi_air_cm, 7.5);
  assert.equal(readWater("air01", sample(21))?.tinggi_air_cm, 0);
  assert.equal(sample(18)?.status_pompa, "ON");
  assert.equal(sample(17)?.status_pompa, "OFF");
  assert.equal(sample(17, 0, "ON")?.status_pompa, "ON");
  assert.equal(sample(15, 0, "ON")?.status_pompa, "OFF");
  for (const bad of [null, 0, 2.9, 451, NaN, Infinity, "12"]) assert.equal(sample(bad), undefined);
  for (const bad of [{ batas_off: 18 }, { batas_on: 5 }, { koreksi_cm: -20 }, { koreksi_cm: NaN }]) {
    assert.equal(effectiveDistance({ ...irrigation, ...bad }), undefined);
  }
});

test("status sensor dan batas durasi AUTO", () => {
  const now = new Date("2026-12-06T00:30:00Z");
  const ms = now.getTime();
  assert.equal(isSensorOnline(ms - 30 * 60_000 + 1, ms), true);
  assert.equal(isSensorOnline(ms - 30 * 60_000, ms), false);
  assert.equal(isSensorOnline(ms / 1000 - 1, ms), true);
  const control = { automatic: true, active: false, countdownStartedAt: null, offAt: null };
  const short = resolvePumpRuntime({ ...control, runningSince: new Date(ms - 5 * 60_000 + 1) }, false, now);
  const long = resolvePumpRuntime({ ...control, runningSince: new Date(ms - 5 * 60_000) }, false, now);
  assert.equal(short.offAt?.getTime(), ms + 10 * 60_000);
  assert.equal(long.offAt?.getTime(), ms + 5 * 60_000);
  assert.deepEqual(resolvePumpRuntime({ ...control, ...short }, false, new Date(ms + 5 * 60_000)), short);
  assert.equal(resolvePumpRuntime({ ...control, ...short }, false, short.offAt!).runningSince, null);
  assert.equal(resolvePumpRuntime({ ...control, ...short }, true, short.offAt!).offAt, null);
  assert.equal(resolvePumpRuntime({ ...control, ...short, automatic: false }, true, now).runningSince, null);
});

test("validasi interval, retensi, path, dan pembacaan Firebase", () => {
  const now = Date.now();
  assert.equal(due(new Date(now - 4999), 5, now), false);
  assert.equal(due(new Date(now - 5000), 5, now), true);
  assert.equal(validReading({ ...water, updated_at: now }, "WATER_LEVEL", now)?.getTime(), now);
  assert.ok(validReading({ ...water, updated_at: Math.floor(now / 1000) }, "WATER_LEVEL", now));
  const air01 = readWater("air01", {
    nama_sensor: "air01", jarak_cm: 37.6, tinggi_air_cm: 12.4, tinggi_tangki_cm: 50,
    batas_unit: "cm", batas_on: 5, batas_off: 10, status: "PENUH", status_pompa: "OFF",
    uptime_ms: 1056821, updated_at: now,
  });
  assert.equal(air01?.tinggi_air_cm, 12.4);
  assert.equal(air01?.batas_on, 5);
  assert.equal(air01?.batas_off, 10);
  assert.equal(air01?.status_pompa, "OFF");
  for (const bad of [{}, { updated_at: now - 120_000 }, { updated_at: now + 5001 }, { updated_at: now, online: false }, { updated_at: now, jarak_cm: -1 }]) {
    assert.equal(validReading({ ...water, ...bad }, "WATER_LEVEL", now), null);
  }
  assert.equal(firebasePath(" telemetry/device "), "/telemetry/device");
  for (const invalid of ["/", "/a//b", "/a/../b", "https://host/path"]) assert.equal(firebasePath(invalid), null);
  const form = new FormData();
  form.set("interval", "custom");
  form.set("customInterval", "4");
  form.set("retention", "unlimited");
  assert.equal(loggingSettings(form), null);
  form.set("customInterval", "7");
  assert.equal(loggingSettings(form)?.loggingIntervalSeconds, 7);
  assert.equal(loggingSettings(form)?.retentionDays, null);
  form.set("retention", "0");
  assert.equal(loggingSettings(form), null);
});

test("kontrol pompa, logging paralel, histori, dan retensi pada schema PostgreSQL terisolasi", async () => {
  const url = new URL(process.env.SENSOR_TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? "");
  const schema = "sensor_logging_test_" + randomUUID().replaceAll("-", "");
  const setup = new pg.Client({ connectionString: url.href, connectionTimeoutMillis: 5000 });
  await setup.connect();
  await setup.query(`CREATE SCHEMA "${schema}"`);
  let close: (() => Promise<void>) | undefined;
  try {
    await setup.query(`SET search_path TO "${schema}"`);
    const migrations = new URL("../prisma/migrations/", import.meta.url);
    const entries = (await readdir(migrations)).filter((name) => /^\d/u.test(name)).sort();
    const loggingMigration = entries.findIndex((name) => name.endsWith("_sensor_logging"));
    assert.ok(loggingMigration >= 0);
    for (const entry of entries.slice(0, loggingMigration)) {
      await setup.query(await readFile(new URL(entry + "/migration.sql", migrations), "utf8"));
    }
    await setup.query(`
      INSERT INTO "FarmField" ("ownerId", name, area, address, commodity, "soilType", "paddyType") VALUES (1,'Sawah',1,'A','Padi','Tanah','IRRIGATED');
      INSERT INTO "FieldPump" ("fieldId",name,"pumpType","powerSource",power,"powerUnit",inlet,outlet,"flowRate","maxHead",automatic,active)
        VALUES (1,'Pompa','Sentrifugal','Listrik',1,'kW',1,1,1,1,true,false);
      INSERT INTO "PumpSensor" ("pumpId",name,type) VALUES (1,'Lama','WATER_LEVEL');
    `);
    for (const entry of entries.slice(loggingMigration)) {
      if (entry.endsWith("_poktan_petani_profiles")) {
        await setup.query(`
          INSERT INTO "User" (username, "passwordHash", name, phone, role)
            VALUES ('test-poktan', 'unused', 'Poktan Uji', NULL, 'POKTAN');
          INSERT INTO "User" (username, "passwordHash", name, phone, role, "poktanId")
            SELECT '081234567890', 'unused', 'Petani Uji', '081234567890', 'PETANI', id
            FROM "User" WHERE username = 'test-poktan';
          UPDATE "FarmField" SET "farmerId" = (SELECT id FROM "User" WHERE username = '081234567890') WHERE id = 1;
        `);
      }
      await setup.query(await readFile(new URL(entry + "/migration.sql", migrations), "utf8"));
    }
    url.searchParams.set("schema", schema);
    url.searchParams.set("options", `-c search_path=${schema}`);
    process.env.DATABASE_URL = url.href;
    const { db } = await import("../lib/db.ts");
    close = () => db.$disconnect();
    const { SensorLoggingService, parsePathGrants } = await import("../services/sensor-logging.service.ts");
    const { runLogRetention } = await import("../lib/log-retention-service.ts");
    const { sensorHistorySummary, historyRange, historyWhere, ownedSensor } = await import("../lib/sensor-history.ts");

    const old = await db.pumpSensor.findUniqueOrThrow({ where: { id: 1 } });
    assert.equal(old.name, "Lama");
    assert.equal(old.loggingEnabled, true);
    assert.equal(old.loggingIntervalSeconds, 300);
    assert.equal(old.reportingIntervalMs, 5000);
    assert.equal(old.retentionDays, 365);

    const { syncPumpStatuses } = await import("../services/pump-status.service.ts");
    const second = await db.pumpSensor.create({
      data: {
        pumpId: 1, name: "Kedua", type: "WATER_LEVEL", firebasePath: "/telemetry/kedua",
        loggingEnabled: false, reportingIntervalMs: 1000,
      },
    });
    const pumpPath = "/monitoring_pompa/Pompa";
    const relayPath = "/status_relay_pompa/Pompa";
    const otherPath = "/monitoring_pompa/Pompa Baru";
    const firstSensorPath = "/monitoring_air/Lama";
    const secondSensorPath = "/monitoring_air/Kedua";
    const foreignPath = "/monitoring_air/Tetangga";
    const reading = (status: string, metadata: Record<string, unknown> = {}) =>
      // Simulate a connected sensor reporting fresh data unless a timestamp is explicitly supplied.
      ({ status_pompa: status, get updated_at() { return Date.now(); }, ...metadata });
    const firstRelayAt = Date.now() - 1000;
    const nodes = new Map<string, unknown>([
      [pumpPath, { batas_on: 25, batas_off: 75, obsolete: true }],
      [relayPath, reading("ON", { updated_at: firstRelayAt })],
      [firstSensorPath, reading("off", { tinggi_air_cm: 37, level_persen: 74, batas_on: 5, batas_off: 10, batas_unit: "cm" })],
      [secondSensorPath, reading("on", { tinggi_air_cm: 21, level_persen: 42, batas_on: 5, batas_off: 10, batas_unit: "cm" })],
      [foreignPath, reading("on")],
    ]);
    const writes: string[] = [];
    const reads: string[] = [];
    let onSensorRead: (() => Promise<unknown>) | undefined;
    const firebase = {
      ref(path: string) {
        return {
          async get() {
            reads.push(path);
            if (path === firstSensorPath && onSensorRead) await onSensorRead();
            return { val: () => nodes.get(path) ?? null };
          },
          async set(payload: Record<string, unknown>) {
            assert.ok([pumpPath, otherPath].includes(path));
            writes.push(path);
            nodes.set(path, payload);
          },
        };
      },
    } as unknown as Database;
    const sync = () => syncPumpStatuses(firebase, () => true);
    const payload = (path = pumpPath) => nodes.get(path) as Record<string, unknown>;

    const flow = await db.pumpSensor.create({ data: { pumpId: 1, name: "Debit", type: "WATER_FLOW" } });
    const flowMeasuredAt = new Date(firstRelayAt - 1000);
    await db.sensorLog.create({ data: { sensorId: flow.id, recordedAt: flowMeasuredAt, data: { debit_l_min: 23.5 } } });
    await sync();
    assert.deepEqual(reads.sort(), [firstSensorPath, secondSensorPath, relayPath].sort());
    const initial = await db.actuatorHistory.findFirstOrThrow({ where: { pumpId: 1 } });
    assert.equal(initial.status, "ON");
    assert.equal(initial.initial, true);
    assert.equal(initial.recordedAt.getTime(), firstRelayAt);
    assert.equal(initial.address, "A");
    assert.equal(initial.power.toString(), "1");
    assert.equal(initial.measuredFlowRate, 23.5);
    assert.deepEqual(initial.flowMeasuredAt, flowMeasuredAt);
    await db.pumpSensor.delete({ where: { id: flow.id } });
    const { uptime_ms, ...firstPayload } = payload();
    assert.ok(typeof uptime_ms === "number" && uptime_ms >= 0);
    assert.deepEqual(firstPayload, {
      nama_pompa: "Pompa", status_pompa: "ON", jumlah_sensor: 2, sensor_on: 1, sensor_off: 1,
      mode: "AUTO", kondisi: "NORMAL", status_sensor: { Lama: "OFF", Kedua: "ON" },
      level_minimum: 42, level_maksimum: 74, level_unit: "%", batas_on: 5, batas_off: 10, batas_unit: "cm", updated_at: ServerValue.TIMESTAMP,
    });
    assert.equal(readPump("Pompa", payload(), new Set(["Lama", "Kedua"]))?.status_pompa, "ON");

    nodes.set(firstSensorPath, reading("ON", { updated_at: Date.now() - 29 * 60_000 }));
    await sync();
    assert.equal(payload().status_pompa, "ON");
    assert.equal(payload().sensor_on, 1);
    assert.equal(await db.actuatorHistory.count({ where: { pumpId: 1 } }), 1);

    const { id: pumpId } = await db.fieldPump.findUniqueOrThrow({ where: { id: 1 } });
    const { id: otherId } = await db.fieldPump.create({
      data: {
        fieldId: 1, name: "Pompa Baru", pumpType: "Sentrifugal", powerSource: "Listrik", powerUnit: "kW",
        power: 1, inlet: 1, outlet: 1, flowRate: 1, maxHead: 1, automatic: true, active: false,
      },
    });
    await sync();
    assert.equal(payload(otherPath).status_pompa, "OFF");
    assert.equal(payload(otherPath).jumlah_sensor, 0);
    const foreign = await db.pumpSensor.create({ data: { pumpId: otherId, name: "Tetangga", type: "WATER_LEVEL" } });
    nodes.set(firstSensorPath, reading("OFF"));
    nodes.set(secondSensorPath, reading("OFF"));
    await sync();
    assert.equal(payload().status_pompa, "ON");
    assert.equal(payload().sensor_off, 2);
    assert.equal(payload().updated_at, ServerValue.TIMESTAMP);
    const countdown = await db.fieldPump.findUniqueOrThrow({ where: { id: pumpId } });
    assert.equal(countdown.offAt!.getTime() - countdown.countdownStartedAt!.getTime(), 10 * 60_000);
    await sync();
    assert.deepEqual((await db.fieldPump.findUniqueOrThrow({ where: { id: pumpId } })).offAt, countdown.offAt);
    nodes.set(secondSensorPath, reading("ON"));
    await sync();
    assert.equal((await db.fieldPump.findUniqueOrThrow({ where: { id: pumpId } })).offAt, null);
    nodes.set(secondSensorPath, reading("OFF"));
    await sync();
    await db.fieldPump.update({ where: { id: pumpId }, data: { offAt: new Date(Date.now() - 1) } });
    await sync();
    assert.equal(payload().status_pompa, "OFF");
    assert.equal(payload(otherPath).status_pompa, "ON");
    assert.equal(await db.actuatorHistory.count({ where: { pumpId } }), 1);
    nodes.set(relayPath, reading("OFF", { updated_at: Date.now() }));
    await sync();
    const transitions = await db.actuatorHistory.findMany({ where: { pumpId }, orderBy: { id: "asc" } });
    assert.deepEqual(transitions.map(({ status, initial }) => ({ status, initial })), [
      { status: "ON", initial: true },
      { status: "OFF", initial: false },
    ]);

    nodes.set(firstSensorPath, reading("ON"));
    for (const invalid of [
      null, reading("invalid"), reading("OFF", { sensor_valid: false }),
      reading("ON", { updated_at: Date.now() - 30 * 60_000 }),
    ]) {
      nodes.set(secondSensorPath, invalid);
      await sync();
      assert.equal(payload().status_pompa, "ON");
      assert.equal(payload().kondisi, "NORMAL");
      assert.equal(payload().sensor_on, 1);
      assert.equal(payload(otherPath).status_pompa, "ON");
    }

    nodes.set(firstSensorPath, reading("OFF", { tinggi_air_cm: 91, batas_on: 5, batas_off: 10, batas_unit: "cm" }));
    nodes.set(secondSensorPath, reading("OFF", { tinggi_air_cm: 85, batas_on: 6, batas_off: 12, batas_unit: "cm" }));
    onSensorRead = () => db.fieldPump.update({ where: { id: pumpId }, data: { automatic: false, active: true } });
    reads.length = 0;
    await sync();
    onSensorRead = undefined;
    assert.deepEqual(Object.keys(payload()).sort(), Object.keys({ uptime_ms, ...firstPayload }).sort());
    assert.deepEqual({ ...payload(), uptime_ms }, {
      ...firstPayload, uptime_ms, mode: "MANUAL", status_pompa: "ON",
      sensor_on: 0, sensor_off: 2, status_sensor: { Lama: "OFF", Kedua: "OFF" },
      level_minimum: null, level_maksimum: null, batas_on: null, batas_off: null, batas_unit: null,
    });
    assert.ok([firstSensorPath, secondSensorPath].every((path) => reads.includes(path)));
    nodes.set(secondSensorPath, null);
    await sync();
    assert.equal(payload().status_pompa, "ON");
    assert.equal(payload().kondisi, "NORMAL");
    const manualOnAt = Date.now();
    nodes.set(relayPath, reading("ON", { updated_at: manualOnAt }));
    await sync();
    await sync();
    assert.equal(await db.actuatorHistory.count({ where: { pumpId } }), 3);
    nodes.set(firstSensorPath, reading("ON"));
    nodes.set(secondSensorPath, reading("ON"));
    await db.fieldPump.update({ where: { id: pumpId }, data: { active: false } });
    await sync();
    assert.equal(payload().mode, "MANUAL");
    assert.equal(payload().status_pompa, "OFF");
    nodes.set(relayPath, reading("OFF", { updated_at: Math.max(Date.now(), manualOnAt + 1) }));
    await sync();
    assert.equal(await db.actuatorHistory.count({ where: { pumpId } }), 4);
    await db.fieldPump.update({ where: { id: pumpId }, data: { automatic: true } });
    await sync();
    assert.equal(payload().mode, "AUTO");
    assert.equal(payload().status_pompa, "ON");
    nodes.set(secondSensorPath, null);
    await sync();
    assert.equal(payload().mode, "AUTO");
    assert.equal(payload().kondisi, "NORMAL");

    await db.pumpSensor.update({ where: { id: second.id }, data: { pumpId: otherId } });
    await db.pumpSensor.update({ where: { id: foreign.id }, data: { pumpId } });
    nodes.set(secondSensorPath, reading("OFF"));
    await sync();
    assert.deepEqual(payload().status_sensor, { Lama: "ON", Tetangga: "ON" });
    assert.deepEqual(payload(otherPath).status_sensor, { Kedua: "OFF" });
    const previousWrites = writes.length;
    await sync();
    assert.equal(writes.length, previousWrites + 2);
    await syncPumpStatuses(firebase, () => false);
    assert.equal(writes.length, previousWrites + 2);
    await db.pumpSensor.deleteMany({ where: { id: { in: [second.id, foreign.id] } } });
    await db.fieldPump.delete({ where: { id: otherId } });

    const configured = await db.pumpSensor.create({ data: {
      pumpId, type: "WATER_LEVEL", name: "Nama tampilan baru", firebasePath: "/monitoring_air/air01", ...irrigation,
    } });
    const raw = { nama_sensor: "air01", updated_at: Date.now(), uptime_ms: 123, jarak_cm: 18 };
    nodes.set(configured.firebasePath, raw);
    await sync();
    const where = { id: configured.id };
    assert.equal((await db.pumpSensor.findUniqueOrThrow({ where })).lastRequest, "ON");
    const middle = { ...raw, jarak_cm: 17, updated_at: raw.updated_at + 1 };
    nodes.set(configured.firebasePath, middle);
    await sync();
    assert.equal((payload().status_sensor as Record<string, string>).air01, "ON");
    const processed = new SensorLoggingService({ 1: [configured.firebasePath] }, () => {
      throw new Error("Sensor terolah tidak perlu listener kedua");
    });
    await processed.refresh();
    processed.connect();
    assert.equal((await processed.flush(() => true)).saved, 1);
    assert.equal((await processed.flush(() => true)).saved, 0);
    await db.pumpSensor.update({ where, data: { koreksi_cm: 1 } });
    const snapshot = await db.sensorLog.findFirstOrThrow({ where: { sensorId: configured.id } });
    assert.equal(snapshot.recordedAt.getTime(), middle.updated_at);
    assert.deepEqual(snapshot.data, processWater("air01", middle, irrigation, "ON", Date.now()));
    nodes.set(firstSensorPath, null);
    nodes.set(configured.firebasePath, { ...middle, updated_at: Date.now() + 2, jarak_cm: null });
    await sync();
    assert.equal(payload().kondisi, "FAIL_SAFE");
    assert.equal(payload().status_pompa, "OFF");
    assert.equal((await db.fieldPump.findUniqueOrThrow({ where: { id: pumpId } })).offAt, null);
    assert.equal((await db.pumpSensor.findUniqueOrThrow({ where })).lastRequest, "ON");
    processed.close();
    await db.pumpSensor.delete({ where });

    const fast = await db.pumpSensor.update({
      where: { id: old.id }, data: { firebasePath: "/telemetry/fast", loggingIntervalSeconds: 5, retentionDays: 1 },
    });
    const add = (name: string, extra: { active?: boolean; loggingEnabled?: boolean; retentionDays?: number | null; loggingIntervalSeconds?: number } = {}) =>
      db.pumpSensor.create({ data: { pumpId: 1, name, type: "WATER_LEVEL", firebasePath: `/telemetry/${name}`, ...extra } });
    const slow = await add("slow", { retentionDays: 30 });
    const unlimited = await add("unlimited", { retentionDays: null });
    await add("stale");
    await add("offline");
    await add("disabled", { loggingEnabled: false });
    await add("inactive", { active: false });
    await add("unauthorized");
    const allowed = ["fast", "slow", "unlimited", "stale", "offline"].map((name) => `/telemetry/${name}`);
    const grants = parsePathGrants(JSON.stringify({ 1: allowed }));
    assert.throws(() => parsePathGrants('{"1":["/"]}'));
    let updated = Date.now() - 1000;
    const read = (path: string) => {
      assert.ok(allowed.includes(path));
      return { ...water, updated_at: path.endsWith("stale") ? updated - 120_000 : updated, online: !path.endsWith("offline") };
    };
    const subscriptions = new Map<string, (payload: unknown) => void>();
    const logger = new SensorLoggingService(grants, (path, receive) => {
      assert.ok(allowed.includes(path));
      subscriptions.set(path, receive);
      return () => subscriptions.delete(path);
    });
    const other = new SensorLoggingService(grants, (path, receive) => {
      receive(read(path));
      return () => {};
    });
    async function refresh() {
      await logger.refresh();
      logger.connect();
    }
    function publish() {
      for (const [path, receive] of subscriptions) receive(read(path));
    }
    await Promise.all([refresh(), other.refresh()]);
    other.connect();
    publish();
    assert.equal((await logger.flush(() => false)).saved, 0);
    const concurrent = await Promise.all([logger.flush(() => true), other.flush(() => true)]);
    other.close();
    assert.equal(concurrent.reduce((sum, cycle) => sum + cycle.saved, 0), 3);
    assert.equal(await db.sensorLog.count(), 3);
    const first = await db.sensorLog.findFirstOrThrow({ where: { sensorId: fast.id } });
    assert.deepEqual(first.data, await read(fast.firebasePath));
    assert.equal(first.recordedAt.getTime(), updated);
    assert.ok(first.createdAt.getTime() >= updated);
    assert.ok((await db.pumpSensor.findUniqueOrThrow({ where: { id: fast.id } })).lastLoggedAt);

    const elapsed = new Date(Date.now() - 6000);
    await db.pumpSensor.updateMany({ where: { id: { in: [fast.id, slow.id] } }, data: { lastLoggedAt: elapsed } });
    await refresh();
    publish();
    assert.equal((await logger.flush(() => true)).saved, 0, "timestamp lama tetap idempoten setelah interval");
    updated += 500;
    publish();
    assert.equal((await logger.flush(() => true)).saved, 1, "hanya interval lima detik yang tercapai");
    assert.equal((await logger.flush(() => true)).saved, 0, "interval berikutnya belum tercapai");

    await db.pumpSensor.update({ where: { id: slow.id }, data: { loggingIntervalSeconds: 5 } });
    await refresh();
    assert.equal((await logger.flush(() => true)).saved, 1, "interval baru berlaku untuk listener yang sudah aktif");

    const dynamic = await add("dynamic");
    allowed.push(dynamic.firebasePath);
    grants["1"].push(dynamic.firebasePath);
    await refresh();
    assert.ok(subscriptions.has(dynamic.firebasePath));
    await db.pumpSensor.delete({ where: { id: dynamic.id } });
    await refresh();
    assert.ok(!subscriptions.has(dynamic.firebasePath));
    logger.close();
    assert.equal(subscriptions.size, 0);

    const range = historyRange(new URLSearchParams())!;
    const summary = await sensorHistorySummary(1, fast.id, range, "tinggi_air_cm");
    assert.equal(summary.total, 2);
    assert.equal(summary.min, 16);
    assert.equal(summary.max, 16);
    assert.equal(summary.average, 16);
    assert.equal(summary.points.length, 1);
    assert.equal(await ownedSensor(2, fast.id), null);
    assert.equal((await sensorHistorySummary(2, fast.id, range, "tinggi_air_cm")).total, 0);

    assert.equal((await db.user.findUniqueOrThrow({ where: { username: "admin" } })).role, "SUPERADMIN");
    const { hashPassword, verifyPassword } = await import("../lib/password.ts");
    const passwordHash = await hashPassword("12345678");
    assert.equal(await verifyPassword("12345678", passwordHash), true);
    assert.equal(await verifyPassword("12345679", passwordHash), false);
    const group = await db.poktan.findFirstOrThrow({ where: { user: { username: "test-poktan" } } });
    const farmer = await db.petani.findFirstOrThrow({ where: { user: { username: "081234567890" } } });
    assert.equal(group.namaPoktan, "Poktan Uji");
    assert.equal(farmer.namaPetani, "Petani Uji");
    assert.equal(farmer.noHp, "081234567890");
    assert.equal(farmer.poktanId, group.id);
    const farmerAccount = await db.user.findUniqueOrThrow({ where: { username: "081234567890" } });
    assert.equal(farmer.userId, farmerAccount.id);
    assert.ok(farmerAccount.createdAt instanceof Date);
    assert.equal(farmerAccount.deletedAt, null);
    assert.equal((await db.farmField.findUniqueOrThrow({ where: { id: 1 } })).farmerId, farmer.id);
    const noLogin = await db.petani.create({
      data: { poktanId: group.id, namaPetani: "Petani tanpa akun", noHp: "081111111111", alamat: "Alamat uji" },
    });
    assert.equal(noLogin.userId, null);

    const scoped = (role: "SUPERADMIN" | "POKTAN" | "PETANI", id: number, petani: { id: string } | null = null) =>
      fieldScope({ username: "uji", id, role, petani });
    for (const [scope, permitted] of [
      [scoped("SUPERADMIN", 1), true],
      [scoped("POKTAN", group.userId!), false],
      [scoped("PETANI", farmerAccount.id, farmer), true],
      [scoped("PETANI", farmerAccount.id, noLogin), false],
    ] as const) {
      assert.equal(!!await db.pumpSensor.findFirst({ where: { id: fast.id, pump: { field: scope } } }), permitted);
      assert.equal(!!await db.actuatorHistory.findFirst({ where: { pumpId, field: scope } }), permitted);
    }
    assert.equal((await ownedSensor({ farmerId: farmer.id }, fast.id))?.id, fast.id);
    assert.equal(await ownedSensor({ farmerId: noLogin.id }, fast.id), null);
    assert.equal(await ownedSensor({ ownerId: group.userId! }, fast.id), null);
    assert.equal((await sensorHistorySummary({}, fast.id, range, "tinggi_air_cm")).total, 2);
    assert.equal((await sensorHistorySummary({ farmerId: farmer.id }, fast.id, range, "tinggi_air_cm")).total, 2);
    assert.equal((await sensorHistorySummary({ farmerId: noLogin.id }, fast.id, range, "tinggi_air_cm")).total, 0);
    assert.equal(await db.sensorLog.count({ where: historyWhere({ farmerId: noLogin.id }, fast.id, range) }), 0);

    const now = new Date();
    await db.sensorLog.createMany({ data: [fast, slow, unlimited].map((sensor) => ({
      sensorId: sensor.id, data: water, recordedAt: new Date(now.getTime() - 10 * 86_400_000),
    })) });
    assert.equal(await runLogRetention(now), 1);
    assert.equal(await db.sensorLog.count({ where: { sensorId: fast.id } }), 2);
    assert.equal(await db.sensorLog.count({ where: { sensorId: slow.id } }), 3);
    assert.equal(await db.sensorLog.count({ where: { sensorId: unlimited.id } }), 2);
  } finally {
    await close?.();
    await setup.query("ROLLBACK");
    await setup.query(`DROP SCHEMA "${schema}" CASCADE`);
    await setup.end();
  }
});
