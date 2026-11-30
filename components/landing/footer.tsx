import { Suspense } from "react";
import { connection } from "next/server";
import { LandingBrand } from "./shared";

const groups = [
  { title: "Produk", links: [["Platform", "#platform"], ["Fitur", "#fitur"], ["Demo dashboard", "#dashboard-demo"], ["FAQ", "#faq"]] },
  { title: "Solusi pertanian", links: [["Penerapan SmartFarm", "#solusi"], ["Sistem irigasi cerdas", "#cara-kerja"]] },
  { title: "Teknologi", links: [["Ekosistem teknologi", "#teknologi"], ["Tentang SmartFarm", "#tentang"]] },
];

async function Copyright() {
  await connection();
  return <p>© {new Date().getFullYear()} SmartFarm.</p>;
}

export function Footer() {
  return <footer id="tentang" className="sf-footer">
    <div className="sf-container">
      <div className="sf-footer-grid">
        <div><LandingBrand /><p>SmartFarm adalah platform IoT untuk memantau air dan mengelola irigasi, lahan, serta perangkat pertanian dari satu dashboard.</p></div>
        {groups.map(({ title, links }) => <nav key={title} aria-label={title}><h2>{title}</h2>
          {links.map(([label, href]) => <a key={href} href={href}>{label}</a>)}
        </nav>)}
      </div>
      <div className="sf-footer-bottom">
        <Suspense fallback={<p>© SmartFarm.</p>}><Copyright /></Suspense>
        <p>Smart Water. Smarter Farming.</p>
      </div>
    </div>
  </footer>;
}
