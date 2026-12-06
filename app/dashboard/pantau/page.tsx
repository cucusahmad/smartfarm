import { redirect } from "next/navigation";
import { GeistSans } from "geist/font/sans";
import { db } from "@/lib/db";
import { fieldScope, requireUser } from "@/lib/session";
import { FarmerMonitor } from "./farmer-monitor";

export const instant = false;

export default async function FarmerMonitorPage() {
  const user = await requireUser();
  if (user.role !== "PETANI") redirect("/dashboard/monitoring");

  const fields = await db.farmField.findMany({
    where: fieldScope(user),
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, name: true },
  });

  return <FarmerMonitor fields={fields} username={user.username} fontClassName={GeistSans.className} />;
}
