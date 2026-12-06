import { currentUser, fieldScope } from "@/lib/session";
import { db } from "@/lib/db";
import { measurementKeys } from "@/lib/sensor-logging-policy";
import { historyRange, historyWhere, measurementKey, numericId, ownedSensor, sensorHistorySummary } from "@/lib/sensor-history";

function csvCell(value: string) {
  const safe = /^[\s\u0000-\u001f]*[=+@-]/u.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Sesi diperlukan." }, { status: 401 });
  const params = new URL(request.url).searchParams;
  if (user.role === "PETANI" && params.get("format") === "csv") {
    return Response.json({ error: "Akses ditolak." }, { status: 403 });
  }
  const id = numericId(params.get("sensor"));
  const hours = Number(params.get("hours"));
  const now = new Date();
  const range = [1, 6, 24, 168, 720].includes(hours)
    ? { start: new Date(now.getTime() - hours * 3_600_000), end: now }
    : historyRange(params, now);
  if (!id || !range) return Response.json({ error: "Sensor atau rentang waktu tidak valid." }, { status: 400 });
  const sensor = await ownedSensor(fieldScope(user), id);
  if (!sensor) return Response.json({ error: "Sensor tidak ditemukan." }, { status: 404 });
  const headers = { "Cache-Control": "private, no-store" };
  if (params.get("format") !== "csv") {
    const key = measurementKey(sensor.type, params.get("key"));
    return Response.json(await sensorHistorySummary(fieldScope(user), id, range, key), { headers });
  }

  const where = historyWhere(fieldScope(user), id, range);
  let before = range.end;
  const encoder = new TextEncoder();
  const keys = measurementKeys[sensor.type];
  const columns = ["id", "recorded_at_utc", "created_at_utc", ...keys, "data_json"].join(",");
  const stream = new ReadableStream<Uint8Array>({
    start(controller) { controller.enqueue(encoder.encode(columns + "\r\n")); },
    async pull(controller) {
      const rows = await db.sensorLog.findMany({
        where: { ...where, recordedAt: { gte: range.start, lt: before } },
        orderBy: { recordedAt: "desc" }, take: 500,
      });
      if (rows.length) {
        before = rows[rows.length - 1].recordedAt;
        controller.enqueue(encoder.encode(rows.map((row) => {
          const data = row.data as Record<string, unknown>;
          const metadata = [String(row.id), row.recordedAt.toISOString(), row.createdAt.toISOString()].map(csvCell);
          const values = keys.map((key) => typeof data[key] === "number" ? String(data[key]) : "");
          return [...metadata, ...values, csvCell(JSON.stringify(data))].join(",");
        }).join("\r\n") + "\r\n"));
      }
      if (rows.length < 500) controller.close();
    },
  });
  return new Response(stream, { headers: {
    ...headers, "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="sensor-${id}.csv"`,
  } });
}
