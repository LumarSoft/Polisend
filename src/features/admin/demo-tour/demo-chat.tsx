'use client'

import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { useReducedMotion } from 'framer-motion'
import { ArrowLeft, CheckCheck, FileText, ImageIcon, Play, RotateCcw, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { DemoCase, DemoMessage } from './demo-cases'

/** Pause before each message shows while a chat plays: the client "types" a bit longer than the bot answers. */
const CLIENT_PAUSE_MS = 1100
const BOT_PAUSE_MS = 800

/** WhatsApp's own marks: *bold* and _italic_, line by line. */
function Formatted({ text }: { text: string }) {
  const parts = text.split(/(\*[^*\n]+\*|_[^_\n]+_)/g)
  return (
    <>
      {parts.map((part, i) => {
        if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) {
          return <strong key={i}>{part.slice(1, -1)}</strong>
        }
        if (part.length > 2 && part.startsWith('_') && part.endsWith('_')) {
          return <em key={i}>{part.slice(1, -1)}</em>
        }
        return <Fragment key={i}>{part}</Fragment>
      })}
    </>
  )
}

function Bubble({ mine, time, children }: { mine: boolean; time: string; children: ReactNode }) {
  return (
    <div className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'relative max-w-[86%] rounded-lg px-2 pt-1.5 pb-1 text-[13px] leading-[1.38] text-(--wa-text) shadow-[0_1px_0.5px_rgb(11_20_26/0.13)]',
          mine ? 'rounded-tr-none bg-(--wa-bubble-out)' : 'rounded-tl-none bg-(--wa-bubble-in)',
        )}
      >
        {children}
        <span className="float-right mt-1 ml-2 flex translate-y-0.5 items-center gap-0.5 text-[10.5px] text-(--wa-text-2)">
          {time}
          {mine && <CheckCheck className="size-3.5 text-[#53bdeb]" />}
        </span>
      </div>
    </div>
  )
}

