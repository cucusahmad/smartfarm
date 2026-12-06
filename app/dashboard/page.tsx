import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { fieldScope, currentUser } from "@/lib/session";
import { Dashboard } from "./dashboard";
import { LiveMonitor } from "./monitoring/live-monitor";

export const instant = false;

export default async function DashboardPage() {
  const user = await currentUser();
  if (!user) redirect("/login");

  if (user.role === "PETANI") redirect("/dashboard/pantau");

  const fields = await db.farmField.findMany({
    where: fieldScope(user),
    orderBy: { id: "desc" },
    select: {
      id: true,
      name: true,
      area: true,
      pumps: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          name: true,
          active: true,
          automatic: true,
          sensors: { orderBy: { id: "asc" }, select: { id: true, name: true, type: true, active: true, reportingIntervalMs: true } },
        },
      },
    },
  });
  const pumps = fields.flatMap((field) => field.pumps);

  return (
    <>
      <Dashboard summary={{
        fieldCount: fields.length,
        totalArea: fields.reduce((total, field) => total + field.area.toNumber(), 0),
        sensorCount: pumps.reduce((total, pump) => total + pump.sensors.length, 0),
        actuatorCount: pumps.length,
      }} />
      {fields.length ? (
        <div className="space-y-5">
          {fields.map((field) => (
            <section key={field.id} className="farm-panel min-w-0 p-5 sm:p-6">
              <h2 className="mb-4 text-xl font-bold wrap-anywhere">{field.name}</h2>
              <LiveMonitor fieldId={field.id} fieldName={field.name} pumps={field.pumps} dashboard />
            </section>
          ))}
        </div>
      ) : (
        <p className="farm-panel p-5 farm-text-muted">
          Belum ada lahan terdaftar. <Link href="/dashboard/lahan?kelola=tambah#tambah-lahan" className="farm-text-accent underline">Tambah lahan</Link>
        </p>
      )}
    </>
  );
}
