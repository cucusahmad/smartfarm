import { db } from "@/lib/db";
import { requireSuperadmin } from "@/lib/superadmin";
import { AccountDirectory } from "./account-directory";

export const instant = false;

export default async function AccountsPage({ searchParams }: {
  searchParams: Promise<{ edit?: string; status?: string }>;
}) {
  const actor = await requireSuperadmin();
  const [accounts, { edit, status }] = await Promise.all([
    db.user.findMany({
      orderBy: [{ deletedAt: { sort: "asc", nulls: "first" } }, { username: "asc" }],
      select: { id: true, username: true, role: true, createdAt: true, deletedAt: true },
    }),
    searchParams,
  ]);

  return <AccountDirectory accounts={accounts} edit={edit} status={status} actorId={actor.id} />;
}
