import { Cloud, Cpu, Droplets, Power, Settings2 } from "lucide-react";
import { SectionHeading } from "./shared";
import { FlowMotion } from "./flow-motion";

const steps = [
  { icon: Droplets, title: "Water Sensor", text: "Sensor ultrasonik membaca ketinggian air di lahan." },
  { icon: Cpu, title: "IoT Device", text: "ESP32 mengirim hasil pembacaan melalui jaringan nirkabel." },
  { icon: Cloud, title: "Cloud Database", text: "Firebase menerima data agar dapat ditampilkan di dashboard." },
  { icon: Settings2, title: "Automation Engine", text: "Sistem mengevaluasi batas ketinggian air sesuai konfigurasi." },
  { icon: Power, title: "Water Pump", text: "Pengguna dapat memilih mode otomatis atau manual dan memantau status pompa." },
];

export function Irrigation() {
  return <section id="cara-kerja" className="sf-section sf-tinted">
    <div className="sf-container">
      <SectionHeading label="Smart Irrigation System" title="Dari sensor ke keputusan pengairan.">
        Pantau kondisi lahan dan status pengairan di dashboard. Pada alur otomasi, aturan ketinggian air menentukan kapan pompa perlu menyala atau berhenti.
      </SectionHeading>
      <FlowMotion><ol className="sf-flow">{steps.map(({ icon: Icon, title, text }) => <li key={title}>
        <div className="sf-flow-node"><Icon size={25} aria-hidden="true" /><i aria-hidden="true" /></div><h3>{title}</h3><p>{text}</p>
      </li>)}</ol></FlowMotion>
    </div>
  </section>;
}
