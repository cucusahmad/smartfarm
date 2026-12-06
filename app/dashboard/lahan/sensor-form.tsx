"use client";

import { startTransition, useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { savePumpSensor } from "./actions";
import { isSensorType, sensorTypes } from "./sensor-types";
import { SensorLoggingSettings, type LoggingValues } from "./sensor-logging-settings";

const labelClass = "grid gap-2 text-sm font-semibold";

type SensorValues = LoggingValues & { id: number; name: string; type: keyof typeof sensorTypes; reportingIntervalMs: number };

export function SensorForm({ pumpId, sensor }: { pumpId: number; sensor?: SensorValues }) {
  const [error, action, pending] = useActionState(savePumpSensor.bind(null, pumpId, sensor?.id ?? null), "");
  const [type, setType] = useState<string>(sensor?.type ?? "");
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
          <Input className="farm-input" name="name" defaultValue={sensor?.name} maxLength={100} required />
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
        <SensorLoggingSettings sensor={sensor} />
        <Button className="farm-button-primary w-fit" type="submit">
          {pending ? "Menyimpan…" : "Simpan sensor"}
        </Button>
      </fieldset>
      {error && <p role="alert" className="farm-text-error mt-3 text-sm">{error.includes("Firebase") ? "Periksa lokasi pembacaan, interval penyimpanan, dan retensi." : error}</p>}
    </form>
  );
}
