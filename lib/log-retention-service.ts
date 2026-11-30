import { db } from "./db.ts";

export async function runLogRetention(now = new Date()) {
  const sensors = await db.pumpSensor.findMany({
    where: { retentionDays: { not: null } },
    select: { id: true },
  });
  let expired = 0;
  for (let offset = 0; offset < sensors.length; offset += 10) {
    const ids = sensors.slice(offset, offset + 10).map(({ id }) => id);
    // Re-read current retention under the same lock used by configuration changes.
    expired += await db.$executeRaw`
      WITH sensor AS (
        SELECT id, retention_days FROM "PumpSensor"
        WHERE id = ANY(${ids}::integer[]) AND retention_days IS NOT NULL
        ORDER BY id FOR UPDATE SKIP LOCKED
      ), expired AS (
        SELECT logs.id FROM sensor CROSS JOIN LATERAL (
          SELECT id FROM sensor_logs WHERE sensor_id = sensor.id
            AND recorded_at < ${now}::timestamp - sensor.retention_days * INTERVAL '1 day'
          ORDER BY recorded_at LIMIT 100
        ) logs
      )
      DELETE FROM sensor_logs WHERE id IN (SELECT id FROM expired)
    `;
  }
  return expired;
}
