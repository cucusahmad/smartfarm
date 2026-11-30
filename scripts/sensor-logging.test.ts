import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import pg from "pg";
import { due, firebasePath, loggingSettings, validReading } from "../lib/sensor-logging-policy.ts";

const water = { level_persen: 34, tinggi_air_cm: 16, jarak_cm: 12, metadata: { unit: "cm" } };

test("validasi interval, retensi, path, dan pembacaan Firebase", () => {
  const now = Date.now();
  assert.equal(due(new Date(now - 4999), 5, now), false);
  assert.equal(due(new Date(now - 5000), 5, now), true);
  assert.equal(validReading({ ...water, updated_at: now }, "WATER_LEVEL", now)?.getTime(), now);
  assert.ok(validReading({ ...water, updated_at: Math.floor(now / 1000) }, "WATER_LEVEL", now));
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

test("migrasi, logging paralel, histori, dan retensi pada schema PostgreSQL terisolasi", async () => {
  const url = new URL(process.env.SENSOR_TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? "");
  const schema = "sensor_logging_test_" + randomUUID().replaceAll("-", "");
  const setup = new pg.Client({ connectionString: url.href, connectionTimeoutMillis: 5000 });
  await setup.connect();
  await setup.query(`CREATE SCHEMA "${schema}"`);
  let close: (() => Promise<void>) | undefined;
  try {
    await setup.query(`SET search_path TO "${schema}"`);
    const migrations = new URL("../prisma/migrations/", import.meta.url);
    for (const entry of (await readdir(migrations)).filter((name) => /^\d/u.test(name)).sort()) {
      if (entry.endsWith("_sensor_logging")) continue;
      await setup.query(await readFile(new URL(entry + "/migration.sql", migrations), "utf8"));
    }
    await setup.query(`
      INSERT INTO "FarmField" ("ownerId", name, area, address, commodity, "soilType", "paddyType") VALUES (1,'Sawah',1,'A','Padi','Tanah','IRRIGATED');
      INSERT INTO "FieldPump" ("fieldId",name,"pumpType","powerSource",power,"powerUnit",inlet,outlet,"flowRate","maxHead",automatic,active)
        VALUES (1,'Pompa','Sentrifugal','Listrik',1,'kW',1,1,1,1,true,false);
      INSERT INTO "PumpSensor" ("pumpId",name,type) VALUES (1,'Lama','WATER_LEVEL');
    `);
    await setup.query(await readFile(new URL("20261128000000_sensor_logging/migration.sql", migrations), "utf8"));
    url.searchParams.set("schema", schema);
    url.searchParams.set("options", `-c search_path=${schema}`);
    process.env.DATABASE_URL = url.href;
    const { db } = await import("../lib/db.ts");
    close = () => db.$disconnect();
    const { SensorLoggingService, parsePathGrants } = await import("../services/sensor-logging.service.ts");
    const { runLogRetention } = await import("../lib/log-retention-service.ts");
    const { sensorHistorySummary, historyRange, ownedSensor } = await import("../lib/sensor-history.ts");

    const old = await db.pumpSensor.findUniqueOrThrow({ where: { id: 1 } });
    assert.equal(old.name, "Lama");
    assert.equal(old.loggingEnabled, true);
    assert.equal(old.loggingIntervalSeconds, 300);
    assert.equal(old.retentionDays, 365);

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
    const summary = await sensorHistorySummary(1, fast.id, range, "level_persen");
    assert.equal(summary.total, 2);
    assert.equal(summary.min, 34);
    assert.equal(summary.max, 34);
    assert.equal(summary.average, 34);
    assert.equal(summary.points.length, 1);
    assert.equal(await ownedSensor(2, fast.id), null);
    assert.equal((await sensorHistorySummary(2, fast.id, range, "level_persen")).total, 0);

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
