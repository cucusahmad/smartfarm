import Image from "next/image";
import { Activity, Droplets, Radio, Zap } from "lucide-react";
import { LandingLink } from "./shared";

const waterTrend = "M0 28 C14 28 19 19 33 20 S51 25 67 19 S86 15 101 17 S117 22 134 13 S154 12 169 14 S183 6 199 8 S223 5 240 4";

export function Hero() {
  return <section className="sf-hero">
    <div className="sf-container sf-hero-grid">
      <div className="sf-hero-copy">
        <p className="sf-hero-label"><span /> SMART AGRICULTURE &amp; IoT PLATFORM</p>
        <h1>Teknologi Cerdas untuk <em>Masa Depan Pertanian.</em></h1>
        <p className="sf-description">SmartFarm merupakan platform pertanian berbasis Internet of Things yang mengintegrasikan monitoring kondisi lahan, pengelolaan sumber daya air, sensor digital, dan otomatisasi pengairan dalam satu ekosistem yang terhubung secara real-time.</p>
        <div className="sf-actions">
          <LandingLink href="/login">Mulai Sekarang</LandingLink>
          <LandingLink href="#platform" tone="outline">Jelajahi Platform</LandingLink>
        </div>
        <p className="sf-tagline"><Droplets size={15} aria-hidden="true" /> Smart Water. Smarter Farming.</p>
      </div>
      <figure className="sf-hero-visual">
        <Image src="/smartfarm/terraces.webp" alt="Teras persawahan hijau dengan jalur irigasi di Indonesia" fill preload sizes="(min-width: 1200px) 620px, (min-width: 900px) 53vw, 100vw" />
        <span className="sf-hero-live"><Activity size={15} aria-hidden="true" /> Monitoring Real-Time</span>
        <figcaption className="sf-float">
          <div className="sf-float-heading"><span className="sf-icon"><Droplets size={19} aria-hidden="true" /></span><strong>Monitoring Air</strong><span className="sf-demo">Demo</span></div>
          <dl className="sf-float-data">
            <div><dt>Water Level</dt><dd>81<span>%</span></dd></div>
            <div><dt>Ketinggian Air</dt><dd>162 <span>cm</span></dd></div>
          </dl>
          <svg className="sf-spark" viewBox="0 0 240 32" preserveAspectRatio="none" aria-hidden="true">
            <path d={`${waterTrend} L240 32 H0Z`} fill="#dcfce7" />
            <path d={waterTrend} fill="none" stroke="#16a34a" strokeWidth="2" />
          </svg>
          <div className="sf-float-status"><span><Radio size={14} aria-hidden="true" /> Sensor Online</span><span><Zap size={14} aria-hidden="true" /> Pompa Aktif</span></div>
        </figcaption>
      </figure>
    </div>
  </section>;
}
