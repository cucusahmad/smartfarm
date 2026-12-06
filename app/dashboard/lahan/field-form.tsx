"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deleteField, saveField } from "./actions";
import { isPaddyType, paddyTypes, type PaddyType } from "./paddy-types";

type Field = {
  id: number;
  farmerId: number | null;
  name: string;
  area: string;
  address: string;
  commodity: string;
  soilType: string;
  paddyType: PaddyType;
};

type Farmer = { id: number; name: string | null; username: string; poktan: { name: string | null; username: string } | null };

export function FieldForm({ field, farmers, showGroup }: { field?: Field; farmers: Farmer[]; showGroup: boolean }) {
  const [error, action, pending] = useActionState(saveField.bind(null, field?.id ?? null), "");
  const [paddyType, setPaddyType] = useState<PaddyType | "">(field?.paddyType ?? "");
  return (
    <form action={action} className="mt-4">
      <fieldset disabled={pending} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <label className="grid min-w-0 gap-2 text-sm font-semibold sm:col-span-2">
          Pemilik lahan
          <select className="farm-input min-h-11 w-full rounded-md border px-3" name="farmerId" defaultValue={field?.farmerId ?? ""} required={!field || field.farmerId !== null}>
            <option value="" disabled={!field || field.farmerId !== null}>{field ? "Pemilik belum ditetapkan" : "Pilih petani"}</option>
            {farmers.map((farmer) => (
              <option key={farmer.id} value={farmer.id}>
                {farmer.name || farmer.username}{showGroup && farmer.poktan ? " ? " + (farmer.poktan.name || farmer.poktan.username) : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-2 text-sm font-semibold">
          Nama lahan
          <Input className="farm-input" name="name" defaultValue={field?.name} maxLength={100} required />
        </label>
        <label className="grid gap-2 text-sm font-semibold">
          Luas (m²)
          <Input className="farm-input" name="area" inputMode="decimal" defaultValue={field?.area} maxLength={15} pattern="[0-9]{1,12}([.,][0-9]{1,2})?" required />
        </label>
        <label className="grid gap-2 text-sm font-semibold sm:col-span-2">
          Alamat
          <Input className="farm-input" name="address" defaultValue={field?.address} maxLength={250} required />
        </label>
        <label className="grid gap-2 text-sm font-semibold">
          Komoditas tanam
          <Input className="farm-input" name="commodity" defaultValue={field?.commodity} maxLength={100} required />
        </label>
        <label className="grid gap-2 text-sm font-semibold">
          Jenis tanah
          <Input className="farm-input" name="soilType" defaultValue={field?.soilType} maxLength={100} required />
        </label>
        <label className="grid gap-2 text-sm font-semibold sm:col-span-2">
          Tipe sawah
          <select className="farm-input h-12 w-full rounded-xl border px-3" name="paddyType" value={paddyType} onChange={(event) => {
            const value = event.currentTarget.value;
            setPaddyType(isPaddyType(value) ? value : "");
          }} required>
            <option value="" disabled>Pilih tipe sawah</option>
            {Object.entries(paddyTypes).map(([value, type]) => <option key={value} value={value}>{type.name}</option>)}
          </select>
        </label>
        {paddyType && <p className="farm-text-muted text-sm sm:col-span-2">{paddyTypes[paddyType].guidance}</p>}
        <Button className="farm-button-primary w-fit" type="submit">{pending ? "Menyimpan…" : "Simpan lahan"}</Button>
      </fieldset>
      {error && <p role="alert" className="farm-text-error mt-3 text-sm">{error}</p>}
    </form>
  );
}

export function DeleteFieldForm({ id, name }: { id: number; name: string }) {
  const [error, action, pending] = useActionState(deleteField.bind(null, id), "");
  return (
    <form action={action} className="mt-3" onSubmit={(event) => {
      if (!window.confirm(`Hapus lahan “${name}”?`)) event.preventDefault();
    }}>
      <Button variant="ghost" className="farm-button-ghost farm-text-error" type="submit" disabled={pending}>
        {pending ? "Menghapus…" : "Hapus lahan"}
      </Button>
      {error && <p role="alert" className="farm-text-error mt-3 text-sm">{error}</p>}
    </form>
  );
}
