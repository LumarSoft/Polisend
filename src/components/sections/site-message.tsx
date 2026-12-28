import type { ReactNode } from "react";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";

/** A page of the site that has only something to say (a 404, an error), in the landing's look. */
export function SiteMessage({
  kicker,
  title,
  highlight,
  children,
  action,
}: {
  kicker: string;
  title: string;
  highlight: string;
  children: ReactNode;
  /** What to do first; the way back to the start is always there. */
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b border-fg/6">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center px-5 sm:px-8 lg:h-[72px] lg:px-10">
          <Link href="/" aria-label="Polisend, ir al inicio" className="text-[20px] text-fg sm:text-[22px]">
            <Logo />
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col justify-center px-5 py-16 sm:px-8 lg:px-10">
        <p className="font-mono text-[12px] tracking-[0.2em] text-brand uppercase">{kicker}</p>
        <h1 className="mt-5 max-w-[820px] font-display text-[clamp(2.4rem,5vw,4.4rem)] leading-[0.95] font-bold tracking-[-0.04em]">
          {title}{" "}
          <span className="font-serif font-normal tracking-[-0.02em] text-brand italic">{highlight}</span>
        </h1>
        <p className="mt-6 max-w-[560px] text-[17px] leading-relaxed text-fg/70">{children}</p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
          {action}
          <Link href="/" className="text-[15px] font-medium text-fg/80 transition-colors hover:text-brand">
            Ir al inicio
          </Link>
          <Link href="/admin" className="text-[15px] font-medium text-fg/80 transition-colors hover:text-brand">
            Entrar al panel
          </Link>
        </div>
      </main>
    </div>
  );
}
