import type { Metadata } from "next";
import { SiteMessage } from "@/components/sections/site-message";
import { NOT_FOUND_FONTS } from "./global-not-found-fonts";
import "./(site)/globals.css";

// The landing and the panel each have their own root layout, so an address of neither has none: this is the whole
// document. The panel's wrong addresses have their own page, with its menu (src/app/admin/(panel)/not-found.tsx).
export const metadata: Metadata = {
  title: "No encontramos esta página | Polisend",
  description: "La dirección no corresponde a ninguna página de Polisend.",
};

export default function GlobalNotFound() {
  return (
    <html lang="es-AR" className={NOT_FOUND_FONTS}>
      <body>
        <SiteMessage kicker="Error 404" title="No encontramos" highlight="esta página.">
          Puede que el enlace esté mal escrito o que la página haya cambiado de lugar.
        </SiteMessage>
      </body>
    </html>
  );
}
