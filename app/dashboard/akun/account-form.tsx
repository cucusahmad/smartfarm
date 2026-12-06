"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { UserRole } from "@/app/generated/prisma/enums";
import { saveAccount } from "./actions";
import styles from "./accounts.module.css";

export type StaffAccount = {
  id: number;
  role: UserRole;
  username: string;
  createdAt: Date;
  deletedAt: Date | null;
};

const labelClass = "grid min-w-0 gap-1.5 text-sm font-semibold";
const inputClass = "farm-input min-h-11 rounded-xl";

export function AccountForm({ account }: { account?: StaffAccount }) {
  const [error, action, pending] = useActionState(saveAccount.bind(null, account?.id ?? null), "");
  return (
    <form action={action} className={styles.form}>
      <fieldset disabled={pending} className="grid min-w-0 gap-5">
        <label className={labelClass}>
          Username
          <Input className={inputClass} name="username" autoComplete="off" defaultValue={account?.username} maxLength={64} required />
        </label>
        <label className={labelClass}>
          {account ? "Kata sandi baru (opsional)" : "Kata sandi"}
          <Input className={inputClass} name="password" type="password" autoComplete="new-password"
            minLength={8} maxLength={128} required={!account} />
        </label>
        <label className={labelClass}>
          Peran akses
          <select className={`${inputClass} border px-3`} name="role" defaultValue={account?.role ?? "POKTAN"}>
            <option value="SUPERADMIN">Superadmin</option>
            <option value="POKTAN">Poktan</option>
            <option value="PETANI">Petani</option>
          </select>
        </label>
        {error && <p role="alert" className="farm-alert px-3 py-2 text-sm">{error}</p>}
        <Button type="submit" className="farm-button-primary min-h-11 justify-self-start">
          {pending ? "Menyimpan…" : account ? "Simpan perubahan" : "Buat akun"}
        </Button>
      </fieldset>
    </form>
  );
}
