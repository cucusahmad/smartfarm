import { Activity, Check, Droplets, Gauge, Layers3 } from "lucide-react";
import { SectionHeading } from "./shared";

const groups = [
  { icon: Droplets, style: "water", title: "Pemantauan air", items: ["Monitoring ketinggian air", "Pemantauan status sensor"] },
  { icon: Layers3, style: "devices", title: "Manajemen lahan dan perangkat", items: ["Manajemen lahan dan kelompok tani", "Manajemen banyak sensor", "Manajemen banyak pompa", "Monitoring status konektivitas perangkat"] },
  { icon: Activity, style: "history", title: "Riwayat dan analisis", items: ["Riwayat pembacaan selama sesi Live Monitor", "Analisis visual kondisi pengairan lewat grafik level air"] },
  { icon: Gauge, style: "control", title: "Pengaturan irigasi", items: ["Mode otomatis dan manual", "Pengaturan status pompa jarak jauh di dashboard"] },
];

export function Features() {
  return <section id="fitur" className="sf-section sf-tinted">
    <div className="sf-container">
      <SectionHeading label="Fitur" title="Dari kondisi air hingga pengelolaan lahan.">
        Pantau pembacaan sensor, kelola perangkat, dan atur mode pengairan sesuai kebutuhan setiap lahan.
      </SectionHeading>
      <div className="sf-bento">
        {groups.map(({ icon: Icon, style, title, items }) => <article key={style} className={`sf-feature sf-feature-${style}`}>
          <span className="sf-icon"><Icon size={22} aria-hidden="true" /></span>
          <h3>{title}</h3>
          <ul>{items.map((item) => <li key={item}><Check size={16} aria-hidden="true" />{item}</li>)}</ul>
        </article>)}
      </div>
    </div>
  </section>;
}
