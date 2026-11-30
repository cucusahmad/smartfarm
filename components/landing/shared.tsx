import Link from "next/link";
import { Leaf } from "lucide-react";
import { Button } from "@/components/ui/button";

export const navigation = [
  ["Beranda", "#beranda"],
  ["Fitur", "#fitur"],
  ["Solusi", "#solusi"],
  ["Cara Kerja", "#cara-kerja"],
  ["Teknologi", "#teknologi"],
  ["Tentang Kami", "#tentang"],
] as const;

export function LandingBrand() {
  return <Link href="/" className="sf-brand"><span><Leaf size={20} aria-hidden="true" /></span>SmartFarm</Link>;
}

export function LandingLink({ href, children, tone = "primary" }: {
  href: string;
  children: React.ReactNode;
  tone?: "primary" | "outline" | "ghost" | "white" | "glass";
}) {
  return <Button asChild className={`sf-button sf-button-${tone}`}>
    {href.startsWith("#") ? <a href={href}>{children}</a> : <Link href={href}>{children}</Link>}
  </Button>;
}

export function SectionHeading({ label, title, children }: {
  label: string;
  title: string;
  children?: React.ReactNode;
}) {
  return <div className="sf-heading">
    <p className="sf-kicker">{label}</p>
    <h2>{title}</h2>
    {children && <p className="sf-description">{children}</p>}
  </div>;
}
