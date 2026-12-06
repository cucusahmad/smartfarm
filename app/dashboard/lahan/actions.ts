"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@/app/generated/prisma/client";
import { db } from "@/lib/db";
import { firebaseDeviceKey } from "@/lib/monitoring";
import { initializePumpTelemetry } from "@/lib/pump-telemetry";
import { farmerScope, fieldScope, requireManager, requireUser } from "@/lib/session";
import { isPaddyType } from "./paddy-types";
import { pumpMeasurements, pumpPowerSources, pumpPowerUnits } from "./pump-fields";
import { isSensorType } from "./sensor-types";
import { loggingSettings } from "@/lib/sensor-logging-policy";
import { isUuid } from "@/lib/uuid";

function readText(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function saveField(id: number | null, _previous: string, form: FormData) {
  const user = await requireManager();

  const read = (key: string) => readText(form, key);
  const name = read("name");
  const area = read("area").replace(",", ".");
  const address = read("address");
  const commodity = read("commodity");
  const soilType = read("soilType");
  const paddyType = read("paddyType");
  if (!name || name.length > 100 || !address || address.length > 250 ||
      !commodity || commodity.length > 100 || !soilType || soilType.length > 100 ||
      !/^\d{1,12}(?:\.\d{1,2})?$/.test(area) || Number(area) <= 0 || !isPaddyType(paddyType)) {
    return "Periksa kembali isian. Luas harus lebih dari 0 m² dan maksimal dua angka desimal.";
  }

  const farmerId = read("farmerId");
  if (farmerId ? !isUuid(farmerId) : id === null) return "Pilih pemilik lahan.";
  const data = { name, area, address, commodity, soilType, paddyType };
  const error = await saveWithRetry(async (tx) => {
    const farmer = farmerId ? await tx.petani.findFirst({
      where: { id: farmerId, ...farmerScope(user) },
      select: { poktan: { select: { userId: true } } },
    }) : null;
    if (farmerId && !farmer) return "Petani tidak ditemukan dalam kelompok yang dapat dikelola.";
    const ownerId = farmer?.poktan.userId;
    const assignment = ownerId ? { farmerId, ownerId } : undefined;
    if (id === null) {
      if (!assignment) return "Pilih petani yang sudah memiliki Poktan.";
      await tx.farmField.create({ data: { ...data, ...assignment } });
    } else {
      const result = await tx.farmField.updateMany({
        where: { id, ...fieldScope(user), ...(farmerId && !assignment ? { farmerId } : {}) },
        data: { ...data, ...assignment },
      });
      if (!result.count) return "Lahan tidak ditemukan atau Poktan pemilik belum ditetapkan.";
    }
    return "";
  });
  if (error) return error;
  revalidatePath("/dashboard/lahan");
  revalidatePath("/dashboard");
  redirect("/dashboard/lahan?status=saved");
}

export async function deleteField(id: number) {
  const user = await requireManager();

  const result = await db.farmField.deleteMany({ where: { id, ...fieldScope(user) } });
  if (!result.count) return "Lahan tidak ditemukan.";
  revalidatePath("/dashboard/lahan");
  revalidatePath("/dashboard");
  redirect("/dashboard/lahan?status=deleted");
}

async function saveWithRetry(write: (tx: Prisma.TransactionClient) => Promise<string>, timeout?: number) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await db.$transaction(write, { isolationLevel: "Serializable", timeout });
    } catch (error) {
      if (!error || typeof error !== "object" || !("code" in error) || error.code !== "P2034") throw error;
      if (attempt === 2) return "Data sedang diperbarui. Silakan coba lagi.";
    }
  }
}

function finishDeviceChange(query: string): never {
  revalidatePath("/dashboard/lahan");
  revalidatePath("/dashboard");
  redirect("/dashboard/lahan?" + query);
}

export async function saveFieldPump(fieldId: number, id: number | null, _previous: string, form: FormData) {
  const user = await requireManager();

  const name = readText(form, "name");
  const pumpType = readText(form, "pumpType");
  const powerSource = readText(form, "powerSource");
  const powerUnit = readText(form, "powerUnit");
  const mode = readText(form, "mode");
  const status = readText(form, "status");
  if (!name || name.length > 100 || !pumpType || pumpType.length > 100 ||
      !pumpPowerSources.includes(powerSource) || !pumpPowerUnits.includes(powerUnit) ||
      !["automatic", "manual"].includes(mode) || !["on", "off"].includes(status)) {
    return "Periksa kembali identitas dan pengaturan pompa.";
  }
  if (!firebaseDeviceKey(name)) {
    return "Gunakan nama pompa yang sama dengan key di Firebase, tanpa titik, #, $, kurung siku, atau garis miring.";
  }

  const measurements = pumpMeasurements.map(({ key }) => readText(form, key).replace(",", "."));
  if (measurements.some((value) => !/^\d{1,10}(?:\.\d{1,4})?$/.test(value) || Number(value) <= 0)) {
    return "Daya, diameter pipa, debit, dan head harus lebih dari nol dengan maksimal empat angka desimal.";
  }
  const [power, inlet, outlet, flowRate, maxHead] = measurements;

  const data = {
    name, pumpType, powerSource, powerUnit, power, inlet, outlet, flowRate, maxHead,
    automatic: mode === "automatic",
    active: status === "on",
  };
  const error = await saveWithRetry(async (tx) => {
    const field = await tx.farmField.findUnique({ where: { id: fieldId, ...fieldScope(user) }, select: { ownerId: true } });
    if (!field) return "Lahan tidak ditemukan.";

    const conflictingPump = await tx.fieldPump.findFirst({
      where: { name, id: id === null ? undefined : { not: id } },
      select: { id: true },
    });
    if (conflictingPump) return "Nama pompa tidak tersedia. Gunakan key Firebase yang unik.";

    const ownedPumps = await tx.fieldPump.findMany({
      where: { field: { ownerId: field.ownerId }, id: id === null ? undefined : { not: id } },
      select: { id: true, name: true, automatic: true },
    });
    if (ownedPumps.some((pump) => pump.name.trim().toLowerCase() === name.toLowerCase())) {
      return "Nama pompa sudah dipakai. Gunakan nama lain.";
    }

    if (id === null) {
      try {
        await initializePumpTelemetry(name);
      } catch (error) {
        console.error("Gagal menyiapkan data pompa di Firebase", error);
        return "Data pompa gagal disiapkan di Firebase. Silakan coba lagi.";
      }
      await tx.fieldPump.create({ data: { ...data, fieldId } });
    } else {
      const current = ownedPumps.find((pump) => pump.id === id);
      const result = await tx.fieldPump.updateMany({
        where: { id, fieldId, field: fieldScope(user) },
        data: {
          ...data,
          ...(current?.automatic !== data.automatic && { countdownStartedAt: null, offAt: null }),
          ...(current?.name !== name && { runningSince: null, countdownStartedAt: null, offAt: null }),
        },
      });
      if (!result.count) return "Pompa tidak ditemukan.";
    }
    return "";
  }, id === null ? 15_000 : undefined);
  if (error) return error;
  finishDeviceChange(`status=pump-saved&lahan=${fieldId}&kelola=pompa#kelola-lahan`);
}

