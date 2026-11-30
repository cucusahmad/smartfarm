import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashToken, sessionCookie } from "@/lib/session";

export async function POST(request: Request) {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  const response = NextResponse.redirect(new URL("/login", request.url), 303);
  response.cookies.delete(sessionCookie);
  return response;
}
