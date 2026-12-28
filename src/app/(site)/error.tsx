"use client";

import { SiteMessage } from "@/components/sections/site-message";

/** A page of the site broke. */
export default function SiteError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <SiteMessage
      kicker="Algo falló"
      title="No pudimos mostrar"
      highlight="esta página."
      action={
        <button
          type="button"
          onClick={retry}
          className="rounded-full bg-brand px-6 py-3 text-[15px] font-medium text-on-brand transition-colors hover:bg-brand-2"
        >
          Reintentar
        </button>
      }
    >
      El problema es nuestro, no de tu conexión. Probá de nuevo en un momento.
    </SiteMessage>
  );
}
