import { redirect } from "next/navigation";
import { requireManager } from "@/lib/session";

export async function requireSuperadmin() {
  const user = await requireManager();
  if (user.role !== "SUPERADMIN") redirect("/dashboard");
  return user;
}
