"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveFarmer } from "./actions";

type Farmer = {
  id: string;
  poktanId: string;
  namaPetani: string;
  nik: string | null;
  noHp: string;
  alamat: string;
  statusAktif: boolean;
  user: { username: string; deletedAt: Date | null } | null;
};

export function FarmerForm({ farmer, groups, accounts, accountRequired = false, fromField = false }: {
  farmer?: Farmer;
  groups?: { id: string; namaPoktan: string }[];
  accounts: { id: number; username: string }[];
  accountRequired?: boolean;
  fromField?: boolean;
}) {
  const [error, action, pending] = useActionState(saveFarmer.bind(null, farmer?.id ?? null, { accountRequired, fromField }), "");
  const [createLogin, setCreateLogin] = useState(false);
  const [accountId, setAccountId] = useState("");
  const hasLogin = !!farmer?.user && !farmer.user.deletedAt;
  const hasManagedGroup = groups?.some((group) => group.id === farmer?.poktanId);

  return (
    <form action={action}>
      <fieldset disabled={pending} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm font-semibold">
          Nama lengkap
          <Input className="farm-input" name="namaPetani" defaultValue={farmer?.namaPetani} maxLength={100} required />
        </label>
        <label className="grid gap-2 text-sm font-semibold">
          NIK (opsional)
          <Input className="farm-input" name="nik" inputMode="numeric" pattern="[0-9]{16}" maxLength={16} defaultValue={farmer?.nik ?? ""} />
        </label>
        <label className="grid gap-2 text-sm font-semibold">
          Nomor HP
          <Input className="farm-input" name="noHp" type="tel" defaultValue={farmer?.noHp} maxLength={24} required />
        </label>
        <label className="grid gap-2 text-sm font-semibold">
          Alamat tempat tinggal
          <Input className="farm-input" name="alamat" defaultValue={farmer?.alamat} maxLength={250} required />
        </label>
        {groups && (
          <label className="grid gap-2 text-sm font-semibold">
            Kelompok tani
            <select className="farm-input min-h-11 rounded-md border px-3" name="poktanId"
              defaultValue={hasManagedGroup ? farmer?.poktanId : ""} required={!farmer}>
              {!hasManagedGroup && <option value="" disabled={!farmer}>{farmer ? "Belum ditetapkan" : "Pilih Poktan"}</option>}
              {groups.map((group) => <option key={group.id} value={group.id}>{group.namaPoktan}</option>)}
            </select>
          </label>
        )}
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" name="statusAktif" defaultChecked={farmer?.statusAktif ?? true} />
          Anggota aktif
        </label>
        {!hasLogin && !accountRequired && accounts.length > 0 && !createLogin && (
          <label className="grid gap-2 text-sm font-semibold sm:col-span-2">
            Tautkan akun Petani
            <select name="accountId" value={accountId} onChange={(event) => setAccountId(event.target.value)}
              className="farm-input min-h-11 rounded-md border px-3">
              <option value="">Pilih akun (opsional)</option>
              {accounts.map((account) => <option key={account.id} value={account.id}>{account.username}</option>)}
            </select>
          </label>
        )}
        {!farmer?.user && !accountRequired && !accountId && (
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold sm:col-span-2">
            <input type="checkbox" name="createLogin" checked={createLogin} onChange={(event) => setCreateLogin(event.target.checked)} />
            Buat akun login untuk petani
          </label>
        )}
        {(createLogin || accountRequired) && (
          <>
            <label className="grid gap-2 text-sm font-semibold">
              Username
              <Input className="farm-input" name="username" autoComplete="off"
                placeholder="Default nomor HP" maxLength={64} />
            </label>
            <label className="grid gap-2 text-sm font-semibold">
              Kata sandi
              <Input className="farm-input" name="password" type="password" autoComplete="new-password"
                minLength={8} maxLength={128} required={createLogin || accountRequired} />
            </label>
          </>
        )}
        {error && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{error}</p>}
        <div className="sm:col-span-2">
          <Button type="submit" className="farm-button-primary min-h-11">{pending ? "Menyimpan…" : "Simpan profil"}</Button>
        </div>
      </fieldset>
    </form>
  );
}
