import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashToken, sessionCookie, sessionSeconds } from "@/lib/session";

const deriveKey = promisify(scrypt);

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const username = form?.get("username");
  const password = form?.get("password");
  if (typeof username !== "string" || typeof password !== "string" ||
      username.length > 64 || password.length > 128) {
    return new NextResponse(null, { status: 303, headers: { Location: "/login?error=invalid" } });
  }

  try {
    const user = await db.user.findUnique({ where: { username: username.trim() } });
    if (user) {
      const [salt, hash] = user.passwordHash.split(":");
      const expected = Buffer.from(hash, "hex");
      const supplied = await deriveKey(password, salt, expected.length) as Buffer;
      if (timingSafeEqual(supplied, expected)) {
        const token = randomBytes(32).toString("base64url");
        await db.session.create({
          data: { tokenHash: hashToken(token), userId: user.id, expiresAt: new Date(Date.now() + sessionSeconds * 1000) },
        });
        const response = new NextResponse(null, { status: 303, headers: { Location: "/dashboard" } });
        response.cookies.set(sessionCookie, token, {
          httpOnly: true,
          sameSite: "lax",
          secure: new URL(request.url).protocol === "https:",
          path: "/",
          maxAge: sessionSeconds,
        });
        return response;
      }
    }
  } catch (error) {
    console.error("Smart Farm login failed", error);
    return new NextResponse(null, { status: 303, headers: { Location: "/login?error=unavailable" } });
  }
  return new NextResponse(null, { status: 303, headers: { Location: "/login?error=invalid" } });
}
