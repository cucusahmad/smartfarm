import { db } from "@/lib/db";
import { farmerScope, requireManager } from "@/lib/session";
import { AccountDirectory } from "../akun/account-directory";

export const instant = false;

export default async function FarmersPage({ searchParams }: {
  searchParams: Promise<{ edit?: string; status?: string }>;
}) {
  const user = await requireManager();
  const isAdmin = user.role === "SUPERADMIN";
  const [accounts, groups, { edit, status }] = await Promise.all([
    db.user.findMany({
      where: farmerScope(user),
      orderBy: [{ name: "asc" }, { username: "asc" }],
      select: {
        id: true, name: true, username: true, phone: true, role: true,
        poktan: isAdmin ? { select: { name: true, username: true } } : false,
      },
    }),
    isAdmin ? db.user.findMany({
      where: { role: "POKTAN" },
      orderBy: { username: "asc" },
      select: { id: true, name: true, username: true },
    }) : undefined,
    searchParams,
  ]);

  return <AccountDirectory kind="farmer" accounts={accounts} groups={groups} edit={edit} saved={status === "saved"} />;
}
