import type { MetadataRoute } from "next";
import { MARQUE } from "@/lib/marque";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: MARQUE.nom, short_name: MARQUE.nom, description: MARQUE.accroche, lang: "fr", start_url: "/", display: "standalone",
    background_color: "#ffffff", theme_color: "#4a1d3f", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
