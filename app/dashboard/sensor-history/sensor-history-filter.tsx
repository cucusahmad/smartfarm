"use client";

import { sensorMeasurementLabel } from "@/components/sensor-measurement-label";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sensorTypes } from "../lahan/sensor-types";
import { measurementKeys } from "@/lib/sensor-logging-policy";

export type HistorySensor = { id: number; fieldId: number; name: string; type: keyof typeof sensorTypes };
const style = "farm-input h-12 rounded-xl border px-2";

export function SensorHistoryFilter({ fields, sensors, initial }: {
  fields: { id: number; name: string }[];
  sensors: HistorySensor[];
  initial: { field: string; type: string; sensor: string; key: string; start: string; end: string };
}) {
  const [field, setField] = useState(initial.field);
  const [type, setType] = useState(initial.type);
  const [sensor, setSensor] = useState(initial.sensor);
  const [key, setKey] = useState(initial.key);
  const options = sensors.filter((item) => (!field || String(item.fieldId) === field) && (!type || item.type === type));
  const selected = options.find((item) => String(item.id) === sensor) ?? options[0];
  const keys = selected ? measurementKeys[selected.type] : [];

  return (
    <form className="farm-panel grid gap-3 p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
      <label className="grid gap-1">Lahan
        <select className={style} name="field" value={field} onChange={(event) => { setField(event.target.value); setSensor(""); }}>
          <option value="">Semua lahan</option>
          {fields.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label className="grid gap-1">Jenis sensor
        <select className={style} name="type" value={type} onChange={(event) => { setType(event.target.value); setSensor(""); }}>
          <option value="">Semua jenis</option>
          {Object.entries(sensorTypes).map(([id, item]) => <option key={id} value={id}>{item.name}</option>)}
        </select>
      </label>
      <label className="grid gap-1">Nama sensor
        <select className={style} name="sensor" value={selected?.id ?? ""} onChange={(event) => setSensor(event.target.value)}>
          {!selected && <option value="">Tidak ada sensor</option>}
          {options.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label className="grid gap-1">Mulai (WIB)<Input className="farm-input" type="datetime-local" name="start" defaultValue={initial.start} /></label>
      <label className="grid gap-1">Sampai (WIB)<Input className="farm-input" type="datetime-local" name="end" defaultValue={initial.end} /></label>
      <label className="grid gap-1">Parameter grafik
        <select className={style} name="key" value={keys.includes(key) ? key : keys[0] ?? ""} onChange={(event) => setKey(event.target.value)}>
          {!keys.length && <option value="">Tidak ada parameter</option>}
          {keys.map((value) => <option key={value} value={value}>{sensorMeasurementLabel(value)}</option>)}
        </select>
      </label>
      <Button className="farm-button-primary w-fit" type="submit">Terapkan filter</Button>
    </form>
  );
}
