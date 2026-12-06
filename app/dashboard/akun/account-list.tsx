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
        <ul className="grid gap-2.5">
          {results.map((account) => {
            const name = account.username;
            const isPoktan = account.role === "POKTAN";
            const editing = selectedId === account.id;

            return (
              <li key={account.id} className={`${styles.row} ${editing ? styles.selected : ""}`}>
                <span className={`${styles.icon} ${isPoktan ? styles.poktan : styles.admin}`} aria-hidden="true">
                  {name.trim().slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold wrap-anywhere">{name}</h3>
                  <p className="farm-text-muted mt-1 text-xs">Dibuat {formatDate(account.createdAt)}</p>
                  {account.deletedAt && <p className="farm-text-muted mt-1 text-xs">Dihapus {formatDate(account.deletedAt)}</p>}
                  <span className={`${isPoktan ? styles.poktan : styles.admin} mt-2 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold`}>
                    {isPoktan ? "Poktan" : account.role === "PETANI" ? "Petani" : "Superadmin"}
                  </span>
                </div>
                {!account.deletedAt && <div className="flex flex-wrap gap-2">
                  <Link href={`/dashboard/akun?edit=${account.id}#form-akun`} className={styles.edit}
                    aria-label={`Ubah akun ${account.username}`} aria-current={editing ? "true" : undefined}>
                    <Pencil size={15} aria-hidden="true" /> Ubah
                  </Link>
                  {account.id !== actorId && <DeleteForm remove={deleteAccount.bind(null, account.id)} label="Hapus"
                    confirmation={"Hapus akses masuk untuk " + account.username + "?"} />}
                </div>}
              </li>
            );
          })}
        </ul>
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
