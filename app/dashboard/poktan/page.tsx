import Link from "next/link";
import { db } from "@/lib/db";
import { requireSuperadmin } from "@/lib/superadmin";
import { DeleteForm } from "../delete-form";
import { deletePoktan } from "./actions";
import { PoktanForm } from "./poktan-form";

export const instant = false;

const path = "/dashboard/poktan";

export default async function PoktanPage({ searchParams }: {
  searchParams: Promise<{ edit?: string; status?: string }>;
}) {
  await requireSuperadmin();
  const [groups, accounts, { edit, status }] = await Promise.all([
    db.poktan.findMany({
      orderBy: { namaPoktan: "asc" },
      include: { user: { select: { id: true, username: true, deletedAt: true } }, _count: { select: { petani: true } } },
    }),
    db.user.findMany({
      where: { role: "POKTAN", deletedAt: null, poktan: null },
      orderBy: { username: "asc" },
      select: { id: true, username: true },
    }),
    searchParams,
  ]);
  const selected = groups.find(({ id }) => id === edit);
  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Manajemen Poktan</h1>
      {(status === "saved" || status === "deleted") && <p role="status" className="farm-text-accent">{status === "deleted" ? "Poktan dihapus." : "Poktan disimpan."}</p>}
      <section id="form-poktan" className="farm-panel min-w-0 scroll-mt-20 p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">{selected ? "Ubah Poktan" : "Tambah Poktan"}</h2>
          {selected && <Link href={path} className="farm-text-accent underline">Batal ubah</Link>}
        </div>
        <PoktanForm key={selected?.id ?? "new"} group={selected} accounts={accounts} />
      </section>
      <section aria-labelledby="poktan-list" className="min-w-0">
        <h2 id="poktan-list" className="mb-3 text-xl font-bold">Daftar Poktan</h2>
        {groups.length ? <div className="agri-table-scroll" tabIndex={0} role="region" aria-labelledby="poktan-list">
          <table className="agri-table" aria-labelledby="poktan-list">
            <thead>
              <tr>
                <th scope="col">Kelompok tani</th>
                <th scope="col">Ketua</th>
                <th scope="col">Nomor HP</th>
                <th scope="col">Wilayah</th>
                <th scope="col">Petani</th>
                <th scope="col">Akun login</th>
                <th scope="col">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((group) => (
            <tr key={group.id}>
              <th scope="row">{group.namaPoktan}</th>
              <td>{group.namaKetua || "—"}</td>
              <td>{group.noHp || "—"}</td>
              <td className="agri-address">{[group.alamat, group.desa, group.kecamatan, group.kabupaten, group.provinsi].filter(Boolean).join(", ") || "—"}</td>
              <td>{group._count.petani}</td>
              <td>{group.user ? <>{group.user.username} <span className="agri-badge" data-active={!group.user.deletedAt}>{group.user.deletedAt ? "Dihapus" : "Aktif"}</span></> : "Belum ditautkan"}</td>
              <td><div className="flex flex-wrap items-start gap-2">
                <Link href={`${path}?edit=${group.id}#form-poktan`} className="farm-button-secondary rounded-xl border px-3 py-2 text-sm font-semibold">
                  Ubah Poktan
                </Link>
                <DeleteForm remove={deletePoktan.bind(null, group.id)} label="Hapus Poktan"
                  confirmation={`Hapus profil Poktan ${group.namaPoktan}?`} />
              </div></td>
            </tr>
          ))}
            </tbody>
          </table>
        </div> : <p className="farm-panel farm-text-muted p-4">Belum ada Poktan terdaftar.</p>}
      </section>
    </div>
  );
}
