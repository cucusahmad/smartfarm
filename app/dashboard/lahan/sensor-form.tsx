"use client";

import { startTransition, useActionState, useState } from "react";
import { deviceName, type Irrigation } from "@/lib/irrigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { savePumpSensor } from "./actions";
import { isSensorType, sensorTypes } from "./sensor-types";
import { SensorLoggingSettings, type LoggingValues } from "./sensor-logging-settings";

const labelClass = "grid gap-2 text-sm font-semibold";

type SensorValues = Irrigation & LoggingValues & { id: number; name: string; type: keyof typeof sensorTypes; reportingIntervalMs: number };

export function SensorForm({ pumpId, sensor }: { pumpId: number; sensor?: SensorValues }) {
  const [error, action, pending] = useActionState(savePumpSensor.bind(null, pumpId, sensor?.id ?? null), "");
  const [type, setType] = useState<string>(sensor?.type ?? "");
  const [name, setName] = useState(sensor?.name ?? "");
  const [ground, setGround] = useState(String(sensor?.jarak_permukaan_cm ?? ""));
  const [offset, setOffset] = useState(String(sensor?.koreksi_cm ?? 0));
  const key = sensor?.type === "WATER_LEVEL" ? deviceName(sensor) : name.trim();
  const usage = isSensorType(type) ? sensorTypes[type].usage : "";

  return (
    <form action={action} className="mt-4" onSubmit={(event) => {
      event.preventDefault();
      const values = new FormData(event.currentTarget);
      startTransition(() => action(values));
    }}>
      <fieldset disabled={pending} className="grid gap-3">
        <legend className="mb-3 text-sm font-bold">{sensor ? "Edit sensor" : "Tambah sensor"}</legend>
        <label className={labelClass}>
          Nama sensor
          <Input className="farm-input" name="name" value={name} onChange={event => setName(event.target.value)} maxLength={100} required />
        </label>
        <label className={labelClass}>
          Jenis sensor
          <select className="farm-input h-12 w-full rounded-xl border px-3" name="type" value={type} onChange={(event) => setType(event.target.value)} required>
            <option value="" disabled>Pilih jenis sensor</option>
            {Object.entries(sensorTypes).map(([code, sensor]) => (
              <option key={code} value={code}>{sensor.name} ({code})</option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Kegunaan
          <Input className="farm-input" value={usage} placeholder="Pilih jenis sensor untuk melihat kegunaannya" readOnly />
        </label>
        <label className={labelClass}>
          Interval kirim perangkat (ms)
          <Input className="farm-input" name="reportingIntervalMs" type="number" min={1000} max={3600000}
            defaultValue={sensor?.reportingIntervalMs ?? 5000} required />
        </label>
        {type === "WATER_LEVEL" && (
          <fieldset className="farm-divider grid gap-3 rounded-xl border p-4 text-sm sm:grid-cols-2">
            <legend className="px-1 font-bold">Konfigurasi Pengairan</legend>
            <label className={labelClass}>Jarak sensor ke permukaan tanah (cm)
              <Input className="farm-input" name="jarak_permukaan_cm" type="number" step="any" min={3} max={450}
                value={ground} onChange={event => setGround(event.target.value)} required />
            </label>
            <label className={labelClass}>Koreksi pengukuran (cm)
              <Input className="farm-input" name="koreksi_cm" type="number" step="any"
                value={offset} onChange={event => setOffset(event.target.value)} required />
            </label>
            <p className="farm-text-muted sm:col-span-2">Ukur saat tanah tanpa genangan. Jarak efektif
              <strong className="farm-text-accent ml-1">{ground && offset ? Number((Number(ground) + Number(offset)).toFixed(6)) + " cm" : "—"}</strong>
            </p>
            {(["batas_on", "batas_off"] as const).map(field => (
              <label className={labelClass} key={field}>Batas pompa {field === "batas_on" ? "ON" : "OFF"} (cm)
                <Input className="farm-input" name={field} type="number" step="any" min={0}
                  defaultValue={sensor?.[field] ?? (field === "batas_on" ? 2 : 5)} required />
              </label>
            ))}
          </fieldset>
        )}
        <SensorLoggingSettings sensor={sensor} path={type === "WATER_LEVEL" ? "/monitoring_air/" + key : undefined} />
        <Button className="farm-button-primary w-fit" type="submit">
          {pending ? "Menyimpan…" : "Simpan sensor"}
        </Button>
      </fieldset>
      {error && <p role="alert" className="farm-text-error mt-3 text-sm">{error.includes("Firebase") ? "Periksa lokasi pembacaan, interval penyimpanan, dan retensi." : error}</p>}
    </form>
  );
}
