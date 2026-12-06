"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireSuperadmin } from "@/lib/superadmin";
import { isUuid } from "@/lib/uuid";
import { poktanFields, type PoktanDetails } from "../akun/poktan-fields";

export async function savePoktan(id: string | null, _previous: string, form: FormData) {
  await requireSuperadmin();
  if (id && !isUuid(id)) return "Poktan tidak ditemukan.";
  const details = {} as PoktanDetails;
  for (const { key, maxLength } of poktanFields) {
    const value = String(form.get(key) ?? "").trim();
    if (!value || value.length > maxLength) return "Lengkapi semua data Poktan.";
    details[key] = value;
  }
  details.noHp = details.noHp.replace(/[\s-]/g, "");
  if (!/^\+?\d{8,15}$/.test(details.noHp)) return "Nomor HP ketua tidak valid.";

  const requestedUser = String(form.get("userId") ?? "");
  const userId = requestedUser ? Number(requestedUser) : undefined;
  if (userId !== undefined && (!Number.isSafeInteger(userId) || userId < 1 || userId > 2147483647)) {
    return "Pilih akun Poktan yang valid.";
  }

  try {
    const error = await db.$transaction(async (tx) => {
      const current = id ? await tx.poktan.findUnique({ where: { id }, select: { userId: true } }) : null;
      if (id && !current) return "Poktan tidak ditemukan.";
      if (userId !== undefined && userId !== current?.userId) {
        const account = await tx.user.findUnique({
          where: { id: userId, role: "POKTAN", deletedAt: null, poktan: null },
          select: { id: true },
        });
        if (!account) return "Akun Poktan tidak tersedia.";
      }
      if (id) {
        await tx.poktan.update({ where: { id }, data: { ...details, userId } });
        if (userId !== undefined && userId !== current?.userId) {
          await tx.farmField.updateMany({
            where: { OR: [{ farmer: { poktanId: id } }, ...(current?.userId ? [{ ownerId: current.userId }] : [])] },
            data: { ownerId: userId },
          });
        }
      } else {
        await tx.poktan.create({ data: { ...details, userId } });
      }
    }, { isolationLevel: "Serializable" });
    if (error) return error;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error) {
      if (error.code === "P2002") return "Akun sudah terhubung ke Poktan lain.";
      if (error.code === "P2025") return "Poktan tidak ditemukan.";
      if (error.code === "P2034") return "Data sedang diperbarui. Silakan coba lagi.";
    }
    throw error;
  }
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/poktan?status=saved");
}

export async function deletePoktan(id: string) {
  await requireSuperadmin();
  if (!isUuid(id)) return "Poktan tidak ditemukan.";
  try {
    const error = await db.$transaction(async (tx) => {
      const group = await tx.poktan.findUnique({
        where: { id },
        select: { userId: true, _count: { select: { petani: true } } },
      });
      if (!group) return "Poktan tidak ditemukan.";
      if (group._count.petani) return "Pindahkan atau hapus anggota petani sebelum menghapus Poktan.";
      if (group.userId && await tx.farmField.count({ where: { ownerId: group.userId } })) {
        return "Pindahkan lahan yang dikelola Poktan sebelum menghapus Poktan.";
      }
      await tx.poktan.delete({ where: { id } });
    }, { isolationLevel: "Serializable" });
    if (error) return error;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error) {
      if (error.code === "P2003") return "Pindahkan atau hapus anggota petani sebelum menghapus Poktan.";
      if (error.code === "P2025") return "Poktan tidak ditemukan.";
      if (error.code === "P2034") return "Data sedang diperbarui. Silakan coba lagi.";
    }
    throw error;
  }
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/poktan?status=deleted");
}
