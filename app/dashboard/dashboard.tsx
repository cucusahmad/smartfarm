import { Cpu, Droplet, Map, Ruler } from "lucide-react";
import { Card } from "@/components/ui/card";

type Summary = { fieldCount: number; totalArea: number; sensorCount: number; actuatorCount: number };

const metricFormat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

export function Dashboard({ summary }: { summary: Summary }) {
  const metrics = [
    { label: "Jumlah lahan", value: summary.fieldCount, icon: Map },
    { label: "Total luas lahan", value: summary.totalArea, unit: "m²", icon: Ruler },
    { label: "Sensor terpasang", value: summary.sensorCount, icon: Cpu },
    { label: "Jumlah aktuator", value: summary.actuatorCount, icon: Droplet, note: "Pompa terdaftar di lahan" },
  ];

  return <>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="farm-label mb-2">Kontrol irigasi</p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Dashboard irigasi</h1>
          <p className="mt-2 farm-text-muted">Pantau kondisi lahan dan kelola pengaturan pompa air.</p>
        </div>
      </header>

      <section aria-label="Ringkasan irigasi" className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ label, value, unit, icon: Icon, note }) => <Card key={label} className="farm-panel farm-metric flex items-center gap-3 p-3 sm:p-4">
          <div className="farm-icon grid size-10 shrink-0 place-items-center"><Icon size={20} aria-hidden="true" /></div>
          <div><h2 className="text-sm font-semibold farm-text-muted">{label}</h2>
          <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums">{metricFormat.format(value)}{unit && <span className="ml-1 text-lg font-semibold farm-text-subtle">{unit}</span>}</p>
          {note && <p className="mt-2 text-sm farm-text-subtle">{note}</p>}</div>
        </Card>)}
      </section>

  </>;
}