export async function savePumpSensor(pumpId: number, id: number | null, _previous: string, form: FormData) {
  const user = await requireManager();

  const name = readText(form, "name");
  const type = readText(form, "type");
  if (!name || name.length > 100 || (id === null && !firebaseDeviceKey(name)) || !isSensorType(type)) {
    return "Isi nama sensor dan pilih jenis sensor yang tersedia.";
  }
  const reportingIntervalMs = Number(readText(form, "reportingIntervalMs"));
  if (!Number.isInteger(reportingIntervalMs) || reportingIntervalMs < 1000 || reportingIntervalMs > 3_600_000) {
    return "Isi interval kirim perangkat antara 1000 dan 3600000 milidetik.";
  }
  const logging = loggingSettings(form);
  if (!logging) return "Periksa Firebase path, interval logging, dan retensi.";

  const error = await saveWithRetry(async (tx) => {
    const pump = await tx.fieldPump.findUnique({
      where: { id: pumpId, field: fieldScope(user) }, select: { id: true },
    });
    if (!pump) return "Pompa tidak ditemukan.";

    const existing = await tx.pumpSensor.findFirst({
      where: { name: { equals: name, mode: "insensitive" }, id: id === null ? undefined : { not: id } },
      select: { id: true },
    });
    if (existing) {
      return "Nama sensor sudah dipakai. Gunakan nama lain.";
    }

    if (id === null) {
      await tx.pumpSensor.create({ data: { name, type, pumpId, reportingIntervalMs, ...logging } });
    } else {
      const result = await tx.pumpSensor.updateMany({
        where: { id, pumpId, pump: { field: fieldScope(user) } },
        data: { name, type, reportingIntervalMs, ...logging },
      });
      if (!result.count) return "Sensor tidak ditemukan.";
    }
    return "";
  });
  if (error) return error;
  finishDeviceChange(`status=sensor-saved&pompa=${pumpId}#sensor-pompa-${pumpId}`);
}

export async function deleteFieldPump(fieldId: number, id: number) {
  const user = await requireManager();

  const result = await db.fieldPump.deleteMany({ where: { id, fieldId, field: fieldScope(user) } });
  if (!result.count) return "Pompa tidak ditemukan.";
  finishDeviceChange(`status=pump-deleted&lahan=${fieldId}&kelola=pompa#kelola-lahan`);
}

export async function deletePumpSensor(pumpId: number, id: number) {
  const user = await requireManager();

  const result = await db.pumpSensor.deleteMany({ where: { id, pumpId, pump: { field: fieldScope(user) } } });
  if (!result.count) return "Sensor tidak ditemukan.";
  finishDeviceChange(`status=sensor-deleted&pompa=${pumpId}#sensor-pompa-${pumpId}`);
}

export async function updateFieldPump(id: number, change: { automatic?: boolean; active?: boolean }) {
  const user = await requireUser();

  const automatic = change?.automatic;
  const active = change?.active;
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) return null;

  const modeChange = typeof automatic === "boolean" && active === undefined;
  const statusChange = typeof active === "boolean" && automatic === undefined;
  if (!modeChange && !statusChange) return null;
  const pump = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "FieldPump" WHERE id = ${id} FOR UPDATE`;
    const where = { id, field: fieldScope(user), ...(statusChange ? { automatic: false } : {}) };
    const current = await tx.fieldPump.findUnique({
      where,
      select: { id: true, active: true, automatic: true, runningSince: true },
    });
    if (!current) return null;
    if (modeChange && current.automatic === automatic) return current;
    const [updated] = await tx.fieldPump.updateManyAndReturn({
      where,
      data: modeChange
        ? { automatic, active: !!current.runningSince, countdownStartedAt: null, offAt: null }
        : { active, countdownStartedAt: null, offAt: null },
      select: { id: true, automatic: true, active: true },
    });
    return updated;
  });

  return pump ? { id: pump.id, automatic: pump.automatic, active: pump.active, savedAt: Date.now() } : null;
}

