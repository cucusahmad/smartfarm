"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { farmerScope, requireManager } from "@/lib/session";
import { requireSuperadmin } from "@/lib/superadmin";
import { isUuid } from "@/lib/uuid";

export async function saveFarmer(id: string | null, flow: { accountRequired: boolean; fromField: boolean }, _previous: string, form: FormData) {
  const manager = await requireManager();
  if (flow.accountRequired && manager.role !== "SUPERADMIN") return "Akses ditolak.";
  const read = (key: string) => String(form.get(key) ?? "").trim();
  const namaPetani = read("namaPetani");
  const noHp = read("noHp").replace(/[\s-]/g, "");
  const alamat = read("alamat");
  const nik = read("nik") || null;
  const statusAktif = form.get("statusAktif") === "on";
  if (!namaPetani || namaPetani.length > 100 || !/^\+?\d{8,15}$/.test(noHp) || !alamat || alamat.length > 250) {
    return "Isi nama, nomor HP, dan alamat petani yang valid.";
  }
  if (nik && !/^\d{16}$/.test(nik)) return "NIK harus berisi 16 angka.";
  const requestedGroup = read("poktanId");
  if ((id && !isUuid(id)) || (requestedGroup && !isUuid(requestedGroup))) return "Periksa kembali petani dan kelompok yang dipilih.";

  const username = read("username") || noHp;
  const password = String(form.get("password") ?? "");
  const createLogin = flow.accountRequired || form.get("createLogin") === "on";
  if (username.length > 64 || /\s/.test(username)) return "Isi username yang valid tanpa spasi.";
  if ((password || createLogin) && (password.length < 8 || password.length > 128)) {
    return "Kata sandi harus berisi 8–128 karakter.";
  }
  const requestedAccount = read("accountId");
  const accountId = requestedAccount ? Number(requestedAccount) : undefined;
  if (accountId !== undefined && (
    manager.role !== "SUPERADMIN" || createLogin || password ||
    !Number.isSafeInteger(accountId) || accountId < 1 || accountId > 2147483647
  )) return "Pilih akun Petani yang valid.";
  const passwordHash = password ? await hashPassword(password) : undefined;

  try {
    const error = await db.$transaction(async (tx) => {
      const current = id ? await tx.petani.findFirst({
        where: { id, ...farmerScope(manager) },
        select: { poktanId: true, user: { select: { id: true, deletedAt: true } } },
      }) : null;
      if (id && !current) return "Petani tidak ditemukan.";
      if (current?.user && (createLogin || password)) return "Kelola kata sandi melalui Manajemen Akun.";
      const group = manager.role === "POKTAN"
        ? await tx.poktan.findUnique({ where: { userId: manager.id }, select: { id: true, userId: true } })
        : requestedGroup
          ? await tx.poktan.findFirst({
              where: { id: requestedGroup },
              select: { id: true, userId: true },
            })
          : null;
      const poktanId = group?.id ?? current?.poktanId;
      if (!poktanId || (requestedGroup && !group)) return "Pilih Poktan yang valid.";
      if (flow.fromField && !id && !group?.userId) return "Pilih Poktan yang sudah memiliki akun login.";

      if (accountId !== undefined) {
        const account = await tx.user.findUnique({
          where: { id: accountId, role: "PETANI", deletedAt: null, petani: null },
          select: { id: true },
        });
        if (!account || (current?.user && !current.user.deletedAt)) return "Akun Petani tidak tersedia.";
      }
      if (id && group && !group.userId && poktanId !== current?.poktanId &&
          await tx.farmField.count({ where: { farmerId: id } })) {
        return "Tautkan akun ke Poktan tujuan sebelum memindahkan petani yang memiliki lahan.";
      }

      const data = { namaPetani, noHp, alamat, nik, statusAktif };
      const newLogin = accountId !== undefined
        ? { connect: { id: accountId } }
        : createLogin && !current?.user && passwordHash
          ? { create: { username, passwordHash, role: "PETANI" as const } }
          : undefined;
      if (id) {
        await tx.petani.update({
          where: { id, ...farmerScope(manager) },
          data: {
            ...data, poktan: { connect: { id: poktanId } },
            user: newLogin,
          },
        });
        if (group?.userId && poktanId !== current?.poktanId) {
          await tx.farmField.updateMany({ where: { farmerId: id }, data: { ownerId: group.userId } });
        }
      } else {
        const farmer = await tx.petani.create({
          data: { ...data, poktan: { connect: { id: poktanId } }, user: newLogin },
          select: { id: true },
        });
        return { farmerId: farmer.id };
      }
      return "";
    }, { isolationLevel: "Serializable" });
    if (typeof error === "string" && error) return error;
    if (flow.fromField && typeof error === "object") {
      revalidatePath("/dashboard", "layout");
      redirect(`/dashboard/lahan?kelola=tambah&pemilik=${error.farmerId}#tambah-lahan`);
    }
  } catch (error) {
    if (error && typeof error === "object" && "code" in error) {
      if (error.code === "P2002") return "Username sudah dipakai.";
      if (error.code === "P2025") return "Petani atau kelompok tidak ditemukan.";
      if (error.code === "P2034") return "Data sedang diperbarui. Silakan coba lagi.";
    }
    throw error;
  }
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/petani?status=saved");
}

export async function deleteFarmer(id: string) {
  await requireSuperadmin();
  if (!isUuid(id)) return "Petani tidak ditemukan.";
  try {
    await db.petani.delete({ where: { id } });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2025") {
      return "Petani tidak ditemukan.";
    }
    throw error;
  }
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/petani?status=deleted");
}
