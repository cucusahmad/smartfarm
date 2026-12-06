import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";

import { getPump } from "@/lib/pump";

export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Silakan masuk." }, { status: 401 });
  if (user.role !== "SUPERADMIN") return Response.json({ error: "Akses ditolak." }, { status: 403 });
  return Response.json(await getPump());
}

export async function PATCH(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Silakan masuk." }, { status: 401 });
  if (user.role !== "SUPERADMIN") return Response.json({ error: "Akses ditolak." }, { status: 403 });

  const data = await request.json().catch(() => null);
  if (typeof data?.automatic === "boolean" && data.active === undefined) {
    return Response.json(await db.pump.update({
      where: { id: 1 },
      data: { automatic: data.automatic, active: false },
    }));
  }
  if (typeof data?.active === "boolean" && data.automatic === undefined) {
    const result = await db.pump.updateManyAndReturn({
      where: { id: 1, automatic: false },
      data: { active: data.active },
    });
    if (!result.length) {
      return Response.json({ error: "Pilih mode manual untuk mengubah status pompa." }, { status: 409 });
    }
    return Response.json(result[0]);
  }
  return Response.json({ error: "Pengaturan pompa tidak valid." }, { status: 400 });
}
