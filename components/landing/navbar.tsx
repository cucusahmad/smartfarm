import Link from "next/link";
import { Menu } from "lucide-react";
import { LandingBrand, LandingLink, navigation } from "./shared";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

export function Navbar() {
  return <header className="sf-nav">
    <nav className="sf-container sf-nav-inner" aria-label="Navigasi utama">
      <LandingBrand />
      <div className="sf-nav-links">
        {navigation.map(([label, href]) => <a key={href} href={href}>{label}</a>)}
      </div>
      <div className="sf-nav-actions">
        <LandingLink href="/login" tone="ghost">Masuk</LandingLink>
        <LandingLink href="/login">Mulai Sekarang</LandingLink>
      </div>
      <div className="sf-mobile-menu">
        <Sheet>
          <SheetTrigger className="sf-menu-button" aria-label="Buka navigasi"><Menu size={24} /></SheetTrigger>
          <SheetContent>
            <SheetTitle className="sf-sheet-title">AgriConnect</SheetTitle>
            <SheetDescription className="sr-only">Navigasi halaman dan akses akun AgriConnect.</SheetDescription>
            <nav className="sf-sheet-links" aria-label="Navigasi seluler">
              {navigation.map(([label, href]) => <SheetClose key={href} asChild><a href={href}>{label}</a></SheetClose>)}
            </nav>
            <div className="sf-sheet-actions">
              <SheetClose asChild><Link href="/login" className="sf-button sf-button-outline">Masuk</Link></SheetClose>
              <SheetClose asChild><Link href="/login" className="sf-button sf-button-primary">Mulai Sekarang</Link></SheetClose>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  </header>;
}
