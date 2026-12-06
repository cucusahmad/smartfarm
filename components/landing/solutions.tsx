import Image from "next/image";
import { SectionHeading } from "./shared";

const solutions = [
  ["padi", "Pertanian padi", "Pantau kondisi air selama fase budidaya."],
  ["sawah", "Persawahan", "Awasi level air di beberapa petak sawah."],
  ["perkebunan", "Perkebunan", "Kelompokkan perangkat menurut blok kebun."],
  ["hortikultura", "Hortikultura", "Pantau ketersediaan air untuk bedeng tanaman."],
  ["greenhouse", "Greenhouse", "Lihat kondisi air dari satu dashboard."],
  ["irigasi", "Sistem irigasi", "Amati perubahan tinggi air di saluran."],
  ["penampungan", "Penampungan air", "Pantau level air pada bak atau kolam."],
  ["terintegrasi", "Pertanian terintegrasi", "Kelola perangkat di berbagai area usaha tani."],
] as const;

export function Solutions() {
  return <section id="solusi" className="sf-section sf-tinted">
    <div className="sf-container">
      <SectionHeading label="Solusi pertanian" title="Satu sistem, beragam kebutuhan lahan.">
        Potensi penerapan AgriConnect untuk pemantauan air dan pengelolaan perangkat pertanian.
      </SectionHeading>
      <div className="sf-solutions">{solutions.map(([image, title, text]) =>
        <article key={image}>
          <div className="sf-solution-image"><Image src={`/smartfarm/${image}.webp`} alt="" fill sizes="(min-width: 1200px) 280px, (min-width: 900px) 25vw, (min-width: 520px) 50vw, 100vw" /></div>
          <h3>{title}</h3><p>{text}</p>
        </article>
      )}</div>
    </div>
  </section>;
}
