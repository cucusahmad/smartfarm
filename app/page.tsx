import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { Navbar } from "@/components/landing/navbar";
import { Hero } from "@/components/landing/hero";
import { Overview } from "@/components/landing/overview";
import { Features } from "@/components/landing/features";
import { Dashboard } from "@/components/landing/dashboard";
import { Irrigation } from "@/components/landing/irrigation";
import { Farms } from "@/components/landing/farms";
import { Solutions } from "@/components/landing/solutions";
import { Benefits } from "@/components/landing/benefits";
import { Technology } from "@/components/landing/technology";
import { Faq } from "@/components/landing/faq";
import { FinalCta } from "@/components/landing/final-cta";
import { Footer } from "@/components/landing/footer";
import "./landing.css";

const title = "SmartFarm | Smart Water. Smarter Farming.";
const description = "Pantau ketinggian air, kelola sensor dan pompa, serta atur irigasi banyak lahan dalam satu platform pertanian berbasis IoT.";

export const metadata: Metadata = {
  metadataBase: process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL) : undefined,
  title,
  description,
  openGraph: { title, description, siteName: "SmartFarm", locale: "id_ID", type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

export default function Home() {
  return (
    <div className={`sf-site ${GeistSans.className}`}>
      <a className="sf-skip" href="#beranda">Lewati ke konten</a>
      <Navbar />
      <main id="beranda" tabIndex={-1}>
        <Hero />
        <Overview />
        <Features />
        <Dashboard />
        <Irrigation />
        <Farms />
        <Solutions />
        <Benefits />
        <Technology />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
