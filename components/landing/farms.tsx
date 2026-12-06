import { Layers3, MapPin, Radio, Zap } from "lucide-react";
import { SectionHeading } from "./shared";

const farms = [
  { name: "Lahan A", sensors: ["Sensor 1", "Sensor 2"], pumps: ["Pompa 1"] },
  { name: "Lahan B", sensors: ["Sensor 3", "Sensor 4"], pumps: ["Pompa 2", "Pompa 3"] },
];

export function Farms() {
  return <section className="sf-section">
    <div className="sf-container sf-split">
      <SectionHeading label="Multi-Farm Management" title="Banyak lahan, satu akun.">
        Kelompokkan sensor dan pompa berdasarkan lahan. Setiap perangkat memiliki tempat yang jelas sehingga lebih mudah menemukan pembacaan dan pengaturan yang Anda perlukan.
      </SectionHeading>
      <div className="sf-tree">
        <div className="sf-tree-root"><Layers3 size={20} aria-hidden="true" />AgriConnect Platform<span className="sf-demo">Contoh</span></div>
        <ul className="sf-tree-branches">{farms.map(({ name, sensors, pumps }) => <li key={name}>
          <h3><MapPin size={16} aria-hidden="true" />{name}</h3>
          <ul>{sensors.map((sensor) => <li key={sensor}><Radio size={15} aria-hidden="true" />{sensor}</li>)}
          {pumps.map((pump) => <li key={pump}><Zap size={15} aria-hidden="true" />{pump}</li>)}</ul>
        </li>)}</ul>
      </div>
    </div>
  </section>;
}
