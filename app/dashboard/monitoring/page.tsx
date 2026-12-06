import Link from "next/link";
import { redirect } from "next/navigation";
import { MapPin } from "lucide-react";
import { db } from "@/lib/db";
import { fieldScope, currentUser } from "@/lib/session";
import { LiveMonitor } from "./live-monitor";

export const instant = false;

export default async function MonitoringPage() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role === "PETANI") redirect("/dashboard/pantau");

  const fields = await db.farmField.findMany({
    where: fieldScope(user),
    orderBy: { id: "desc" },
    select: {
      id: true,
      name: true,
      address: true,
      pumps: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          name: true,
          active: true,
          automatic: true,
          sensors: {
            orderBy: { id: "asc" },
            select: { id: true, name: true, type: true, active: true, reportingIntervalMs: true },
          },
        },
      },
    },
  });

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Live Monitor</h1>

      {fields.length === 0 ? (
        <div className="farm-panel mt-6 p-5">
          <p className="farm-text-muted">Belum ada lahan terdaftar.</p>
          <Link href="/dashboard/lahan?kelola=tambah#tambah-lahan" className="farm-button-primary mt-4 inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-bold">
            Tambah lahan
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid items-start gap-4 xl:grid-cols-2">
          {fields.map((field) => (
            <article key={field.id} id={`lahan-${field.id}`} aria-labelledby={`field-${field.id}`} className="farm-panel min-w-0 scroll-mt-24 p-5 sm:p-6">
              <h2 id={`field-${field.id}`} className="text-xl font-bold wrap-anywhere">{field.name}</h2>
              <p className="farm-text-muted mt-2 flex items-start gap-2 text-sm wrap-anywhere">
                <MapPin size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0">{field.address}</span>
              </p>

              <LiveMonitor fieldId={field.id} fieldName={field.name} pumps={field.pumps} />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
