import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

/**
 * The landing's manifest. Not `app/manifest.ts`: Next would put that one in every page, over the panel's own
 * (public/panel.webmanifest), and the panel would install as the landing.
 */
const MANIFEST: MetadataRoute.Manifest = {
  name: "Polisend · Bot de WhatsApp para productores de seguros",
  short_name: SITE.name,
  description: SITE.description,
  lang: "es-AR",
  start_url: "/",
  display: "browser",
  background_color: "#f5f7fa",
  theme_color: "#1f4fe0",
  icons: [
    { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    { src: "/apple-icon", sizes: "180x180", type: "image/png" },
  ],
};

export function GET(): Response {
  return new Response(JSON.stringify(MANIFEST), { headers: { "Content-Type": "application/manifest+json" } });
}
