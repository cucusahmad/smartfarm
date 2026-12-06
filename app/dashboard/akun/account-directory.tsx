import { CheckCircle2, Shield, Sprout, Users } from "lucide-react";
import Link from "next/link";
import { AccountForm, type StaffAccount } from "./account-form";
import { AccountList } from "./account-list";
import styles from "./accounts.module.css";

const path = "/dashboard/akun";

export function AccountDirectory({ accounts, edit, status, actorId }: { accounts: StaffAccount[]; edit?: string; status?: string; actorId: number }) {
  const selected = accounts.find((account) => !account.deletedAt && String(account.id) === edit);
  const metrics = [
    { label: "Total akun", value: accounts.length, icon: Users, tone: styles.total },
    { label: "Poktan", value: accounts.filter(({ role }) => role === "POKTAN").length, icon: Sprout, tone: styles.poktan },
    { label: "Petani", value: accounts.filter(({ role }) => role === "PETANI").length, icon: Users, tone: styles.poktan },
    { label: "Superadmin", value: accounts.filter(({ role }) => role === "SUPERADMIN").length, icon: Shield, tone: styles.admin },
  ];

  return (
    <div className={`${styles.container} grid min-w-0 gap-5 sm:gap-6`}>
      <header className={`${styles.card} ${styles.hero}`}>
        <div className="relative grid gap-2">
          <h1 className="text-3xl leading-tight font-bold tracking-tight sm:text-4xl">Manajemen Akun</h1>
          <p className="farm-text-muted max-w-lg text-sm leading-relaxed sm:text-base">
            Kelola akses Superadmin, Poktan, dan Petani.
          </p>
        </div>
      </header>

      <dl className="grid gap-2 grid-cols-2 lg:grid-cols-4 sm:gap-4">
        {metrics.map(({ label, value, icon: Icon, tone }) => (
          <div className={`${styles.card} flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 p-3 sm:p-4`} key={label}>
            <span className={`${styles.icon} ${tone}`}><Icon size={18} aria-hidden="true" /></span>
            <div className="min-w-0">
              <dt className="farm-text-muted text-xs font-medium sm:text-sm">{label}</dt>
              <dd className="text-2xl leading-tight font-bold tabular-nums sm:text-3xl">{value}</dd>
            </div>
          </div>
        ))}
      </dl>

      {(status === "saved" || status === "deleted") && (
        <p role="status" className={`${styles.total} flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium`}>
          <CheckCircle2 size={18} aria-hidden="true" /> {status === "deleted" ? "Akun dihapus." : "Akun disimpan."}
        </p>
      )}

      <div className={styles.workspace}>
        <section id="form-akun" aria-labelledby="account-form-title" className={`${styles.card} min-w-0 scroll-mt-20 p-4 sm:p-5`}>
          <div className="farm-divider mb-5 flex flex-wrap items-start justify-between gap-3 border-b pb-4">
            <div>
              <h2 id="account-form-title" className="text-xl font-bold tracking-tight">{selected ? "Ubah akun" : "Buat akun"}</h2>
              <p className="farm-text-muted mt-1 text-sm leading-relaxed">
                {selected ? `Perbarui detail akun @${selected.username}.` : "Pilih peran dan isi detail akun baru."}
              </p>
            </div>
            {selected && <Link href={path} className={styles.secondary}>Batal ubah</Link>}
          </div>
          <AccountForm key={selected?.id ?? "new"} account={selected} />
        </section>

        <AccountList accounts={accounts} selectedId={selected?.id} actorId={actorId} />
      </div>
    </div>
  );
}
