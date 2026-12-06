import type { Prisma } from "../app/generated/prisma/client.ts";
import { db } from "./db.ts";
import { measurementKeys } from "./sensor-logging-policy.ts";

export const pageSize = 25;
export const jakartaDateTime = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta",
});

export function numericId(value: string | null) {
  const id = /^\d{1,10}$/.test(value ?? "") ? Number(value) : 0;
  return id > 0 && id <= 2_147_483_647 ? id : undefined;
}

export function historyRange(params: URLSearchParams, now = new Date()) {
  function parse(value: string | null, fallback: Date) {
    if (!value) return fallback;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return new Date(NaN);
    const date = new Date(value + ":00+07:00");
    if (!Number.isFinite(date.getTime()) ||
        new Date(date.getTime() + 25_200_000).toISOString().slice(0, 16) !== value) return new Date(NaN);
    return date;
  }
  const end = parse(params.get("end"), new Date(now));
  if (params.get("end")) end.setUTCMinutes(end.getUTCMinutes() + 1);
  const start = parse(params.get("start"), new Date(end.getTime() - 86_400_000));
  return start < end ? { start, end } : null;
}

export type HistoryRange = NonNullable<ReturnType<typeof historyRange>>;

type HistoryScope = number | { ownerId?: number; farmerId?: string };

function historyFieldScope(scope: HistoryScope) {
  return typeof scope === "number" ? { ownerId: scope } : scope;
}

export function historyWhere(scope: HistoryScope, sensorId: number, { start, end }: HistoryRange): Prisma.SensorLogWhereInput {
  return { sensorId, recordedAt: { gte: start, lt: end }, sensor: { pump: { field: historyFieldScope(scope) } } };
}

export function ownedSensor(scope: HistoryScope, id: number) {
  return db.pumpSensor.findFirst({
    where: { id, pump: { field: historyFieldScope(scope) } },
    select: { id: true, name: true, type: true },
  });
}

export async function sensorHistorySummary(scope: HistoryScope, sensorId: number, range: HistoryRange, key: string) {
  const { ownerId, farmerId } = historyFieldScope(scope);
  const { start, end } = range;
  const bucket = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 1000 / 240));
  const rows = await db.$queryRaw<{
    time: number; value: number | null; min: number | null; max: number | null; sum: number | null;
    measured: bigint; total: bigint;
  }[]>`
    SELECT floor(EXTRACT(EPOCH FROM (logs.recorded_at - ${start}::timestamp)) / ${bucket})::float8 AS time,
           AVG(sample.value) AS value, MIN(sample.value) AS min, MAX(sample.value) AS max,
           SUM(sample.value) AS sum, COUNT(sample.value) AS measured, COUNT(*) AS total
    FROM sensor_logs logs
    JOIN "PumpSensor" sensor ON sensor.id = logs.sensor_id
    JOIN "FieldPump" pump ON pump.id = sensor."pumpId"
    JOIN "FarmField" field ON field.id = pump."fieldId"
    CROSS JOIN LATERAL (SELECT CASE WHEN jsonb_typeof(logs.data -> ${key}::text) = 'number'
      THEN (logs.data ->> ${key}::text)::float8 END AS value) sample
    WHERE logs.sensor_id = ${sensorId} AND (${ownerId ?? null}::integer IS NULL OR field."ownerId" = ${ownerId ?? null})
      AND (${farmerId ?? null}::uuid IS NULL OR field."farmerId" = ${farmerId ?? null}::uuid)
      AND logs.recorded_at >= ${start} AND logs.recorded_at < ${end}
    GROUP BY 1 ORDER BY 1
  `;
  let total = 0;
  let measured = 0;
  let sum = 0;
  let min: number | null = null;
  let max: number | null = null;
  const points = rows.flatMap((row) => {
    total += Number(row.total);
    measured += Number(row.measured);
    sum += row.sum ?? 0;
    if (row.min !== null) min = min === null ? row.min : Math.min(min, row.min);
    if (row.max !== null) max = max === null ? row.max : Math.max(max, row.max);
    return row.value === null ? [] : [{ time: start.getTime() + row.time * bucket * 1000, value: row.value }];
  });
  return { points, total, min, max, average: measured ? sum / measured : null };
}

export function measurementKey(type: keyof typeof measurementKeys, requested: string | null) {
  const allowed = measurementKeys[type];
  return requested && allowed.includes(requested) ? requested : allowed[0];
}
