import { notFound } from 'next/navigation'
import { connection } from 'next/server'

export const metadata = { title: 'No encontramos esta pantalla' }

/** Any address of the panel that is no screen: its 404 (`not-found.tsx`) shows with the menu, not on a blank page. */
export default async function MissingScreenPage() {
  // On each request, like the rest of the panel: its layout cannot be prerendered around a 404.
  await connection()
  notFound()
}
