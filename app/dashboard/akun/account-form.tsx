"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveAccount } from "./actions";

type Account = { id: number; name: string | null; phone?: string | null; username: string };
type Group = { id: number; name: string | null; username: string };

export function AccountForm({ kind, account, groups }: {
  kind: "staff" | "farmer"; account?: Account; groups?: Group[];
}) {
  const [error, action, pending] = useActionState(saveAccount.bind(null, kind, account?.id ?? null), "");
  const farmer = kind === "farmer";

  return (
    <form action={action}>
      <fieldset disabled={pending} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <label className="grid min-w-0 gap-2 text-sm font-semibold">
          {farmer ? "Nama petani" : "Nama akun atau kelompok"}
          <Input className="farm-input" name="name" defaultValue={account?.name ?? ""} maxLength={100} required={farmer} />
        </label>
        {farmer && (
          <label className="grid min-w-0 gap-2 text-sm font-semibold">
            Nomor HP
            <Input className="farm-input" name="phone" type="tel" autoComplete="tel" defaultValue={account?.phone ?? ""} maxLength={24} required />
          </label>
        )}
        {!account && (!farmer || groups) && (
          <label className="grid min-w-0 gap-2 text-sm font-semibold">
            {farmer ? "Poktan" : "Role"}
            {farmer ? (
              <select className="farm-input min-h-11 w-full rounded-md border px-3" name="poktanId" defaultValue="" required>
                <option value="" disabled>Pilih Poktan</option>
                {groups?.map((group) => <option key={group.id} value={group.id}>{group.name || group.username}</option>)}
              </select>
            ) : (
              <select className="farm-input min-h-11 w-full rounded-md border px-3" name="role" defaultValue="POKTAN">
                <option value="POKTAN">Poktan</option>
                <option value="SUPERADMIN">Superadmin</option>
              </select>
            )}
          </label>
        )}
        <label className="grid min-w-0 gap-2 text-sm font-semibold">
          Username
          <Input className="farm-input" name="username" autoComplete="off" defaultValue={account?.username} placeholder={farmer ? "Default nomor HP" : undefined} maxLength={64} required={!farmer} />
        </label>
        <label className="grid min-w-0 gap-2 text-sm font-semibold">
          {account ? "Kata sandi baru" : "Kata sandi"}
          <Input className="farm-input" name="password" type="password" autoComplete="new-password"
            placeholder={account ? "Opsional" : farmer ? "Default 12345678" : undefined}
            minLength={8} maxLength={128} required={!farmer && !account} />
        </label>
        {error && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{error}</p>}
        <div className="sm:col-span-2">
          <Button type="submit" className="farm-button-primary min-h-11 w-full sm:w-auto">{pending ? "Menyimpan?" : "Simpan akun"}</Button>
        </div>
      </fieldset>
    </form>
  );
}
