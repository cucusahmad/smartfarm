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
    <div className="mx-auto grid max-w-5xl gap-5">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Manajemen Poktan</h1>
      {(status === "saved" || status === "deleted") && <p role="status" className="farm-text-accent">{status === "deleted" ? "Poktan dihapus." : "Poktan disimpan."}</p>}
      <section id="form-poktan" className="farm-panel scroll-mt-20 p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">{selected ? "Ubah Poktan" : "Tambah Poktan"}</h2>
          {selected && <Link href={path} className="farm-text-accent underline">Batal ubah</Link>}
        </div>
        <PoktanForm key={selected?.id ?? "new"} group={selected} accounts={accounts} />
      </section>
      <section aria-labelledby="poktan-list">
        <h2 id="poktan-list" className="mb-3 text-xl font-bold">Daftar Poktan</h2>
        {groups.length ? <ul className="grid gap-3 sm:grid-cols-2">
          {groups.map((group) => (
            <li key={group.id} className="farm-panel grid min-w-0 gap-2 p-4">
              <h3 className="font-bold wrap-anywhere">{group.namaPoktan}</h3>
              <p className="farm-text-muted text-sm">{[group.namaKetua, group.noHp].filter(Boolean).join(" · ")}</p>
              <p className="farm-text-muted text-sm">{[group.alamat, group.desa, group.kecamatan, group.kabupaten, group.provinsi].filter(Boolean).join(", ")}</p>
              <p className="farm-text-muted text-sm">{group._count.petani} petani · {group.user
                ? `Login ${group.user.username}${group.user.deletedAt ? " (dihapus)" : ""}` : "Akun belum ditautkan"}</p>
              <div className="flex flex-wrap items-start gap-2">
                <Link href={`${path}?edit=${group.id}#form-poktan`} className="farm-button-secondary rounded-xl border px-3 py-2 text-sm font-semibold">
                  Ubah Poktan
                </Link>
                <DeleteForm remove={deletePoktan.bind(null, group.id)} label="Hapus Poktan"
                  confirmation={`Hapus profil Poktan ${group.namaPoktan}?`} />
              </div>
            </li>
          ))}
        </ul> : <p className="farm-panel farm-text-muted p-4">Belum ada Poktan terdaftar.</p>}
      </section>
    </div>
  );
}
