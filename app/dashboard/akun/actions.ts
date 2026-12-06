"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { requireSuperadmin } from "@/lib/superadmin";

export async function saveAccount(id: number | null, _previous: string, form: FormData) {
  const actor = await requireSuperadmin();
  const username = String(form.get("username") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const role = form.get("role");
  if (role !== "SUPERADMIN" && role !== "POKTAN" && role !== "PETANI") return "Pilih peran akun.";
  if (!username || username.length > 64 || /\s/.test(username)) return "Isi username yang valid tanpa spasi.";
  if ((password || id === null) && (password.length < 8 || password.length > 128)) {
    return "Kata sandi harus berisi 8–128 karakter.";
  }
  const passwordHash = password ? await hashPassword(password) : undefined;
  try {
    const error = await db.$transaction(async (tx) => {
      if (id === null && passwordHash) {
        await tx.user.create({ data: { username, role, passwordHash } });
        return;
      }
      if (id === null) return "Kata sandi wajib diisi.";
      const account = await tx.user.findUnique({
        where: { id, deletedAt: null },
        select: { role: true, poktan: { select: { id: true } }, petani: { select: { id: true } }, _count: { select: { fields: true } } },
      });
      if (!account) return "Akun aktif tidak ditemukan.";
      const roleChanged = account.role !== role;
      if (roleChanged && (id === actor.id || account.poktan || account.petani || account._count.fields)) {
        return "Peran akun sendiri atau akun yang terhubung dengan profil atau lahan tidak dapat diubah.";
      }
      await tx.user.update({ where: { id, deletedAt: null }, data: { username, role, passwordHash } });
      if (passwordHash || roleChanged) await tx.session.deleteMany({ where: { userId: id } });
    }, { isolationLevel: "Serializable" });
    if (error) return error;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error) {
      if (error.code === "P2002") return "Username sudah dipakai.";
      if (error.code === "P2025") return "Akun aktif tidak ditemukan.";
      if (error.code === "P2034") return "Data sedang diperbarui. Silakan coba lagi.";
    }
    throw error;
  }
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/akun?status=saved");
}

export async function deleteAccount(id: number) {
  const actor = await requireSuperadmin();
  if (actor.id === id) return "Anda tidak dapat menghapus akun sendiri.";
  const removed = await db.$transaction(async (tx) => {
    const { count } = await tx.user.updateMany({ where: { id, deletedAt: null }, data: { deletedAt: new Date() } });
    if (count) await tx.session.deleteMany({ where: { userId: id } });
    return count;
  });
  if (!removed) return "Akun aktif tidak ditemukan.";
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/akun?status=deleted");
}
