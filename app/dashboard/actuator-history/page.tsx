import Link from "next/link";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";
import { jakartaDateTime } from "@/lib/sensor-history";
import { fieldScope, requireUser } from "@/lib/session";

const pageSize = 50;

export default async function ActuatorHistoryPage({ searchParams }: {
  searchParams: Promise<{ before?: string | string[] }>;
}) {
  const user = await requireUser();

  const { before } = await searchParams;
  const cursor = typeof before === "string" && /^[1-9]\d{0,18}$/.test(before) ? BigInt(before) : undefined;
  const field = fieldScope(user);
  const anchor = cursor && cursor <= BigInt("9223372036854775807")
    ? await db.actuatorHistory.findUnique({ where: { id: cursor, field }, select: { id: true, recordedAt: true } })
    : null;
  const entries = await db.actuatorHistory.findMany({
    where: {
      field,
      ...(anchor ? { OR: [
        { recordedAt: { lt: anchor.recordedAt } },
        { recordedAt: anchor.recordedAt, id: { lt: anchor.id } },
      ] } : {}),
    },
    orderBy: [{ recordedAt: "desc" }, { id: "desc" }],
    take: pageSize + 1,
  });
  const rows = entries.slice(0, pageSize);
  const next = entries.length > pageSize ? rows.at(-1)?.id : undefined;

  return (
    <div className={user.role === "PETANI" ? "mx-auto min-w-0 max-w-6xl space-y-5 p-4" : "min-w-0 space-y-5"}>
      <header>
        {user.role === "PETANI" && <Button variant="outline" asChild className="mb-3"><Link href="/dashboard/pantau">Kembali ke Pantau</Link></Button>}
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">History Pompa</h1>
        <p className="farm-text-muted mt-2 text-sm">
          Status relai dilaporkan oleh perangkat pompa. Debit sensor menampilkan pengukuran terbaru dalam dua menit sebelum waktu laporan.
        </p>
      </header>
      <section className="agri-table-scroll" tabIndex={0} role="region" aria-label="Tabel History Pompa">
        <table className="agri-table">
          <thead>
            <tr className="border-b">
              {["Waktu (WIB)", "Lokasi", "Pompa", "Status", "Daya nominal", "Debit nominal", "Debit sensor"].map((label) =>
                <th className="px-4 py-3" scope="col" key={label}>{label}</th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id.toString()} className="border-b last:border-0">
                <td className="whitespace-nowrap px-4 py-3">{jakartaDateTime.format(row.recordedAt)}</td>
                <td className="px-4 py-3">
                  <div>{row.fieldName}</div>
                  <div className="farm-text-muted">{row.address}</div>
                </td>
                <td className="px-4 py-3">{row.pumpName}</td>
                <td className="whitespace-nowrap px-4 py-3"><span className="agri-badge" data-active={row.status === "ON"}>{row.status}{row.initial ? " (awal)" : ""}</span></td>
                <td className="whitespace-nowrap px-4 py-3">{row.power.toString()} {row.powerUnit}</td>
                <td className="whitespace-nowrap px-4 py-3">{row.flowRate.toString()} L/menit</td>
                <td className="whitespace-nowrap px-4 py-3">
                  {row.measuredFlowRate === null ? "—" : `${row.measuredFlowRate} L/menit`}
                  {row.flowMeasuredAt && <div className="farm-text-muted">{jakartaDateTime.format(row.flowMeasuredAt)}</div>}
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr><td className="farm-text-muted px-4 py-6" colSpan={7}>Belum ada riwayat pompa.</td></tr>
            )}
          </tbody>
        </table>
      </section>
      {(before || next) && (
        <nav className="flex gap-2" aria-label="Halaman History Pompa">
          {before && <Button variant="outline" asChild><Link href="/dashboard/actuator-history">Terbaru</Link></Button>}
          {next && <Button variant="outline" asChild><Link href={`?before=${next}`}>Lebih lama</Link></Button>}
        </nav>
      )}
    </div>
  );
}
