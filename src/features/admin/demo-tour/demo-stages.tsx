'use client'

import { useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { SITE, whatsappUrl } from '@/lib/site'
import { cn } from '@/lib/utils'
import { usePhoneNumbers } from '../hooks/use-phone-numbers'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import { DEMO_CASES } from './demo-cases'
import { DemoChat } from './demo-chat'
import {
  BY_HOUR,
  CLOSED,
  CONTACT_MESSAGE,
  DAY,
  FLOW,
  LAUNCH,
  LIVE_CHALLENGES,
  MANUAL,
  MANUAL_DOCUMENTS,
  MARKET,
  OFFICE_HOURS,
  OFFICE_SOURCE,
  PILLARS,
  RESPONSE,
  TRUST,
  TRUST_FIGURES,
  VOLUME,
  WAITING,
  type DemoFigure,
} from './demo-figures'
import { DEMO_SKILLS, type DemoStage, type DemoStep } from './demo-steps'

/** Stages that need the whole width: a phone beside the text, a chart, a table. */
export const WIDE_STAGES: DemoStage[] = ['cases', 'volume', 'response', 'manual', 'day', 'close', 'live']

/** Cards come in one after the other. */
function Appear({ i, className, children }: { i: number; className?: string; children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 + i * 0.07, duration: 0.35 }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

function Title({ step, big = false }: { step: DemoStep; big?: boolean }) {
  return (
    <>
      <h2
        className={cn(
          'mt-3 font-display leading-[1.08] font-semibold tracking-tight text-balance text-ink',
          big ? 'text-[clamp(30px,4.2vw,46px)]' : 'text-[clamp(24px,3.2vw,36px)]',
        )}
      >
        {step.title}
      </h2>
      <p className="mt-3 max-w-[68ch] text-[15.5px] leading-relaxed text-pretty text-ink-3">{step.lead}</p>
    </>
  )
}

function Source({ children }: { children: ReactNode }) {
  return <p className="mt-5 text-[12px] leading-snug text-faint">{children}</p>
}

/** A number with what it means, on a card. */
function FigureCard({ figure, i, tone = 'ember' }: { figure: DemoFigure; i: number; tone?: 'ember' | 'ink' }) {
  return (
    <Appear i={i} className="rounded-xl border border-line bg-paper-2/60 p-4">
      <div
        className={cn(
          'font-display text-[clamp(24px,2.8vw,34px)] leading-none font-semibold tabular-nums',
          tone === 'ember' ? 'text-ember' : 'text-ink',
        )}
      >
        {figure.value}
      </div>
      <p className="mt-2 text-[13.5px] leading-snug text-pretty text-ink-2">{figure.label}</p>
      {figure.detail && <p className="mt-1 text-[12.5px] leading-snug text-pretty text-faint">{figure.detail}</p>}
      {figure.source && <p className="mt-2 text-[11.5px] leading-snug text-faint">{figure.source}</p>}
    </Appear>
  )
}

/** The welcome: what Polisend is, from the client's message to the office's panel. */
function IntroStage({ step }: { step: DemoStep }) {
  return (
    <>
      <Title step={step} big />
      <div className="mt-7 grid gap-3 md:grid-cols-4">
        {FLOW.map((node, i) => (
          <Appear key={node.who} i={i} className="relative rounded-xl border border-line bg-paper-2/60 p-4">
            <span className="grid size-9 place-items-center rounded-lg bg-ember-soft text-ember-2">
              <node.icon className="size-4.5" />
            </span>
            <p className="mt-3 text-[11px] font-semibold tracking-[0.12em] text-ember-2 uppercase">{node.who}</p>
            <h3 className="mt-0.5 text-[15px] font-semibold text-ink">{node.title}</h3>
            <p className="mt-1 text-[13px] leading-snug text-pretty text-ink-3">{node.text}</p>
            {i < FLOW.length - 1 && (
              <ArrowRight className="absolute top-1/2 -right-3 z-10 hidden size-5 -translate-y-1/2 rounded-full bg-popover text-ember md:block" />
            )}
          </Appear>
        ))}
      </div>
      <div className="mt-6 grid gap-4 border-t border-line pt-5 md:grid-cols-3">
        {PILLARS.map((pillar, i) => (
          <Appear key={pillar.value} i={i + 4}>
            <h3 className="text-[15px] font-semibold text-ink">{pillar.value}</h3>
            <p className="mt-1 text-[13.5px] leading-snug text-pretty text-ink-3">{pillar.label}</p>
          </Appear>
        ))}
      </div>
    </>
  )
}

/** What changed around the productora, with outside sources. */
function MarketStage({ step }: { step: DemoStep }) {
  return (
    <>
      <Title step={step} big />
      <div className="mt-7 grid gap-3 md:grid-cols-3">
        {MARKET.map((figure, i) => (
          <FigureCard key={figure.value} figure={figure} i={i} />
        ))}
      </div>
      <Source>Fuentes externas, citadas en cada dato.</Source>
    </>
  )
}

/** Clients' messages by hour, the hours with the office closed in the accent. */
function HourChart() {
  const max = Math.max(...BY_HOUR)
  return (
    <div>
      <div
        className="flex h-44 items-end gap-[3px]"
        role="img"
        aria-label="Mensajes de asegurados por hora, de lunes a viernes"
      >
        {BY_HOUR.map((value, hour) => {
          const open = hour >= OFFICE_HOURS.from && hour < OFFICE_HOURS.to
          return (
            <motion.span
              key={hour}
              initial={{ height: 0 }}
              animate={{ height: `${Math.max((value / max) * 100, 1.5)}%` }}
              transition={{ delay: 0.2 + hour * 0.025, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className={cn('flex-1 rounded-t-[3px]', open ? 'bg-line-strong' : 'bg-ember')}
            />
          )
        })}
      </div>
      <div className="mt-1.5 flex gap-[3px]" aria-hidden>
        {BY_HOUR.map((_, hour) => (
          <span key={hour} className="flex-1 text-center text-[10px] text-faint tabular-nums">
            {hour}
          </span>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-[12px] text-ink-3">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-line-strong" /> Oficina abierta, de 8 a 16
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-ember" /> Oficina cerrada
        </span>
      </div>
    </div>
  )
}

/** Thirty days of a real office: how much comes in and when. */
function VolumeStage({ step }: { step: DemoStep }) {
  return (
    <>
      <p className="mt-3 text-[11.5px] font-semibold tracking-[0.12em] text-faint uppercase">30 días reales</p>
      <h2 className="mt-1 font-display text-[clamp(24px,3.2vw,36px)] leading-tight font-semibold tracking-tight text-balance text-ink">
        {step.title}
      </h2>
      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {VOLUME.map((figure, i) => (
          <FigureCard key={figure.value} figure={figure} i={i} />
        ))}
      </div>
      <h3 className="mt-7 font-display text-[19px] font-semibold tracking-tight text-ink">{step.lead}</h3>
      <div className="mt-4 grid gap-6 md:grid-cols-[minmax(0,1fr)_260px]">
        <HourChart />
        <div className="divide-y divide-line border-y border-line">
          {CLOSED.map(figure => (
            <div key={figure.value} className="py-3">
              <div className="font-display text-[28px] leading-none font-semibold text-ember tabular-nums">
                {figure.value}
              </div>
              <p className="mt-1.5 text-[13px] leading-snug text-ink-3">{figure.label}</p>
            </div>
          ))}
        </div>
      </div>
      <Source>
        {OFFICE_SOURCE}. Cada uno de esos mensajes espera a que alguien de la oficina tenga un minuto libre.
      </Source>
    </>
  )
}

/** The bot's first answer against a person's. */
function ResponseStage({ step }: { step: DemoStep }) {
  return (
    <>
      <Title step={step} big />
      <div className="mt-7 grid gap-4 md:grid-cols-2">
        <Appear i={0} className="flex flex-col rounded-2xl bg-ember p-6 text-on-ember">
          <p className="text-[12px] font-semibold tracking-[0.14em] uppercase opacity-85">Responde el bot</p>
          <p className="mt-2 font-display text-[clamp(64px,9vw,104px)] leading-none font-semibold">
            {RESPONSE.bot.value}
          </p>
          <p className="mt-2 text-[16px] font-semibold">{RESPONSE.bot.label}</p>
          <p className="mt-auto pt-6 text-[13.5px] leading-snug opacity-90">{RESPONSE.bot.detail}</p>
        </Appear>
        <Appear i={1} className="rounded-2xl border border-line-2 bg-paper-2/40 p-6">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-faint uppercase">Responde una persona</p>
          <div className="mt-3 divide-y divide-line border-t border-line">
            {RESPONSE.person.map(row => (
              <div key={row.value} className="grid grid-cols-[minmax(0,11rem)_1fr] items-baseline gap-3 py-3">
                <span className="font-display text-[clamp(22px,2.6vw,30px)] leading-none font-semibold text-red-600 dark:text-red-400">
                  {row.value}
                </span>
                <span className="text-[14.5px] text-ink-2">{row.label}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[13.5px] leading-snug text-ink-3">{RESPONSE.personDetail}</p>
        </Appear>
      </div>
      <Source>{OFFICE_SOURCE}.</Source>
    </>
  )
}

/** What the office did by hand on WhatsApp in those thirty days. */
function ManualStage({ step }: { step: DemoStep }) {
  const max = Math.max(...MANUAL_DOCUMENTS.map(d => d.value))
  return (
    <>
      <Title step={step} big />
      <div className="mt-7 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <p className="text-[13.5px] text-ink-3">Documentos de Triunfo enviados a mano, uno por uno</p>
          <div className="mt-3 space-y-2.5">
            {MANUAL_DOCUMENTS.map((doc, i) => (
              <div key={doc.label} className="grid grid-cols-[11rem_minmax(0,1fr)] items-center gap-3">
                <span className="text-[14px] text-ink-2">{doc.label}</span>
                <span className="flex items-center gap-2">
                  <motion.span
                    initial={{ width: 0 }}
                    animate={{ width: `${(doc.value / max) * 80}%` }}
                    transition={{ delay: 0.2 + i * 0.08, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    className="h-5 rounded-[4px] bg-ember"
                  />
                  <span className="font-display text-[15px] font-semibold text-ink tabular-nums">{doc.value}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="grid gap-3">
          {MANUAL.map((figure, i) => (
            <FigureCard key={figure.value} figure={figure} i={i} tone="ink" />
          ))}
        </div>
      </div>
      <p className="mt-6 text-[17px] leading-snug font-medium text-pretty text-ink">
        Cada envío es alguien que deja lo que estaba haciendo para buscar un PDF.
      </p>
      <Source>Mensajes y archivos enviados por la oficina. {OFFICE_SOURCE}.</Source>
    </>
  )
}

/** What the WhatsApp assistant solves on its own. */
function SkillsStage({ step }: { step: DemoStep }) {
  return (
    <>
      <Title step={step} />
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {DEMO_SKILLS.map((skill, i) => (
          <Appear key={skill.title} i={i} className="rounded-xl border border-line bg-paper-2/60 p-4">
            <span className="grid size-9 place-items-center rounded-lg bg-ember-soft text-ember-2">
              <skill.icon className="size-4.5" />
            </span>
            <h3 className="mt-3 text-[15px] font-semibold text-ink">{skill.title}</h3>
            <p className="mt-1 text-[13.5px] leading-relaxed text-pretty text-ink-3">{skill.text}</p>
          </Appear>
        ))}
      </div>
    </>
  )
}

/** Real chats, each played on a phone. */
function CasesStage({ step }: { step: DemoStep }) {
  const [caseId, setCaseId] = useState(DEMO_CASES[0].id)
  const chat = DEMO_CASES.find(c => c.id === caseId) ?? DEMO_CASES[0]
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0">
        <Title step={step} />
        <div className="mt-5 grid gap-2" role="tablist" aria-label="Casos">
          {DEMO_CASES.map(c => {
            const selected = c.id === chat.id
            return (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setCaseId(c.id)}
                className={cn(
                  'rounded-xl border px-4 py-3 text-left transition-colors',
                  selected ? 'border-ember bg-ember-soft' : 'border-line hover:border-line-strong hover:bg-paper-2/60',
                )}
              >
                <span className={cn('block text-[14.5px] font-semibold', selected ? 'text-ember-2' : 'text-ink')}>
                  {c.title}
                </span>
                <span className="mt-0.5 block text-[12.5px] text-faint">{c.when}</span>
              </button>
            )
          })}
        </div>
        <motion.div
          key={chat.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-[14px] leading-relaxed text-pretty text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <span className="font-semibold">Resultado: </span>
          {chat.outcome}
        </motion.div>
      </div>
      <div className="h-[min(620px,calc(100svh-180px))] min-h-[420px]">
        <DemoChat chat={chat} />
      </div>
    </div>
  )
}

/** The audience writes to the bot from their own phones: the account's number, with a QR that opens the chat. */
function LiveStage({ step }: { step: DemoStep }) {
  const { data } = usePhoneNumbers(useTenantQueriesEnabled())
  const numbers = (data ?? []).filter(number => number.isActive).slice(0, 3)
  const first = numbers[0]
  const digits = first?.number.replace(/\D/g, '')

  return (
    <>
      <Title step={step} big />
      <div className="mt-7 grid gap-6 md:grid-cols-[minmax(0,1fr)_260px]">
        <div>
          <p className="text-[12px] font-semibold tracking-[0.14em] text-faint uppercase">Escribile a</p>
          {numbers.length > 0 ? (
            <div className="mt-2 space-y-2">
              {numbers.map(number => (
                <p key={number.id} className="flex flex-wrap items-baseline gap-x-3">
                  <span className="font-display text-[clamp(26px,3.4vw,40px)] leading-none font-semibold text-ember tabular-nums">
                    {number.number}
                  </span>
                  {number.branchName && <span className="text-[14px] text-ink-3">{number.branchName}</span>}
                </p>
              ))}
            </div>
          ) : (
            <p className="mt-2 font-display text-[24px] font-semibold text-ink">
              El número de WhatsApp de la productora
            </p>
          )}
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {LIVE_CHALLENGES.map((challenge, i) => (
              <Appear key={challenge.value} i={i} className="rounded-xl border border-line bg-paper-2/60 p-4">
                <span className="font-display text-[13px] font-semibold text-ember-2 tabular-nums">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <h3 className="mt-1 text-[15px] font-semibold text-ink">{challenge.value}</h3>
                <p className="mt-1 text-[13px] leading-snug text-pretty text-ink-3">{challenge.label}</p>
              </Appear>
            ))}
          </div>
        </div>
        {digits && (
          <Appear
            i={1}
            className="flex flex-col items-center justify-center rounded-2xl border border-line-2 p-5 text-center"
          >
            <QRCodeSVG
              value={`https://wa.me/${digits}?text=${encodeURIComponent('Hola')}`}
              size={196}
              marginSize={2}
              level="M"
              title="Código QR para escribirle al bot"
              className="rounded-xl ring-1 ring-line-2"
            />
            <p className="mt-3 text-[12.5px] leading-snug text-ink-3">
              Apuntá la cámara al código: se abre WhatsApp con este número.
            </p>
          </Appear>
        )}
      </div>
    </>
  )
}

/** Why the AI can be trusted. */
function TrustStage({ step }: { step: DemoStep }) {
  return (
    <>
      <p className="mt-3 text-[11.5px] font-semibold tracking-[0.12em] text-faint uppercase">{step.lead}</p>
      <h2 className="mt-1 font-display text-[clamp(28px,4vw,42px)] leading-[1.08] font-semibold tracking-tight text-balance text-ink">
        {step.title}
      </h2>
      <div className="mt-6 grid gap-3 md:grid-cols-3">
        {TRUST.map((pillar, i) => (
          <Appear key={pillar.kicker} i={i} className="rounded-xl border border-line bg-paper-2/60 p-4">
            <span className="grid size-9 place-items-center rounded-lg bg-ember-soft text-ember-2">
              <pillar.icon className="size-4.5" />
            </span>
            <p className="mt-3 text-[11px] font-semibold tracking-[0.12em] text-ember-2 uppercase">{pillar.kicker}</p>
            <h3 className="mt-0.5 text-[15px] font-semibold text-ink">{pillar.title}</h3>
            <p className="mt-1 text-[13.5px] leading-snug text-pretty text-ink-3">{pillar.text}</p>
          </Appear>
        ))}
      </div>
      <div className="mt-6 grid gap-4 border-t border-line pt-5 md:grid-cols-3">
        {TRUST_FIGURES.map((figure, i) => (
          <Appear key={figure.value} i={i + 3}>
            <div className="font-display text-[32px] leading-none font-semibold text-ember tabular-nums">
              {figure.value}
            </div>
            <p className="mt-1.5 text-[13.5px] leading-snug text-pretty text-ink-3">{figure.label}</p>
          </Appear>
        ))}
      </div>
    </>
  )
}

/** The same situations, today and with Polisend, and what each month of waiting costs. */
function DayStage({ step }: { step: DemoStep }) {
  return (
    <>
      <p className="mt-3 text-[11.5px] font-semibold tracking-[0.12em] text-faint uppercase">
        Un día cualquiera en la productora
      </p>
      <h2 className="mt-1 font-display text-[clamp(26px,3.6vw,40px)] leading-[1.08] font-semibold tracking-tight text-ink">
        {step.title}
      </h2>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr className="border-b border-line-strong text-[11.5px] font-semibold tracking-[0.12em] uppercase">
              <th className="py-2 pr-4 text-faint">Situación</th>
              <th className="py-2 pr-4 text-faint">Hoy</th>
              <th className="py-2 text-ember-2">Con Polisend</th>
            </tr>
          </thead>
          <tbody>
            {DAY.map((row, i) => (
              <motion.tr
                key={row.what}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.15 + i * 0.08 }}
                className="border-b border-line align-top"
              >
                <td className="py-3 pr-4">
                  <span className="block text-[12.5px] text-faint">{row.when}</span>
                  <span className="block text-[15px] font-semibold text-ink">{row.what}</span>
                </td>
                <td className="py-3 pr-4 text-[14px] leading-snug text-ink-3">{row.today}</td>
                <td className="py-3 text-[14px] leading-snug font-semibold text-ink">{row.withPolisend}</td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-6 text-[11.5px] font-semibold tracking-[0.12em] text-faint uppercase">
        Cada mes de espera tiene su número
      </p>
      <div className="mt-2 grid gap-3 md:grid-cols-3">
        {WAITING.map((figure, i) => (
          <FigureCard key={figure.value} figure={figure} i={i + 5} />
        ))}
      </div>
    </>
  )
}

/** The closing question, how a productora starts and the QR to the sales line. */
function CloseStage({ step }: { step: DemoStep }) {
  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_280px]">
      <div>
        <h2 className="mt-3 font-display text-[clamp(30px,4.2vw,46px)] leading-[1.05] font-semibold tracking-tight text-balance text-ink">
          {step.title}
          <span className="block font-normal text-ember italic">{step.lead}</span>
        </h2>
        <p className="mt-6 text-[11.5px] font-semibold tracking-[0.12em] text-faint uppercase">
          Cómo se pone en marcha · tres pasos, y nada que instalar
        </p>
        <ol className="mt-3 grid gap-3 sm:grid-cols-3">
          {LAUNCH.map((launch, i) => (
            <Appear key={launch.value} i={i} className="rounded-xl border border-line bg-paper-2/60 p-4">
              <span className="font-display text-[13px] font-semibold text-ember-2 tabular-nums">
                {String(i + 1).padStart(2, '0')}
              </span>
              <h3 className="mt-1 text-[15px] font-semibold text-ink">{launch.value}</h3>
              <p className="mt-1 text-[13px] leading-snug text-pretty text-ink-3">{launch.label}</p>
            </Appear>
          ))}
        </ol>
        <p className="mt-5 text-[15px] leading-snug font-medium text-pretty text-ink">
          Tus clientes ni se enteran del cambio: solo notan que ahora les contestan.
        </p>
      </div>
      <Appear
        i={2}
        className="flex flex-col items-center justify-center rounded-2xl border border-line-2 p-5 text-center"
      >
        <QRCodeSVG
          value={whatsappUrl(CONTACT_MESSAGE)}
          size={208}
          marginSize={2}
          level="M"
          title="Código QR para escribirle a Polisend por WhatsApp"
          className="rounded-xl ring-1 ring-line-2"
        />
        <p className="mt-3 font-display text-[20px] font-semibold text-ink tabular-nums">{SITE.phoneDisplay}</p>
        <p className="mt-1 text-[12.5px] leading-snug text-ink-3">
          Escaneá el código: se abre WhatsApp con el mensaje listo y coordinamos la puesta en marcha.
        </p>
      </Appear>
    </div>
  )
}

/** The body of a stage step. */
export function StageContent({ step }: { step: DemoStep }) {
  switch (step.stage) {
    case 'intro':
      return <IntroStage step={step} />
    case 'market':
      return <MarketStage step={step} />
    case 'volume':
      return <VolumeStage step={step} />
    case 'response':
      return <ResponseStage step={step} />
    case 'manual':
      return <ManualStage step={step} />
    case 'skills':
      return <SkillsStage step={step} />
    case 'cases':
      return <CasesStage step={step} />
    case 'live':
      return <LiveStage step={step} />
    case 'trust':
      return <TrustStage step={step} />
    case 'day':
      return <DayStage step={step} />
    case 'close':
      return <CloseStage step={step} />
    default:
      return null
  }
}
