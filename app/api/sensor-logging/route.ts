import { db } from "@/lib/db";
import { numericId } from "@/lib/sensor-history";
import { validateLoggingSettings } from "@/lib/sensor-logging-policy";
import { fieldScope, currentUser } from "@/lib/session";

const select = {
  id: true,
  active: true,
  loggingEnabled: true,
  loggingIntervalSeconds: true,
  retentionDays: true,
  firebasePath: true,
  lastLoggedAt: true,
} as const;

async function settingsScope(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Sesi diperlukan." }, { status: 401 });
  if (user.role === "PETANI") return Response.json({ error: "Akses ditolak." }, { status: 403 });
  const id = numericId(new URL(request.url).searchParams.get("sensor"));
  if (!id) return Response.json({ error: "ID sensor tidak valid." }, { status: 400 });
  return { id, pump: { field: fieldScope(user) } };
}

function settingsResponse(settings: unknown) {
  if (!settings) return Response.json({ error: "Sensor tidak ditemukan." }, { status: 404 });
  return Response.json(settings, { headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: Request) {
  const where = await settingsScope(request);
  if (where instanceof Response) return where;
  return settingsResponse(await db.pumpSensor.findFirst({ where, select }));
}

export async function PUT(request: Request) {
  const where = await settingsScope(request);
  if (where instanceof Response) return where;
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return Response.json({ error: "Gunakan application/json." }, { status: 415 });
  }

  const data = validateLoggingSettings(await request.json().catch(() => null));
  if (!data) return Response.json({ error: "Pengaturan logging tidak valid." }, { status: 400 });

  const [settings] = await db.pumpSensor.updateManyAndReturn({
    where: { ...where, OR: [{ type: { not: "WATER_LEVEL" } }, { firebasePath: data.firebasePath }] },
    data, select,
  });
  return settingsResponse(settings);
}