function Message({ message }: { message: DemoMessage }) {
  const mine = message.from === 'client'

  if ('audio' in message) {
    return (
      <Bubble mine={mine} time={message.time}>
        <div className="flex w-56 items-center gap-2 py-1">
          <Play className="size-5 shrink-0 fill-(--wa-icon) text-(--wa-icon)" />
          <div className="flex h-6 flex-1 items-center gap-[2px]" aria-hidden>
            {Array.from({ length: 28 }, (_, i) => (
              <span
                key={i}
                className="w-[3px] rounded-full bg-(--wa-wave)"
                style={{ height: `${30 + ((i * 37) % 70)}%` }}
              />
            ))}
          </div>
          <span className="text-[11px] text-(--wa-text-2) tabular-nums">
            0:{String(message.seconds).padStart(2, '0')}
          </span>
        </div>
        <p className="mt-0.5 border-t border-(--wa-tint-strong) pt-1 text-[12px] text-(--wa-text-2) italic">
          🎤 El bot entendió: «{message.audio}»
        </p>
      </Bubble>
    )
  }

  if ('photos' in message) {
    const shown = Math.min(message.photos, 4)
    return (
      <Bubble mine={mine} time={message.time}>
        <div className={cn('grid gap-1 pt-0.5', shown === 1 ? 'w-40 grid-cols-1' : 'w-48 grid-cols-2')}>
          {Array.from({ length: shown }, (_, i) => (
            <div
              key={i}
              className="relative grid aspect-square place-items-center rounded-md bg-(--wa-tint-strong) text-(--wa-icon)"
            >
              <ImageIcon className="size-6 opacity-70" />
              {i === shown - 1 && message.photos > shown && (
                <span className="absolute inset-0 grid place-items-center rounded-md bg-black/45 text-[18px] font-semibold text-white">
                  +{message.photos - shown}
                </span>
              )}
            </div>
          ))}
        </div>
        <span className="mt-1 block text-[12px] text-(--wa-text-2)">
          {message.photos === 1 ? '📷 Foto' : `📷 ${message.photos} fotos`}
        </span>
      </Bubble>
    )
  }

  if ('document' in message) {
    return (
      <Bubble mine={mine} time={message.time}>
        <div className="flex w-56 items-center gap-2.5 rounded-md bg-(--wa-tint) p-2">
          <span className="grid size-9 shrink-0 place-items-center rounded bg-[#e2453c] text-white">
            <FileText className="size-4.5" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-medium">{message.document}</span>
            <span className="block text-[11px] text-(--wa-text-2)">PDF · bajado de Triunfo</span>
          </span>
        </div>
      </Bubble>
    )
  }

  return (
    <div>
      <Bubble mine={mine} time={message.time}>
        <span className="whitespace-pre-line">
          <Formatted text={message.text} />
        </span>
      </Bubble>
      {message.buttons && (
        <div className="mt-1 flex max-w-[86%] flex-wrap gap-1">
          {message.buttons.map(button => (
            <span
              key={button}
              className="flex-1 rounded-lg bg-(--wa-bubble-in) px-3 py-1.5 text-center text-[12.5px] font-medium whitespace-nowrap text-(--wa-link) shadow-[0_1px_0.5px_rgb(11_20_26/0.13)]"
            >
              {button}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * A chat of the tour as the client sees it on the phone: the client's messages in green, the bot's in
 * white. It plays message by message when it opens (all at once with reduced motion) and can play again.
 */
export function DemoChat({ chat }: { chat: DemoCase }) {
  const reduced = useReducedMotion()
  const total = chat.messages.length
  const [play, setPlay] = useState({ id: chat.id, run: 0, shown: reduced ? total : 1 })
  const scrollRef = useRef<HTMLDivElement>(null)

  // Another chat starts from its first message: reset during render, no effect needed.
  if (play.id !== chat.id) setPlay({ id: chat.id, run: play.run + 1, shown: reduced ? total : 1 })
  const shown = play.id === chat.id ? play.shown : 1

  useEffect(() => {
    if (shown >= total) return
    const next = chat.messages[shown]
    const timer = window.setTimeout(
      () => setPlay(prev => ({ ...prev, shown: prev.shown + 1 })),
      next.from === 'client' ? CLIENT_PAUSE_MS : BOT_PAUSE_MS,
    )
    return () => window.clearTimeout(timer)
  }, [shown, total, chat])

  useEffect(() => {
    const box = scrollRef.current
    box?.scrollTo({ top: box.scrollHeight, behavior: reduced ? 'auto' : 'smooth' })
  }, [shown, play.run, reduced])

  const typing = shown < total && chat.messages[shown].from === 'bot'

  return (
    <div className="wa flex h-full flex-col overflow-hidden rounded-[26px] border-[6px] border-ink bg-(--wa-surface) shadow-[0_30px_70px_-20px_rgb(0_0_0/0.55)]">
      <div className="flex items-center gap-2.5 bg-(--wa-green-dark) px-3 py-2.5 text-(--wa-on-green)">
        <ArrowLeft className="size-4.5 shrink-0" />
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/20">
          <ShieldCheck className="size-4.5" />
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[14px] font-semibold">Tu productora de seguros</span>
          <span className="block truncate text-[11.5px] opacity-85">
            {typing ? 'escribiendo…' : `Cuenta de empresa · chat con ${chat.contact}`}
          </span>
        </span>
        <button
          type="button"
          onClick={() => setPlay(prev => ({ ...prev, run: prev.run + 1, shown: reduced ? total : 1 }))}
          className="grid size-8 shrink-0 place-items-center rounded-full transition-colors hover:bg-white/15"
          aria-label="Reproducir la charla de nuevo"
          title="Reproducir de nuevo"
        >
          <RotateCcw className="size-4" />
        </button>
      </div>

      <div ref={scrollRef} className="wa-wallpaper flex-1 space-y-1.5 overflow-y-auto px-3 py-3">
        {chat.messages.slice(0, shown).map((message, i) => (
          <div key={`${play.run}-${i}`} className="animate-in fade-in-0 slide-in-from-bottom-1 duration-300">
            <Message message={message} />
          </div>
        ))}
        {typing && (
          <div className="flex justify-start">
            <span className="flex gap-1 rounded-lg rounded-tl-none bg-(--wa-bubble-in) px-3 py-2.5 shadow-[0_1px_0.5px_rgb(11_20_26/0.13)]">
              {[0, 150, 300].map(delay => (
                <span
                  key={delay}
                  className="size-1.5 animate-bounce rounded-full bg-(--wa-text-2)"
                  style={{ animationDelay: `${delay}ms` }}
                />
              ))}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
