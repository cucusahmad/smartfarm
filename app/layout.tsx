import type { Metadata } from "next";
import Script from "next/script";
import { FirebaseAnalytics } from "@/components/firebase-analytics";
import "./globals.css";

export const metadata: Metadata = {
  title: "Smart Farm | Kontrol Irigasi",
  description: "Dashboard Smart Farm untuk memantau irigasi dan mengatur pompa air.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body>
        <Script id="smartfarm-theme" strategy="beforeInteractive">{`
          try {
            const theme = localStorage.getItem("smartfarm-theme");
            if (theme === "light" || theme === "dark") {
              document.documentElement.dataset.theme = theme;
            }
          } catch {}
        `}</Script>
        <FirebaseAnalytics />
        {children}
      </body>
    </html>
  );
}
