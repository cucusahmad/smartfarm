import { Check } from "lucide-react";
import { SectionHeading } from "./shared";

const benefits = [
  ["Efisiensi penggunaan air", "Gunakan pembacaan level air untuk menentukan kapan pengairan diperlukan."],
  ["Optimalisasi konsumsi energi", "Gunakan kondisi lahan sebagai acuan saat merencanakan penggunaan pompa."],
  ["Pengurangan pekerjaan manual", "Kurangi kebutuhan untuk memeriksa level air langsung di lapangan."],
  ["Pemantauan lahan jarak jauh", "Akses pembacaan sensor dari dashboard saat perangkat terhubung."],
  ["Pengambilan keputusan berbasis data", "Amati tren level air untuk menilai kondisi pengairan."],
  ["Mendukung pertanian berkelanjutan", "Sesuaikan pengairan dengan kebutuhan lahan dan ketersediaan air."],
  ["Pengelolaan perangkat secara terpusat", "Kelola daftar sensor dan pompa dari satu akun."],
];

export function Benefits() {
  return <section className="sf-section sf-benefits">
    <div className="sf-container sf-split">
      <SectionHeading label="Manfaat AgriConnect" title="Lebih Efisien, Lebih Produktif, Lebih Berkelanjutan." />
      <ul>{benefits.map(([title, text]) => <li key={title}><span className="sf-icon"><Check size={16} aria-hidden="true" /></span><div><h3>{title}</h3><p>{text}</p></div></li>)}</ul>
    </div>
  </section>;
}
