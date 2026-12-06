import Link from "next/link";
import { db } from "@/lib/db";
import { farmerScope, requireUser } from "@/lib/session";
import { isUuid } from "@/lib/uuid";
import { DeleteForm } from "../delete-form";
import { deleteFarmer } from "./actions";
import { FarmerForm } from "./farmer-form";

export const instant = false;

const path = "/dashboard/petani";

export default async function FarmersPage({ searchParams }: {
  searchParams: Promise<{ edit?: string; status?: string; akun?: string; dari?: string }>;
}) {
  const user = await requireUser();
  if (user.role === "PETANI") {
    const profile = user.petani && await db.petani.findUnique({
      where: { id: user.petani.id },
      select: { namaPetani: true, nik: true, noHp: true, alamat: true, statusAktif: true, poktan: { select: { namaPoktan: true } } },
    });
    return (
      <div className="mx-auto grid max-w-5xl gap-5">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Profil saya</h1>
        {profile ? (
          <dl className="farm-panel grid gap-4 p-4 sm:grid-cols-2 sm:p-6">
            {[
              ["Nama lengkap", profile.namaPetani], ["Kelompok tani", profile.poktan.namaPoktan],
              ["NIK", profile.nik], ["Nomor HP", profile.noHp], ["Alamat", profile.alamat],
              ["Status keanggotaan", profile.statusAktif ? "Aktif" : "Tidak aktif"],
            ].map(([label, value]) => (
              <div key={label}><dt className="font-semibold">{label}</dt><dd className="farm-text-muted">{value || "Belum diisi"}</dd></div>
            ))}
          </dl>
        ) : <p className="farm-text-muted">Profil petani belum tersedia.</p>}
      </div>
    );
  }

  const { edit, status, akun, dari } = await searchParams;
  const scope = farmerScope(user);
  const [farmers, groups, selected, accounts] = await Promise.all([
    db.petani.findMany({
      where: scope,
      orderBy: { namaPetani: "asc" },
      select: {
        id: true, namaPetani: true, noHp: true, alamat: true, statusAktif: true,
        poktan: { select: { namaPoktan: true } }, user: { select: { username: true, deletedAt: true } },
      },
    }),
    db.poktan.findMany({
      where: user.role === "POKTAN" ? { userId: user.id } : {},
      orderBy: { namaPoktan: "asc" },
      select: { id: true, namaPoktan: true, userId: true },
    }),
    edit && isUuid(edit) ? db.petani.findFirst({
      where: { id: edit, ...scope },
      select: { id: true, poktanId: true, namaPetani: true, nik: true, noHp: true, alamat: true, statusAktif: true, user: { select: { username: true, deletedAt: true } } },
    }) : null,
    user.role === "SUPERADMIN" ? db.user.findMany({
      where: { role: "PETANI", deletedAt: null, petani: null },
      orderBy: { username: "asc" },
      select: { id: true, username: true },
    }) : [],
  ]);
  const accountRequired = !selected && user.role === "SUPERADMIN" && akun === "baru";
  const fromField = !selected && !accountRequired && dari === "lahan";
  const eligibleGroups = fromField ? groups.filter((group) => group.userId !== null) : groups;

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Manajemen Petani</h1>
      {status === "deleted" && <p role="status" className="farm-text-accent">Profil petani dihapus.</p>}
      {status === "saved" && <p role="status" className="farm-text-accent">Profil petani disimpan.</p>}
      <section id="form-petani" className="farm-panel min-w-0 scroll-mt-20 p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">{selected ? "Ubah profil petani" : accountRequired ? "Buat akun petani" : "Tambah petani"}</h2>
          {selected && <Link href={path} className="farm-text-accent underline">Batal ubah</Link>}
        </div>
        {!selected && !eligibleGroups.length ? (
          <p className="farm-text-muted">Data Poktan perlu dilengkapi oleh Superadmin sebelum menambah petani.</p>
        ) : <FarmerForm key={selected?.id ?? "new"} farmer={selected ?? undefined} groups={user.role === "SUPERADMIN" ? eligibleGroups : undefined}
          accounts={accounts} accountRequired={accountRequired} fromField={fromField} />}
      </section>
      <section aria-labelledby="farmer-list" className="min-w-0">
        <h2 id="farmer-list" className="mb-3 text-xl font-bold">Daftar petani</h2>
        {!farmers.length ? <p className="farm-panel farm-text-muted p-4">Belum ada petani terdaftar.</p> : (
          <div className="agri-table-scroll" tabIndex={0} role="region" aria-labelledby="farmer-list">
          <table className="agri-table" aria-labelledby="farmer-list">
            <thead>
              <tr>
                <th scope="col">No.</th>
                <th scope="col">Nama petani</th>
                <th scope="col">Kelompok tani</th>
                <th scope="col">Nomor HP</th>
                <th scope="col">Alamat</th>
                <th scope="col">Akun login</th>
                <th scope="col">Status</th>
                <th scope="col">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {farmers.map((farmer, index) => (
              <tr key={farmer.id}>
                <td>{index + 1}</td>
                <th scope="row"><span className="agri-person"><span className="agri-avatar" aria-hidden="true">{farmer.namaPetani.trim().split(/\s+/).slice(0, 2).map((name) => name[0]?.toUpperCase()).join("")}</span>{farmer.namaPetani}</span></th>
                <td>{farmer.poktan.namaPoktan}</td>
                <td>{farmer.noHp || "—"}</td>
                <td className="agri-address">{farmer.alamat || "—"}</td>
                <td>{farmer.user ? <>{farmer.user.username}{farmer.user.deletedAt && <small> Dihapus</small>}</> : "Belum ditautkan"}</td>
                <td><span className="agri-badge" data-active={farmer.statusAktif}>{farmer.statusAktif ? "Aktif" : "Tidak aktif"}</span></td>
                <td><div className="flex flex-wrap items-start gap-2">
                  <Link href={`${path}?edit=${farmer.id}#form-petani`} aria-label={`Ubah profil ${farmer.namaPetani}`}
                    className="farm-button-secondary inline-flex min-h-11 items-center justify-center rounded-xl border px-3 text-sm font-semibold sm:justify-self-start">Ubah profil</Link>
                  {user.role === "SUPERADMIN" && <DeleteForm remove={deleteFarmer.bind(null, farmer.id)} label="Hapus petani"
                    confirmation={`Hapus profil ${farmer.namaPetani}? Lahan akan dilepas dari profil ini.`} />}
                </div></td>
              </tr>
            ))}
            </tbody>
          </table>
        </div>
        )}
      </section>
    </div>
  );
}
