import { Activity, Droplets, Layers3, Cpu } from "lucide-react";
import { SectionHeading } from "./shared";

const capabilities = [
  { icon: Activity, title: "Real-Time Monitoring", text: "Lihat kondisi air dan pembacaan sensor terbaru dari dashboard." },
  { icon: Droplets, title: "Smart Irrigation", text: "Atur mode pengairan dan pantau status pompa sesuai kondisi air." },
  { icon: Layers3, title: "Farm Management", text: "Kelola beberapa lahan beserta sensor dan pompa dalam satu akun." },
  { icon: Cpu, title: "IoT Automation", text: "Hubungkan pembacaan sensor dengan aturan pengairan yang Anda atur." },
];

export function Overview() {
  return <section id="platform" className="sf-section sf-overview">
    <div className="sf-container">
      <SectionHeading label="Platform AgriConnect" title="Satu Platform, Seluruh Ekosistem Pertanian.">
        AgriConnect menghubungkan lahan, sensor, pompa, dan pengguna. Data dari perangkat lapangan masuk ke dashboard agar Anda bisa memantau air dan mengelola pengairan dari satu tempat.
      </SectionHeading>
      <div className="sf-capabilities">{capabilities.map(({ icon: Icon, title, text }) =>
        <article key={title}><span className="sf-icon"><Icon size={22} aria-hidden="true" /></span><h3>{title}</h3><p>{text}</p></article>
      )}</div>
    </div>
  </section>;
}
