import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AgriConnect",
    short_name: "AgriConnect",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    theme_color: "#166534",
    background_color: "#FFFFFF",
    lang: "id-ID",
    description: "Platform pertanian cerdas untuk monitoring dan pengendalian irigasi.",
    icons: [
      { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
