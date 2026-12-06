"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { poktanFields, type PoktanDetails } from "../akun/poktan-fields";
import { savePoktan } from "./actions";

type AccountOption = { id: number; username: string };

export function PoktanForm({ group, accounts }: {
  group?: PoktanDetails & { id: string; user: (AccountOption & { deletedAt: Date | null }) | null };
  accounts: AccountOption[];
}) {
  const [error, action, pending] = useActionState(savePoktan.bind(null, group?.id ?? null), "");
  return (
    <form action={action}>
      <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
        {poktanFields.map(({ key, label, maxLength }) => (
          <label key={key} className={`grid gap-2 text-sm font-semibold ${key === "alamat" ? "sm:col-span-2" : ""}`}>
            {label}
            <Input className="farm-input" name={key} type={key === "noHp" ? "tel" : "text"}
              defaultValue={group?.[key]} maxLength={maxLength} required />
          </label>
        ))}
        <label className="grid gap-2 text-sm font-semibold sm:col-span-2">
          Akun login Poktan
          <select name="userId" defaultValue="" className="farm-input min-h-11 rounded-md border px-3">
            <option value="">{group?.user ? `Tetap gunakan ${group.user.username}${group.user.deletedAt ? " (dihapus)" : ""}` : "Belum ditautkan"}</option>
            {accounts.map((account) => <option key={account.id} value={account.id}>{account.username}</option>)}
          </select>
        </label>
        {error && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{error}</p>}
        <Button type="submit" className="farm-button-primary min-h-11 justify-self-start">
          {pending ? "Menyimpan…" : "Simpan Poktan"}
        </Button>
      </fieldset>
    </form>
  );
}
