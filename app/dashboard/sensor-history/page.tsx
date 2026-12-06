import { db } from "@/lib/db";
import { fieldScope, requireManager } from "@/lib/session";
import { historyRange, historyWhere, measurementKey, numericId, pageSize, sensorHistorySummary } from "@/lib/sensor-history";
import { measurementKeys } from "@/lib/sensor-logging-policy";
import { Button } from "@/components/ui/button";
import { SensorHistoryChart } from "@/components/sensor-history-chart";
import { SensorHistoryFilter } from "./sensor-history-filter";
import { SensorHistoryTable } from "./sensor-history-table";
import { LoggingServiceStatus } from "./logging-service-status";

export const instant = false;

const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 3 });

export default async function SensorHistoryPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireManager();

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) if (typeof value === "string") params.set(key, value);
  const [fields, status] = await Promise.all([
    db.farmField.findMany({
      where: fieldScope(user), orderBy: { name: "asc" },
      select: { id: true, name: true, pumps: { select: {
        sensors: { select: { id: true, name: true, type: true }, orderBy: { name: "asc" } },
      } } },
    }),
    user.role === "SUPERADMIN" ? db.sensorLoggingStatus.findUnique({ where: { id: 1 } }) : null,
  ]);
  const sensors = fields.flatMap((field) => field.pumps.flatMap((pump) =>
    pump.sensors.map((sensor) => ({ ...sensor, fieldId: field.id }))));
  const field = params.get("field") ?? "";
  const type = params.get("type") ?? "";
  const candidates = sensors.filter((sensor) => (!field || String(sensor.fieldId) === field) && (!type || sensor.type === type));
  const sensor = params.has("sensor")
    ? candidates.find((item) => item.id === numericId(params.get("sensor")))
    : candidates[0];
  const now = new Date();
  const range = historyRange(params, now);
  const key = sensor ? measurementKey(sensor.type, params.get("key") ?? (sensor.type === "WATER_LEVEL" ? "tinggi_air_cm" : null)) : "";
  const before = new Date(params.get("before") ?? "");
  const pagedRange = range && before > range.start && before < range.end ? { ...range, end: before } : range;
  const result = sensor && range && pagedRange ? await Promise.all([
    sensorHistorySummary(fieldScope(user), sensor.id, range, key),
    db.sensorLog.findMany({
      where: historyWhere(fieldScope(user), sensor.id, pagedRange), orderBy: { recordedAt: "desc" }, take: pageSize + 1,
    }),
  ]) : null;

  const filter = { field, type, sensor: String(sensor?.id ?? ""), key, start: params.get("start") ?? "", end: params.get("end") ?? "" };
  const query = new URLSearchParams(filter);
  const beforeValue = params.get("before");
  if (beforeValue) query.set("before", beforeValue);
  const exportQuery = new URLSearchParams({ ...filter, format: "csv" });

  return (
    <div className="min-w-0 space-y-5">
      <header>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Histori Sensor</h1>
        {user.role === "SUPERADMIN" && <LoggingServiceStatus checkedAt={status?.checkedAt} errors={status?.errors} now={now} />}
      </header>
      <SensorHistoryFilter key={JSON.stringify(filter)} fields={fields} sensors={sensors} initial={filter} />
      {!range && <p role="alert">Rentang tanggal dan waktu tidak valid.</p>}
      {!sensor && <p>Tidak ada sensor yang cocok dengan filter.</p>}
      {sensor && result && (
        <section className="farm-panel min-w-0 space-y-5 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">{sensor.name}</h2>
            <Button asChild variant="outline"><a href={`/api/sensor-history?${exportQuery}`}>Export CSV</a></Button>
          </div>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {([["Minimum", result[0].min], ["Maksimum", result[0].max], ["Rata-rata", result[0].average], ["Total pengukuran", result[0].total]] as const).map(([label, value]) =>
              <div key={label} className="farm-inset farm-divider rounded-lg border p-3"><dt className="farm-text-muted text-sm">{label}</dt><dd className="text-lg font-semibold">{value === null ? "—" : number.format(value)}</dd></div>)}
          </dl>
          <SensorHistoryChart points={result[0].points} parameter={key} />
          <SensorHistoryTable showDiagnostics={user.role === "SUPERADMIN"} rows={result[1].slice(0, pageSize)} columns={measurementKeys[sensor.type]}
            before={result[1].length > pageSize ? result[1][pageSize - 1].recordedAt.toISOString() : undefined} query={query.toString()} />
        </section>
      )}
    </div>
  );
}
