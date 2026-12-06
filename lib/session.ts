import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { db } from "@/lib/db";

export const sessionCookie = "smartfarm_session";
export const sessionSeconds = 60 * 60 * 24 * 7;

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function currentUser() {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return null;

  await connection();
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token), expiresAt: { gt: new Date() } },
    select: { user: { select: { id: true, username: true, role: true } } },
  });
  return session?.user ?? null;
}

export type SessionUser = NonNullable<Awaited<ReturnType<typeof currentUser>>>;

export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireManager() {
  const user = await requireUser();
  if (user.role === "PETANI") redirect("/dashboard");
  return user;
}

export function fieldScope(user: SessionUser) {
  if (user.role === "SUPERADMIN") return {};
  return user.role === "PETANI" ? { farmerId: user.id } : { ownerId: user.id };
}

export function farmerScope(user: SessionUser) {
  return { role: "PETANI" as const, ...(user.role === "POKTAN" ? { poktanId: user.id } : {}) };
}
