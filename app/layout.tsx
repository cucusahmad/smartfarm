import type { Metadata } from "next";
import { FirebaseAnalytics } from "@/components/firebase-analytics";
import "./globals.css";

export const metadata: Metadata = {
  title: "Smart Farm | Kontrol Irigasi",
  description: "Dashboard Smart Farm untuk memantau irigasi dan mengatur pompa air.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script id="smartfarm-theme">{`
          try {
            const theme = localStorage.getItem("smartfarm-theme");
            if (theme === "light" || theme === "dark") {
              document.documentElement.dataset.theme = theme;
            }
          } catch {}
        `}</script>
      </head>
      <body>
        <FirebaseAnalytics />
        {children}
      </body>
    </html>
  );
}
