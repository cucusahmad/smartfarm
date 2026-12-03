"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@/app/generated/prisma/client";
import { db } from "@/lib/db";
import { firebaseDeviceKey } from "@/lib/monitoring";
import { currentUser } from "@/lib/session";
import { isPaddyType } from "./paddy-types";
import { pumpMeasurements, pumpPowerSources, pumpPowerUnits } from "./pump-fields";
import { isSensorType } from "./sensor-types";
import { loggingSettings } from "@/lib/sensor-logging-policy";

function readText(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function saveField(id: number | null, _previous: string, form: FormData) {
  const user = await currentUser();
  if (!user) redirect("/login");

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

  const data = { name, area, address, commodity, soilType, paddyType };
  if (id === null) {
    await db.farmField.create({ data: { ...data, ownerId: user.id } });
  } else {
    const result = await db.farmField.updateMany({ where: { id, ownerId: user.id }, data });
    if (!result.count) return "Lahan tidak ditemukan.";
  }
  revalidatePath("/dashboard/lahan");
  revalidatePath("/dashboard");
  redirect("/dashboard/lahan?status=saved");
}

export async function deleteField(id: number) {
  const user = await currentUser();
  if (!user) redirect("/login");

  const result = await db.farmField.deleteMany({ where: { id, ownerId: user.id } });
  if (!result.count) return "Lahan tidak ditemukan.";
  revalidatePath("/dashboard/lahan");
  revalidatePath("/dashboard");
  redirect("/dashboard/lahan?status=deleted");
}

async function saveDevice(write: (tx: Prisma.TransactionClient) => Promise<string>) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await db.$transaction(write, { isolationLevel: "Serializable" });
    } catch (error) {
      if (!error || typeof error !== "object" || !("code" in error) || error.code !== "P2034") throw error;
      if (attempt === 2) return "Perangkat sedang diperbarui. Silakan coba lagi.";
    }
  }
}

function finishDeviceChange(query: string): never {
  revalidatePath("/dashboard/lahan");
  revalidatePath("/dashboard");
  redirect("/dashboard/lahan?" + query);
}

export async function saveFieldPump(fieldId: number, id: number | null, _previous: string, form: FormData) {
  const user = await currentUser();
  if (!user) redirect("/login");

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
  const error = await saveDevice(async (tx) => {
    const field = await tx.farmField.findUnique({ where: { id: fieldId, ownerId: user.id }, select: { id: true } });
    if (!field) return "Lahan tidak ditemukan.";

    const conflictingPump = await tx.fieldPump.findFirst({
      where: { name, id: id === null ? undefined : { not: id } },
      select: { id: true },
    });
    if (conflictingPump) return "Nama pompa tidak tersedia. Gunakan key Firebase yang unik.";

    const ownedPumps = await tx.fieldPump.findMany({
      where: { field: { ownerId: user.id }, id: id === null ? undefined : { not: id } },
      select: { name: true },
    });
    if (ownedPumps.some((pump) => pump.name.trim().toLowerCase() === name.toLowerCase())) {
      return "Nama pompa sudah dipakai. Gunakan nama lain.";
    }

    if (id === null) {
      await tx.fieldPump.create({ data: { ...data, fieldId } });
    } else {
      const result = await tx.fieldPump.updateMany({ where: { id, fieldId, field: { ownerId: user.id } }, data });
      if (!result.count) return "Pompa tidak ditemukan.";
    }
    return "";
  });
  if (error) return error;
  finishDeviceChange(`status=pump-saved&lahan=${fieldId}&kelola=pompa#kelola-lahan`);
}

export async function savePumpSensor(pumpId: number, id: number | null, _previous: string, form: FormData) {
  const user = await currentUser();
  if (!user) redirect("/login");

  const name = readText(form, "name");
  const type = readText(form, "type");
  if (!name || name.length > 100 || !isSensorType(type)) {
    return "Isi nama sensor dan pilih jenis sensor yang tersedia.";
  }
  const reportingIntervalMs = Number(readText(form, "reportingIntervalMs"));
  if (!Number.isInteger(reportingIntervalMs) || reportingIntervalMs < 1000 || reportingIntervalMs > 3_600_000) {
    return "Isi interval kirim perangkat antara 1000 dan 3600000 milidetik.";
  }
  const logging = loggingSettings(form);
  if (!logging) return "Periksa Firebase path, interval logging, dan retensi.";

  const error = await saveDevice(async (tx) => {
    const pump = await tx.fieldPump.findUnique({
      where: { id: pumpId, field: { ownerId: user.id } }, select: { id: true },
    });
    if (!pump) return "Pompa tidak ditemukan.";

    const ownedSensors = await tx.pumpSensor.findMany({
      where: { pump: { field: { ownerId: user.id } }, id: id === null ? undefined : { not: id } },
      select: { name: true },
    });
    if (ownedSensors.some((sensor) => sensor.name.trim().toLowerCase() === name.toLowerCase())) {
      return "Nama sensor sudah dipakai. Gunakan nama lain.";
    }

    if (id === null) {
      await tx.pumpSensor.create({ data: { name, type, pumpId, reportingIntervalMs, ...logging } });
    } else {
      const result = await tx.pumpSensor.updateMany({
        where: { id, pumpId, pump: { field: { ownerId: user.id } } },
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
  const user = await currentUser();
  if (!user) redirect("/login");

  const result = await db.fieldPump.deleteMany({ where: { id, fieldId, field: { ownerId: user.id } } });
  if (!result.count) return "Pompa tidak ditemukan.";
  finishDeviceChange(`status=pump-deleted&lahan=${fieldId}&kelola=pompa#kelola-lahan`);
}

export async function deletePumpSensor(pumpId: number, id: number) {
  const user = await currentUser();
  if (!user) redirect("/login");

  const result = await db.pumpSensor.deleteMany({ where: { id, pumpId, pump: { field: { ownerId: user.id } } } });
  if (!result.count) return "Sensor tidak ditemukan.";
  finishDeviceChange(`status=sensor-deleted&pompa=${pumpId}#sensor-pompa-${pumpId}`);
}

export async function updateFieldPump(id: number, change: { automatic?: boolean; active?: boolean }) {
  const user = await currentUser();
  if (!user) redirect("/login");

  const automatic = change?.automatic;
  const active = change?.active;
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) return null;

  const modeChange = typeof automatic === "boolean" && active === undefined;
  const statusChange = typeof active === "boolean" && automatic === undefined;
  if (!modeChange && !statusChange) return null;

  const [pump] = await db.fieldPump.updateManyAndReturn({
    where: { id, field: { ownerId: user.id }, ...(statusChange ? { automatic: false } : {}) },
    data: modeChange ? { automatic, active: false } : { active },
    select: { id: true, automatic: true, active: true },
  });

  return pump ?? null;
}

