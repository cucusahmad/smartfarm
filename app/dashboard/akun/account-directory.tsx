import Link from "next/link";
import { AccountForm } from "./account-form";

type Account = {
  id: number;
  name: string | null;
  username: string;
  phone: string | null;
  role: "SUPERADMIN" | "POKTAN" | "PETANI";
  poktan?: { name: string | null; username: string } | null;
};

const roles = { SUPERADMIN: "Superadmin", POKTAN: "Poktan", PETANI: "Petani" };

export function AccountDirectory({ kind, accounts, groups, edit, saved }: {
  kind: "staff" | "farmer";
  accounts: Account[];
  groups?: { id: number; name: string | null; username: string }[];
  edit?: string;
  saved: boolean;
}) {
  const farmer = kind === "farmer";
  const path = farmer ? "/dashboard/petani" : "/dashboard/akun";
  const selected = accounts.find((account) => String(account.id) === edit);

  return (
    <div className="mx-auto grid max-w-5xl gap-5">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{farmer ? "Anggota petani" : "Manajemen akun"}</h1>
      {saved && <p role="status" className="farm-text-accent">Akun disimpan.</p>}
      <section id="form-akun" className="farm-panel min-w-0 scroll-mt-20 p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">{selected ? "Ubah akun" : farmer ? "Tambah petani" : "Buat akun"}</h2>
          {selected && <Link href={path} className="farm-text-accent inline-flex min-h-11 items-center px-2 underline">Batal ubah</Link>}
        </div>
        {!selected && groups?.length === 0
          ? <p className="farm-text-muted">Buat akun Poktan sebelum menambah petani. <Link href="/dashboard/akun" className="farm-text-accent underline">Manajemen akun</Link></p>
          : <AccountForm key={selected?.id ?? "new"} kind={kind} account={selected} groups={groups} />}
      </section>
      <section aria-labelledby="account-list">
        <h2 id="account-list" className="mb-3 text-xl font-bold">{farmer ? "Daftar petani" : "Daftar akun Poktan dan Superadmin"}</h2>
        {accounts.length === 0 ? <p className="farm-panel farm-text-muted p-4">Belum ada akun terdaftar.</p> : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {accounts.map((account) => (
              <li className="farm-panel grid min-w-0 gap-2 p-4" key={account.id}>
                <div>
                  <h3 className="font-bold wrap-anywhere">{account.name || account.username}</h3>
                  <p className="farm-text-muted text-sm wrap-anywhere">{account.username}{!farmer && ` ? ${roles[account.role]}`}</p>
                  {account.phone && account.phone !== account.username && <p className="farm-text-muted text-sm">{account.phone}</p>}
                  {account.poktan && <p className="farm-text-muted text-sm wrap-anywhere">Poktan {account.poktan.name || account.poktan.username}</p>}
                </div>
                <Link href={`${path}?edit=${account.id}#form-akun`} aria-label={`Ubah akun ${account.name || account.username}`}
                  className="farm-button-secondary inline-flex min-h-11 items-center justify-center rounded-xl border px-3 text-sm font-semibold sm:justify-self-start">Ubah akun</Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
