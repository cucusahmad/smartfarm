import { createHash } from "node:crypto";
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
    select: { user: { select: { id: true, username: true } } },
  });
  return session?.user ?? null;
}
