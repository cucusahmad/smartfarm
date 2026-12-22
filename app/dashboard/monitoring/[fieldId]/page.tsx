import Link from "next/link";
import { notFound } from "next/navigation";
import { GeistSans } from "geist/font/sans";
import { db } from "@/lib/db";
import { fieldScope, requireUser } from "@/lib/session";
import { FarmerMonitor } from "../../pantau/farmer-monitor";
import { LiveMonitor } from "../live-monitor";

export const instant = false;

export default async function FieldMonitor({ params }: { params: Promise<{ fieldId: string }> }) {
  const user = await requireUser();
  const id = Number((await params).fieldId);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) notFound();
  const field = await db.farmField.findFirst({
    where: { ...fieldScope(user), id },
    select: {
      id: true, name: true, address: true,
      pumps: {
        orderBy: { id: "asc" },
        select: {
          id: true, name: true, active: true, automatic: true,
          sensors: {
            orderBy: { id: "asc" },
            select: { id: true, name: true, type: true, active: true, reportingIntervalMs: true },
          },
        },
      },
    },
  });
  if (!field) notFound();
  if (user.role === "PETANI") {
    return <FarmerMonitor key={id} fields={[{ id, name: field.name }]} username={user.username} fontClassName={GeistSans.className} />;
  }
  return <section className="farm-panel min-w-0 p-5">
    <Link className="farm-text-accent text-sm" href="/dashboard">← Ringkasan</Link>
    <h1 className="mt-4 text-2xl font-bold wrap-anywhere">Live Monitor · {field.name}</h1>
    <p className="farm-text-muted my-3 wrap-anywhere">{field.address}</p>
    <LiveMonitor key={id} fieldId={id} fieldName={field.name} pumps={field.pumps} />
  </section>;
}
