import { sensorMeasurementLabel } from "@/components/sensor-measurement-label";
import Link from "next/link";
import { jakartaDateTime } from "@/lib/sensor-history";
import type { SensorLog } from "@/app/generated/prisma/client";

export function SensorHistoryTable({ rows, columns, before, query, showDiagnostics }: {
  rows: SensorLog[]; columns: string[]; before?: string; query: string; showDiagnostics: boolean;
}) {
  const first = new URLSearchParams(query);
  const paginated = first.has("before");
  first.delete("before");
  const next = new URLSearchParams(query);
  if (before) next.set("before", before);
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Pengukuran</h2>
      {!rows.length && <p className="text-sm">Tidak ada pengukuran pada halaman ini.</p>}
      {!!rows.length && (
      <div className="agri-table-scroll" tabIndex={0} role="region" aria-label="Tabel pengukuran">
        <table className="agri-table">
          <thead><tr className="farm-divider border-b">
            <th className="p-2">Waktu (WIB)</th>
            {columns.map((key) => <th key={key} className="p-2">{sensorMeasurementLabel(key)}</th>)}
            {showDiagnostics && <th className="p-2">Diagnostik</th>}
          </tr></thead>
          <tbody>{rows.map((row) => {
            const data = row.data as Record<string, unknown>;
            return <tr className="farm-divider border-b" key={String(row.id)}>
              <td className="whitespace-nowrap p-2">{jakartaDateTime.format(row.recordedAt)}</td>
              {columns.map((key) => <td className="p-2" key={key}>{typeof data[key] === "number" ? data[key] : "—"}</td>)}
              {showDiagnostics && <td className="p-2"><details><summary className="cursor-pointer">Lihat JSON</summary><code className="block max-w-sm break-all text-xs">{JSON.stringify(data)}</code></details></td>}
            </tr>;
          })}</tbody>
        </table>
      </div>
      )}
      <nav aria-label="Halaman pengukuran" className="flex gap-4 text-sm">
        {paginated && <Link className="underline" href={`?${first}`}>Halaman pertama</Link>}
        {before && <Link className="underline" href={`?${next}`}>Halaman berikutnya</Link>}
      </nav>
    </section>
  );
}
