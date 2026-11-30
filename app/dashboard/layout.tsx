import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { DashboardShell } from "./dashboard-shell";

export const instant = false;

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/login");

  return <DashboardShell username={user.username}>{children}</DashboardShell>;
}
