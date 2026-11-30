import { Activity, Bell, Check, Droplets, Gauge, Layers3 } from "lucide-react";
import { SectionHeading } from "./shared";

const groups = [
  { icon: Droplets, style: "water", title: "Pemantauan air", items: ["Monitoring ketinggian air", "Monitoring persentase level air"] },
  { icon: Layers3, style: "devices", title: "Manajemen lahan dan perangkat", items: ["Manajemen banyak lahan", "Manajemen banyak sensor", "Manajemen banyak pompa", "Monitoring status konektivitas perangkat"] },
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
          <p className="sf-feature-state">Tersedia</p>
          <h3>{title}</h3>
          <ul>{items.map((item) => <li key={item}><Check size={16} aria-hidden="true" />{item}</li>)}</ul>
          {style === "water" && <div className="sf-water-preview"><small>Level air · Demo</small><strong>81%</strong><progress value={81} max={100} aria-label="Level air demo, 81 persen" /></div>}
        </article>)}
        <article className="sf-feature sf-feature-roadmap">
          <span className="sf-icon"><Bell size={22} aria-hidden="true" /></span>
          <div><p className="sf-feature-state">Dalam pengembangan</p><h3>Integrasi perangkat dan peringatan</h3>
            <ul><li>Estimasi volume air berdasarkan konfigurasi</li><li>Otomatisasi pengairan dan kontrol pompa fisik jarak jauh</li><li>Notifikasi kondisi kritis</li></ul>
          </div>
        </article>
      </div>
    </div>
  </section>;
}
