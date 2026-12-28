"use client";

/**
 * The last resort: the root layout itself broke (the landing's or the panel's), so there is no stylesheet or font to
 * count on. It replaces the whole document.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="es-AR">
      <head>
        <title>Algo falló | Polisend</title>
        <style>{`
          :root { color-scheme: light dark; }
          body { margin: 0; min-height: 100vh; display: grid; place-items: center; font: 16px/1.6 system-ui, sans-serif; text-align: center; }
          main { padding: 24px; max-width: 420px; }
          h1 { font-size: 22px; margin: 0 0 8px; }
          p { margin: 0 0 20px; opacity: 0.75; }
          button { font: inherit; font-weight: 600; border: 0; border-radius: 8px; padding: 10px 20px; background: #1f4fe0; color: #fff; cursor: pointer; }
        `}</style>
      </head>
      <body>
        <main>
          <h1>Algo falló</h1>
          <p>El problema es nuestro, no de tu conexión. Probá de nuevo; si sigue igual, recargá la página.</p>
          <button type="button" onClick={retry}>
            Reintentar
          </button>
        </main>
      </body>
    </html>
  );
}
