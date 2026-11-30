import { db } from "@/lib/db";

export function getPump() {
  return db.pump.findUniqueOrThrow({ where: { id: 1 } });
}
