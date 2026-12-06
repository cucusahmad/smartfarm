import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireManager } from "@/lib/session";
import { AccountDirectory } from "./account-directory";

export const instant = false;

export default async function AccountsPage({ searchParams }: {
  searchParams: Promise<{ edit?: string; status?: string }>;
}) {
  const user = await requireManager();
  if (user.role !== "SUPERADMIN") redirect("/dashboard");

  const [accounts, { edit, status }] = await Promise.all([
    db.user.findMany({
      where: { role: { in: ["SUPERADMIN", "POKTAN"] } },
      orderBy: { username: "asc" },
      select: { id: true, name: true, username: true, phone: true, role: true },
    }),
    searchParams,
  ]);

  return <AccountDirectory kind="staff" accounts={accounts} edit={edit} saved={status === "saved"} />;
}
