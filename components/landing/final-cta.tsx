import Image from "next/image";
import { LandingLink } from "./shared";

export function FinalCta() {
  return <section className="sf-section sf-cta-section">
    <div className="sf-container">
      <div className="sf-cta">
        <Image src="/smartfarm/terraces.webp" alt="" fill sizes="(min-width: 1200px) 1200px, 100vw" />
        <div className="sf-cta-content">
          <p className="sf-kicker">Pertanian Cerdas, Terhubung, dan Efisien.</p>
          <h2>Transformasikan Pertanian Anda dengan Teknologi.</h2>
          <p>Kelola lahan, pantau kondisi air, dan otomatisasikan pengairan dalam satu platform AgriConnect.</p>
          <div className="sf-actions"><LandingLink href="/login" tone="white">Mulai Menggunakan AgriConnect</LandingLink><LandingLink href="/dashboard" tone="glass">Masuk ke Dashboard</LandingLink></div>
        </div>
      </div>
    </div>
  </section>;
}
