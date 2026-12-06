"use client";

import { Pencil, Search, SearchX, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import type { StaffAccount } from "./account-form";
import { DeleteForm } from "../delete-form";
import { deleteAccount } from "./actions";
import styles from "./accounts.module.css";

const dates = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });
const formatDate = (date: Date) => dates.format(date);

export function AccountList({ accounts, selectedId, actorId }: { accounts: StaffAccount[]; selectedId?: number; actorId: number }) {
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const search = query.trim().toLocaleLowerCase("id");
  const results = accounts.filter((account) => {
    if (role && account.role !== role) return false;

    return account.username.toLocaleLowerCase("id").includes(search);
  });
  const EmptyIcon = accounts.length ? SearchX : Users;

  return (
    <section aria-labelledby="account-list" className={`${styles.card} min-w-0 p-4 sm:p-5`}>
      <h2 id="account-list" className="text-xl font-bold tracking-tight">Daftar akun</h2>
      <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(8rem,auto)]">
        <label className="grid min-w-0 gap-1.5 text-sm font-semibold">
          Cari akun
          <span className="relative">
            <Search size={17} className="farm-text-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2" aria-hidden="true" />
            <Input type="search" value={query} placeholder="Username"
              onChange={(event) => setQuery(event.target.value)} className="farm-input min-h-11 rounded-xl pl-9" />
          </span>
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">
          Peran
          <select value={role} onChange={(event) => setRole(event.target.value)}
            className="farm-input min-h-11 w-full rounded-xl border px-3">
            <option value="">Semua peran</option>
            <option value="POKTAN">Poktan</option>
            <option value="PETANI">Petani</option>
            <option value="SUPERADMIN">Superadmin</option>
          </select>
        </label>
      </div>
      <p role="status" className="farm-text-muted mt-4 mb-3 text-xs font-medium tabular-nums">
        {results.length} dari {accounts.length} akun
      </p>
      {results.length ? (
        <div className="agri-table-scroll" tabIndex={0} role="region" aria-labelledby="account-list">
          <table className="agri-table" aria-labelledby="account-list">
            <thead>
              <tr>
                <th scope="col">Username</th>
                <th scope="col">Peran</th>
                <th scope="col">Status</th>
                <th scope="col">Dibuat</th>
                <th scope="col">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {results.map((account) => {
              const editing = selectedId === account.id;
              return (
                <tr key={account.id} data-selected={editing}>
                  <th scope="row"><span className="agri-person"><span className="agri-avatar" aria-hidden="true">{account.username.slice(0, 1).toUpperCase()}</span>{account.username}</span></th>
                  <td><span className={`agri-badge ${account.role === "POKTAN" ? styles.poktan : styles.admin}`}>{account.role === "POKTAN" ? "Poktan" : account.role === "PETANI" ? "Petani" : "Superadmin"}</span></td>
                  <td><span className="agri-badge" data-active={!account.deletedAt}>{account.deletedAt ? "Dihapus" : "Aktif"}</span>
                    {account.deletedAt && <small className="block">{formatDate(account.deletedAt)}</small>}
                  </td>
                  <td>{formatDate(account.createdAt)}</td>
                  <td>{!account.deletedAt && <div className="flex flex-wrap gap-2">
                  <Link href={`/dashboard/akun?edit=${account.id}#form-akun`} className={styles.edit}
                    aria-label={`Ubah akun ${account.username}`} aria-current={editing ? "true" : undefined}>
                    <Pencil size={15} aria-hidden="true" /> Ubah
                  </Link>
                  {account.id !== actorId && <DeleteForm remove={deleteAccount.bind(null, account.id)} label="Hapus"
                    confirmation={"Hapus akses masuk untuk " + account.username + "?"} />}
                </div>}</td>
                </tr>
              );
            })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="farm-divider grid justify-items-center gap-2 rounded-xl border border-dashed px-4 py-9 text-center">
          <span className={`${styles.icon} ${styles.total}`}><EmptyIcon size={20} aria-hidden="true" /></span>
          <p className="mt-1 text-sm font-semibold">{accounts.length ? "Akun tidak ditemukan" : "Belum ada akun terdaftar"}</p>
          {accounts.length > 0 && (
            <button type="button" className={styles.secondary} onClick={() => { setQuery(""); setRole(""); }}>
              Reset pencarian dan filter
            </button>
          )}
        </div>
      )}
    </section>
  );
}
