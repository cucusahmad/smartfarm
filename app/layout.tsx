import type { Metadata, Viewport } from "next";
import { FirebaseAnalytics } from "@/components/firebase-analytics";
import { PwaRegistration } from "@/components/pwa-registration";
import "./globals.css";

export const metadata: Metadata = {
  title: "AgriConnect | Pertanian Cerdas, Terhubung, dan Efisien.",
  icons: { apple: "/pwa/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "AgriConnect", statusBarStyle: "default" },
  description: "Platform pertanian cerdas untuk monitoring dan pengendalian irigasi.",
};

export const viewport: Viewport = { themeColor: "#166534", viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id-ID" suppressHydrationWarning>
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
        <PwaRegistration />
        <FirebaseAnalytics />
        {children}
      </body>
    </html>
  );
}
