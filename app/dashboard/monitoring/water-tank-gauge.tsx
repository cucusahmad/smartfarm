import { formatWaterHeight, tankFillPercent } from "./monitor-data";

export function WaterTankGauge({ distance, height, tankHeight, min, max, stored = false }: {
  distance?: number;
  height?: number;
  tankHeight?: number;
  min?: number;
  max?: number;
  stored?: boolean;
}) {
  const distanceLabel = formatWaterHeight(distance);
  const heightLabel = formatWaterHeight(height);
  const depth = tankHeight && tankHeight > 0 ? tankHeight
    : distance !== undefined && distanceLabel && height !== undefined && heightLabel ? distance + height
    : undefined;
  const fill = tankFillPercent(height, depth);
  const on = tankFillPercent(min, depth);
  const off = tankFillPercent(max, depth);
  const surface = fill === undefined ? undefined : 136 - fill;

  return (
    <div className="farm-divider farm-dashboard-header grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(5.5rem,36%)] items-center gap-2 rounded-xl border p-3 sm:gap-3 sm:p-4">
      <div className="min-w-0">
        <p className="farm-text-muted text-sm font-semibold">Tinggi Air</p>
        <p className="mt-1 text-3xl leading-tight font-bold tracking-tight wrap-anywhere tabular-nums sm:text-4xl">
          {heightLabel ?? "—"}
        </p>
        {stored && <p className="farm-text-muted text-xs font-medium">Data terakhir</p>}
        <dl className="farm-text-muted mt-2 space-y-1 text-sm">
          <div className="flex flex-wrap gap-x-1.5"><dt>Jarak Sensor ke Permukaan Air</dt><dd className="font-semibold">{distanceLabel ?? "—"}</dd></div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
            <div className="flex flex-wrap items-center gap-x-1.5">
              <dt className="flex items-center gap-1"><span aria-hidden="true" className="w-3 border-t-2 border-dashed border-amber-600" />Batas ON</dt>
              <dd className="font-semibold">{formatWaterHeight(min) ?? "—"}</dd>
            </div>
            <div className="flex flex-wrap items-center gap-x-1.5">
              <dt className="flex items-center gap-1"><span aria-hidden="true" className="w-3 border-t-2 border-dashed border-emerald-600" />Batas OFF</dt>
              <dd className="font-semibold">{formatWaterHeight(max) ?? "—"}</dd>
            </div>
          </div>
        </dl>
      </div>
      <svg aria-hidden="true" className="mx-auto w-full max-w-32" viewBox="0 0 112 158">
        <text x="56" y="13" textAnchor="middle" className="fill-(--farm-text-muted) text-[13px] font-medium">Sensor</text>
        <rect x="40" y="22" width="32" height="14" rx="4" className="fill-(--farm-text-muted)" />
        <circle cx="49" cy="29" r="3" className="fill-(--farm-panel-start)" />
        <circle cx="63" cy="29" r="3" className="fill-(--farm-panel-start)" />
        {surface !== undefined && (
          <>
            <rect x="14" y={surface} width="84" height={136 - surface} className="fill-sky-400/35" />
            <path d={`M14 ${surface} H98`} className="stroke-sky-600" strokeWidth="2" />
            <text x="56" y="153" textAnchor="middle" className="fill-(--farm-text-muted) text-[12px]">Permukaan air</text>
          </>
        )}
        <path d="M13 36 V136 H99 V36" fill="none" stroke="var(--farm-text-subtle)" strokeWidth="1.5" />
        {on !== undefined && <path d={`M13 ${136 - on} H99`} className="stroke-amber-600" strokeDasharray="4 3" strokeWidth="2" />}
        {off !== undefined && <path d={`M13 ${136 - off} H99`} className="stroke-emerald-600" strokeDasharray="4 3" strokeDashoffset="3.5" strokeWidth="2" />}
        {surface !== undefined && (
          <path d={`M50 36 H62 M56 36 V${surface} M50 ${surface} H62`}
            fill="none" className="stroke-(--farm-text)" strokeWidth="2" strokeLinecap="round" />
        )}
      </svg>
    </div>
  );
}
