import Image from "next/image";
import { ChartLine, Cloud, Cpu, Radio } from "lucide-react";
import { SectionHeading } from "./shared";

const layers = [
  { icon: Cpu, title: "Perangkat lapangan", items: ["Internet of Things", "ESP32", "Ultrasonic Sensor"] },
  { icon: Radio, title: "Konektivitas", items: ["Wireless Communication"] },
  { icon: Cloud, title: "Penyimpanan data", items: ["Firebase Realtime Database", "Cloud Computing"] },
  { icon: ChartLine, title: "Pemantauan dan aturan", items: ["Real-Time Data Processing", "Smart Automation"] },
];

export function Technology() {
  return <section id="teknologi" className="sf-section sf-tinted">
    <div className="sf-container">
      <SectionHeading label="Technology Ecosystem" title="Dari perangkat lapangan ke dashboard.">
        Perangkat membaca kondisi air, jaringan mengirim data, dan cloud membuat pembacaan tersedia untuk pemantauan serta evaluasi aturan pengairan.
      </SectionHeading>
      <div className="sf-tech">
        <figure className="sf-tech-photo"><Image src="/smartfarm/iot.webp" alt="Ilustrasi sensor ultrasonik di atas saluran air persawahan" fill sizes="(min-width: 1000px) 520px, 100vw" /><figcaption>Ilustrasi perangkat IoT</figcaption></figure>
        <ol className="sf-tech-layers">{layers.map(({ icon: Icon, title, items }) => <li key={title}>
          <span className="sf-icon"><Icon size={22} aria-hidden="true" /></span><div><h3>{title}</h3><p>{items.join(" · ")}</p></div>
        </li>)}</ol>
      </div>
    </div>
  </section>;
}
