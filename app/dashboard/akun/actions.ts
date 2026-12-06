"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { numericId } from "@/lib/sensor-history";
import { farmerScope, requireManager } from "@/lib/session";

function read(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

export async function saveAccount(kind: "staff" | "farmer", id: number | null, _previous: string, form: FormData) {
  const user = await requireManager();
  if (kind !== "farmer" && (kind !== "staff" || user.role !== "SUPERADMIN")) {
    return "Anda tidak memiliki akses untuk mengelola akun ini.";
  }

  const isFarmer = kind === "farmer";
  const name = read(form, "name").trim();
  const phone = read(form, "phone").trim().replace(/[\s-]/g, "");
  const username = read(form, "username").trim() || (isFarmer ? phone : "");
  const password = read(form, "password") || (isFarmer && id === null ? "12345678" : "");
  if (name.length > 100 || (isFarmer && (!name || !/^\+?\d{8,15}$/.test(phone)))) {
    return "Isi nama dan nomor HP petani yang valid.";
  }
  if (!username || username.length > 64 || /\s/.test(username)) return "Isi username yang valid tanpa spasi.";
  if ((password || id === null) && (password.length < 8 || password.length > 128)) {
    return "Kata sandi harus berisi 8?128 karakter.";
  }

  const staffRole = read(form, "role");
  if (!isFarmer && id === null && staffRole !== "SUPERADMIN" && staffRole !== "POKTAN") return "Pilih role akun.";
  const role = isFarmer ? "PETANI" : staffRole === "SUPERADMIN" ? "SUPERADMIN" : "POKTAN";
  const poktanId = isFarmer && id === null
    ? user.role === "POKTAN" ? user.id : numericId(read(form, "poktanId"))
    : undefined;
  if (isFarmer && id === null && (!poktanId || !await db.user.findFirst({
    where: { id: poktanId, role: "POKTAN" }, select: { id: true },
  }))) return "Pilih akun Poktan.";

  const data = { name: name || null, username, ...(isFarmer ? { phone } : {}) };
  try {
    if (id === null) {
      await db.user.create({ data: { ...data, role, poktanId, passwordHash: await hashPassword(password) } });
    } else {
      const where = isFarmer ? farmerScope(user) : { role: { in: ["SUPERADMIN", "POKTAN"] as ("SUPERADMIN" | "POKTAN")[] } };
      const passwordHash = password ? await hashPassword(password) : undefined;
      const found = await db.$transaction(async (tx) => {
        const updated = await tx.user.updateMany({ where: { id, ...where }, data: { ...data, passwordHash } });
        if (updated.count && passwordHash) await tx.session.deleteMany({ where: { userId: id } });
        return updated.count;
      });
      if (!found) return "Akun tidak ditemukan.";
    }
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return "Username sudah dipakai.";
    }
    throw error;
  }
  const path = isFarmer ? "/dashboard/petani" : "/dashboard/akun";
  revalidatePath("/dashboard", "layout");
  redirect(path + "?status=saved");
}
