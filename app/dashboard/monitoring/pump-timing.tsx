export type LivePumpRuntime = {
  id: number;
  automatic: boolean;
  runningSince: string | null;
  offAt: string | null;
};

function duration(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  return `${minutes} mnt ${String(seconds % 60).padStart(2, "0")} dtk`;
}

export function PumpTiming({ runtime, automatic, now }: {
  runtime?: LivePumpRuntime; automatic: boolean; now: number;
}) {
  if (!now || !runtime?.runningSince) return null;
  return (
    <div className="mt-2 text-sm">
      <p>Durasi menyala {duration(now - Date.parse(runtime.runningSince))}</p>
      {automatic && runtime.automatic && runtime.offAt && (
        <p>Pompa OFF dalam {duration(Date.parse(runtime.offAt) - now + 999)}</p>
      )}
    </div>
  );
}
