"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { deleteFieldPump, deletePumpSensor } from "./actions";

export function DeleteDeviceForm({ kind, parentId, id, name, sensorCount = 0 }: {
  kind: "pompa" | "sensor";
  parentId: number;
  id: number;
  name: string;
  sensorCount?: number;
}) {
  const deleteDevice = kind === "pompa" ? deleteFieldPump : deletePumpSensor;
  const [error, action, pending] = useActionState(deleteDevice.bind(null, parentId, id), "");

  return (
    <form action={action} onSubmit={(event) => {
      const warning = sensorCount ? ` ${sensorCount} sensor pada pompa ini juga akan dihapus.` : "";
      if (!window.confirm(`Hapus ${kind} “${name}”?${warning}`)) event.preventDefault();
    }}>
      <Button variant="ghost" className="farm-button-ghost farm-text-error" type="submit" disabled={pending}>
        {pending ? "Menghapus…" : `Hapus ${kind}`}
      </Button>
      {error && <p role="alert" className="farm-text-error mt-2 text-sm">{error}</p>}
    </form>
  );
}
