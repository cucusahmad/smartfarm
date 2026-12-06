import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const deriveKey = promisify(scrypt);

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = await deriveKey(password, salt, 64) as Buffer;
  return `${salt}:${hash.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash || !/^[a-f\d]{128}$/i.test(hash)) return false;
  const expected = Buffer.from(hash, "hex");
  const supplied = await deriveKey(password, salt, expected.length) as Buffer;
  return timingSafeEqual(supplied, expected);
}
