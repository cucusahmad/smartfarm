"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowUpRight, Cpu, MapPin, Map, Ruler, RefreshCw, Waves } from "lucide-react";

const conditions = {
  ok: { label: "Air mencukupi", color: "bg-emerald-600" },
  dry: { label: "Perlu pengairan", color: "bg-amber-500" },
  check: { label: "Periksa perangkat", color: "bg-rose-500" },
};
type Field = {
  id: number; name: string; address: string | null; area: number;
  sensors: number; online: number; needs: number; pumps: number; on: number; off: number;
  condition: keyof typeof conditions;
};
const format = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
const panel = "farm-panel min-w-0 p-5 shadow-sm";
const input = "farm-input min-h-11 min-w-0 rounded-xl border px-3 text-sm";

function commands({ pumps, on, off }: Pick<Field, "pumps" | "on" | "off">) {
  const unknown = pumps - on - off;
  return [on + " ON", off + " OFF", ...(unknown ? [unknown + " belum diketahui"] : [])].join(" · ");
}

export function Dashboard({ fields, farmer }: { fields: Field[]; farmer: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [query, search] = useState("");
  const [filter, select] = useState("");
  const sum = (key: "area" | "sensors" | "online" | "pumps" | "on" | "off") =>
    fields.reduce((total, field) => total + field[key], 0);
  const metrics = [
    { label: "Jumlah lahan", value: fields.length, icon: Map },
    { label: "Total luas lahan", value: format.format(sum("area")) + " m²", icon: Ruler },
    { label: "Sensor terdaftar", value: sum("sensors"), icon: Cpu,
      note: sum("online") + " ONLINE · " + (sum("sensors") - sum("online")) + " OFFLINE" },
    { label: "Pompa terdaftar", value: sum("pumps"), icon: Waves,
      note: commands({ pumps: sum("pumps"), on: sum("on"), off: sum("off") }) },
  ];
  const groups = Object.entries(conditions).map(([key, item]) => ({
    ...item, key, count: fields.filter(f => f.condition === key).length,
  }));
  const visible = fields.filter(f => (!filter || filter === f.condition) &&
    [f.name, f.address].some(value => value?.toLowerCase().includes(query.trim().toLowerCase())));

  return <div className={farmer ? "agri-admin mx-auto max-w-7xl p-4 sm:p-8" : "min-w-0"}>
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="farm-label mb-1">AgriConnect</p>
        <h1 className="text-3xl font-bold tracking-tight">Ringkasan lahan</h1>
      </div>
      <button className="farm-button-secondary flex min-h-11 items-center gap-2 rounded-xl border px-4 text-sm font-semibold"
        disabled={pending} onClick={() => start(() => router.refresh())}>
        <RefreshCw size={16} className={pending ? "animate-spin" : ""} /> Perbarui
      </button>
    </header>
    <section aria-label="Statistik semua lahan" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map(({ label, value, icon: Icon, note }) => <div key={label} className={panel}>
        <h2 className="farm-text-muted flex items-center gap-2 text-sm font-semibold">
          <Icon className="farm-text-accent" size={18} />{label}
        </h2>
        <p className="mt-3 text-2xl font-bold tabular-nums wrap-anywhere">{value}</p>
        {note && <p className="farm-text-muted mt-1 text-xs font-semibold">{note}</p>}
      </div>)}
    </section>
    <section className={panel + " mt-5"}>
      <h2 className="text-lg font-bold">Kondisi pengairan</h2>
      <div aria-hidden className="my-4 flex h-2.5 overflow-hidden rounded-full bg-slate-100">
        {groups.map(g => <span key={g.key} className={g.color} style={{ flexGrow: g.count }} />)}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {groups.map(g => <div key={g.key} className="flex items-center gap-2 text-sm">
          <span className={"size-2.5 shrink-0 rounded-full " + g.color} />{g.label}
          <strong className="ml-auto text-lg sm:ml-1">{g.count}</strong>
        </div>)}
      </div>
      <p className="farm-text-muted mt-3 text-xs">Perangkat nonaktif, data tidak lengkap, atau status kedaluwarsa diprioritaskan untuk pemeriksaan.</p>
    </section>
    <div className="mt-8 mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-bold">Daftar lahan</h2>
      {(fields.length > 1 || filter || query) && <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-2">
        <input className={input} type="search" aria-label="Cari nama atau lokasi" placeholder="Cari nama atau lokasi" value={query} onChange={e => search(e.target.value)} />
        <select className={input} aria-label="Kondisi lahan" value={filter} onChange={e => select(e.target.value)}>
          <option value="">Semua kondisi</option>
          {groups.map(g => <option key={g.key} value={g.key}>{g.label}</option>)}
        </select>
      </div>}
    </div>
    {!visible.length && <p className={panel}>{fields.length ? "Tidak ada lahan yang cocok." : "Belum ada lahan yang dapat diakses."}</p>}
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {visible.map(f => <article key={f.id} className={panel + " flex w-full max-w-lg flex-col wrap-anywhere"}>
        <div className="flex items-center gap-2 text-xs font-bold">
          <span className={"size-2.5 rounded-full " + conditions[f.condition].color} />{conditions[f.condition].label}
          <span className="farm-text-muted ml-auto">{format.format(f.area)} m²</span>
        </div>
        <h3 className="mt-4 text-xl font-bold">{f.name}</h3>
        <p className="farm-text-muted mt-1 flex gap-1 text-sm"><MapPin className="mt-0.5 shrink-0" size={15} />{f.address || "Lokasi belum tersedia"}</p>
        <dl className="my-5 space-y-3 border-y border-slate-200/60 py-4 text-sm">
          {[
            ["Sensor (" + f.sensors + ")", f.online + " online · " + (f.sensors - f.online) + " offline"],
            ["Perlu air", f.needs + " sensor"],
            ["Pompa", f.pumps],
            ["Perintah", commands(f)],
          ].map(([label, value]) => <div key={label} className="flex justify-between gap-2">
            <dt className="farm-text-muted">{label}</dt><dd className="text-right font-semibold">{value}</dd>
          </div>)}
        </dl>
        <Link prefetch={false} href={"/dashboard/monitoring/" + f.id} className="farm-button-primary mt-auto flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-bold">
          Buka Live Monitor <ArrowUpRight size={16} />
        </Link>
      </article>)}
    </div>
  </div>;
}
