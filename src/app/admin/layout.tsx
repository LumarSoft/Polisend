import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { PANEL_THEME_SCRIPT } from '@/features/admin/lib/panel-theme'
import { Providers } from './providers'
import './panel.css'

// The panel has its own root layout (fonts, theme and styles apart from the landing's), so going from the landing
// to /admin is a full page load and neither stylesheet leaks into the other.
// The panel's type, in every palette.
const geist = Geist({ subsets: ['latin'], variable: '--font-geist', display: 'swap' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono', display: 'swap' })

// The panel is a client app behind a login: it reads the URL and the session in the browser, so it renders on each
// request instead of being prerendered. The landing keeps Cache Components' static shell.
export const instant = false

export const metadata: Metadata = {
  title: { template: '%s · Polisend', default: 'Panel · Polisend' },
  description: 'Panel de gestión de Polisend, el asistente de WhatsApp para productores de seguros.',
  robots: { index: false, follow: false },
  // The panel installs as an app of its own (docs/panel/installable.md); the landing has its manifest in (site).
  manifest: '/panel.webmanifest',
  appleWebApp: { capable: true, title: 'Polisend', statusBarStyle: 'default' },
}

// `cover`: without it an iPhone does not say where its home bar is (panel.css).
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' }

export default function AdminRootLayout({ children }: LayoutProps<'/admin'>) {
  return (
    <html lang="es" className={`${geist.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PANEL_THEME_SCRIPT }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
