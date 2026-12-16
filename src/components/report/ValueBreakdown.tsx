import { ArrowRight, Banknote, ChevronRight, HardHat, PencilRuler, X } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import { HOME_FACTS } from '@/data/reportHome'
import { ADDED, ARV, AS_IS, COST, ITEMS, SCALE } from '@/data/renovation'
import { ScheduleCallDialog } from '@/components/report/ScheduleCall'
import { cn } from '@/lib/utils'

// The money side of the condition analysis: what the home is worth in its condition today, what it takes
// to bring it to the condition that sells best nearby, and what it is worth then. Sample estimates.

const TIMELINE = '3–4 months'
const ROI = Math.round(((ADDED - COST) / COST) * 100)
const PER_DOLLAR = (ADDED / COST).toFixed(2) // value added for each dollar spent
const MAX = Math.max(...ITEMS.map((i) => i.value))
const sqft = parseInt(HOME_FACTS.sqft.replace(/,/g, ''), 10)

const fmt = (n: number) => '$' + Math.round(n).toLocaleString('en-US')

/** A key figure: a label on the left, its value on the right, and an optional note under them. */
function Line({ label, value, teal, sub, valueNote }: { label: string; value: string; teal?: boolean; sub?: ReactNode; valueNote?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-[#eef0f4] py-4">
      <div className="flex items-center justify-between gap-4">
        <span className="text-[14px] text-[#5b5f6e]">{label}</span>
        <span className={cn('shrink-0 text-[16px] font-medium tabular-nums', teal && 'text-[var(--green)]')}>{value}</span>
      </div>
      {valueNote && <div className="text-right text-[13px] leading-5">{valueNote}</div>}
      {sub && <div className="text-[13px] leading-5 text-[#8f94a1]">{sub}</div>}
    </div>
  )
}

const short = (n: number) => (n >= 1e6 ? `$${+(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3)}K`)

function Dots({ level, tone }: { level: number; tone: 'navy' | 'teal' }) {
  return (
    <span className="flex gap-[3px]" aria-hidden>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={cn('size-1.5 rounded-full', i <= level ? (tone === 'navy' ? 'bg-[#1b2a52]' : 'bg-[var(--green)]') : 'bg-[#e3e7ef]')} />
      ))}
    </span>
  )
}

/**
 * Two soft columns on one scale: the home as it is (Fair) and after renovation (Great), with the value
 * added stacked on top. The columns grow in the first time the chart scrolls into view.
 */
function ValueColumns() {
  // the plot fills whatever height the figures beside it take, so the chart and the list line up
  const plot = useRef<HTMLDivElement>(null)
  const [H, setH] = useState(300) // px height of the taller column
  useEffect(() => {
    const el = plot.current
    if (!el) return
    const ro = new ResizeObserver(() => setH(Math.max(220, el.clientHeight)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const base = (AS_IS / ARV) * H
  const ref = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setShown(true), io.disconnect()), { threshold: 0.6 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const grow = (h: number, delay: number) => ({
    height: shown ? h : 0,
    transition: `height 900ms cubic-bezier(0.22, 0.8, 0.3, 1) ${delay}ms`,
  })
  const fade = (delay: number) => ({ opacity: shown ? 1 : 0, transition: `opacity 500ms ease ${delay}ms` })

  const bar = (added: number, delay: number) => (
    <div className="flex h-full w-16 flex-col justify-end gap-2.5">
      {added > 0 && (
        <span className="relative grid w-full place-items-center overflow-hidden rounded-[16px] bg-[var(--green)] motion-reduce:!transition-none" style={grow(added - 10, delay + 700)}>
          <span className="text-[14px] font-semibold text-white" style={fade(delay + 1300)}>
            +{short(ADDED)}
          </span>
        </span>
      )}
      <span className="block w-full rounded-[16px] bg-[#dfe4ec] motion-reduce:!transition-none" style={grow(base, delay)} />
    </div>
  )
  const label = (word: string, level: number, tone: 'navy' | 'teal') => (
    <span className="flex w-16 flex-col items-center gap-1.5">
      <span className={cn('text-[14px] font-medium', tone === 'teal' ? 'text-[var(--green)]' : 'text-[#1b2a52]')}>{word}</span>
      <Dots level={level} tone={tone} />
    </span>
  )
  // a light guide line across the plot at a value, with the value in small type on the left
  const guide = (at: number, text: string, delay: number) => (
    <span className="absolute inset-x-0 flex items-end" style={{ bottom: at, ...fade(delay) }}>
      <span className="w-14 pb-1 text-[12px] tabular-nums text-[#8f94a1]">{text}</span>
      <span className="mb-px flex-1 border-t border-dashed border-[#d5dae3]" />
    </span>
  )
  return (
    <div ref={ref} className="flex h-full min-h-[320px] w-full flex-col pt-6" role="img" aria-label={`Fair today ${fmt(AS_IS)}; Great after renovation ${fmt(ARV)}`}>
      <div ref={plot} className="relative flex-1">
        {guide(base, short(AS_IS), 900)}
        {guide(H, short(ARV), 1400)}
        <div className="absolute inset-y-0 left-14 right-0 flex items-end justify-center gap-8">
          {bar(0, 0)}
          {bar(H - base, 150)}
        </div>
      </div>
      <div className="ml-14 flex justify-center gap-8 border-t border-[#e3e7ef] pt-3">
        {label('Fair', 2, 'navy')}
        {label('Great', 4, 'teal')}
      </div>
    </div>
  )
}

// How the work gets done. Kept brand-neutral: the report can be white-labeled by an agent.
export type HelpItem = { icon: typeof PencilRuler; title: string; text: string }
const HELP: HelpItem[] = [
  { icon: PencilRuler, title: 'Design', text: 'Updates chosen for what buyers pay most for nearby.' },
  { icon: HardHat, title: 'Renovate', text: 'Licensed contractors handle permits and the work.' },
  { icon: Banknote, title: 'Flexible funding', text: 'Cash out upfront, or defer costs until the work is done or the home sells.' },
]

/** A note link under the as-is value: opens the online estimates comparison. */
function CompareLink({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--blue)] hover:underline">
      Compare with {SOURCES.length} online sources <ChevronRight className="size-3.5" />
    </button>
  )
}

function Cta({ onClick, className, label = 'Explore opportunity' }: { onClick: () => void; className?: string; label?: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1b2a52] px-5 text-[15px] font-medium text-white transition-colors hover:bg-[#24386b]',
        className,
      )}
    >
      {label} <ArrowRight className="size-4" />
    </button>
  )
}

/** How the work gets done, stacked in a grey panel, with the call to action at the bottom. */
export function HelpPanel({
  title = 'One team takes your home to its best condition',
  items = HELP,
  cta,
}: {
  title?: string
  items?: HelpItem[]
  cta?: string
}) {
  const [call, setCall] = useState(false)
  return (
    <div className="flex h-full flex-col rounded-2xl bg-[#f3f5f9] p-6 @min-[700px]:p-7">
      <span className="text-[20px] font-medium leading-7 text-[#1b2a52]">{title}</span>
      {/* the steps spread to fill the panel, so it never ends in an empty gap */}
      <ul className="my-6 flex flex-1 flex-col justify-evenly gap-5">
        {items.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-[#1b2a52]">
              <Icon className="size-[18px]" strokeWidth={1.75} />
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-[16px] font-semibold">{title}</span>
              <span className="text-[14px] leading-[22px] text-[#5b5f6e]">{text}</span>
            </span>
          </li>
        ))}
      </ul>
      <Cta onClick={() => setCall(true)} label={cta} className="mt-auto self-stretch" />
      {call && <ScheduleCallDialog onClose={() => setCall(false)} />}
    </div>
  )
}

/** Opens the room-by-room plan at a room, the kitchen (the largest cost) by default. */
function useOpenPlan() {
  const [, setParams] = useSearchParams()
  return (room = 'kitchen') =>
    setParams((p) => {
      p.set('room', room)
      return p
    })
}

const ROOM_KEY: Record<string, string> = { Kitchen: 'kitchen', Bathrooms: 'bath', Interiors: 'interior', Exteriors: 'exterior' }
const WORK = ITEMS.filter((i) => i.cost > 0)
const SHADE = ['#1b2a52', '#4a6196', '#9fb0d4']

// TEMP: three placements of the cost breakdown action, to compare (localStorage ctaOpt = d | e | f)
const readOpt = () => {
  try {
    return localStorage.getItem('ctaOpt') ?? 'd'
  } catch {
    return 'd'
  }
}

/** Option d: a row across the foot of the card, one tile per room with its cost. */
function RoomRow({ open }: { open: (room?: string) => void }) {
  return (
    <div className="flex flex-col gap-4 border-t border-[#eef0f4] pt-6 @min-[640px]:col-span-2">
      <div className="flex items-center justify-between gap-4">
        <span className="text-[16px] font-medium text-[#1b2a52]">Where the {fmt(COST)} goes</span>
        <button onClick={() => open()} className="inline-flex items-center gap-1 text-[14px] font-medium text-[var(--blue)] hover:underline">
          See cost breakdown <ArrowRight className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 @min-[560px]:grid-cols-3">
        {WORK.map((i) => (
          <button
            key={i.name}
            onClick={() => open(ROOM_KEY[i.name])}
            className="group flex items-center gap-3 rounded-xl border border-[#e3e7ef] p-2.5 pr-3.5 text-left transition-colors hover:border-[#c9d0de] hover:bg-[#f6f8fc]"
          >
            <img src={i.photo} alt="" className="size-12 shrink-0 rounded-lg object-cover" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-[15px] font-medium leading-5 text-[#1b2a52]">{i.name}</span>
              <span className="text-[14px] tabular-nums text-[#5b5f6e]">{fmt(i.cost)}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-[#8f94a1] transition-transform group-hover:translate-x-0.5" />
          </button>
        ))}
      </div>
    </div>
  )
}

/** Option f: where the money goes, as one stacked bar, in place of the per-dollar note. */
function CostSplit({ open }: { open: (room?: string) => void }) {
  return (
    <button onClick={() => open()} className="group mt-3 flex flex-col gap-3 rounded-xl bg-[#f3f5f9] p-4 text-left transition-colors hover:bg-[#eceff5]">
      <span className="flex items-center justify-between gap-3">
        <span className="text-[14px] font-medium text-[#1b2a52]">Cost by room</span>
        <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-[14px] font-medium text-[var(--blue)] group-hover:underline">
          See breakdown <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </span>
      <span className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
        {WORK.map((i, k) => (
          <span key={i.name} style={{ flex: i.cost, background: SHADE[k] }} />
        ))}
      </span>
      <span className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[#5b5f6e]">
        {WORK.map((i, k) => (
          <span key={i.name} className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: SHADE[k] }} />
            {i.name} <span className="tabular-nums text-[#1b2a52]">{short(i.cost)}</span>
          </span>
        ))}
      </span>
    </button>
  )
}

/**
 * One report section under one title: a card with the value today and after renovation as bars beside the
 * key figures, and how the work gets done in a grey panel on the right with the call to action.
 */
export function ValueStrip() {
  const [sources, setSources] = useState(false)
  const [opt] = useState(readOpt)
  const openPlan = useOpenPlan()
  return (
    <>
      <section className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h3 className="text-[18px] font-medium leading-7">How to get to the best-selling condition</h3>
            <p className="text-[14px] leading-5 text-[#5b5f6e]">Estimated from renovation costs and recent sales nearby.</p>
          </div>
          {opt === 'e' && (
            <button
              onClick={() => openPlan()}
              className="flex h-11 shrink-0 items-center gap-2 rounded-xl border border-[#d5dae5] bg-white px-5 text-[15px] font-medium text-[#1b2a52] transition-colors hover:bg-[#f6f8fc]"
            >
              See cost breakdown by room <ArrowRight className="size-4" />
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-4 @min-[880px]:grid-cols-3">
          <div className="grid grid-cols-1 gap-8 rounded-2xl border border-[#e3e7ef] p-6 @min-[640px]:grid-cols-2 @min-[640px]:gap-8 @min-[880px]:col-span-2">
            <div className="flex">
              <ValueColumns />
            </div>
            <div className="flex flex-col">
              <Line label="As-is value" value={fmt(AS_IS)} sub={<CompareLink onClick={() => setSources(true)} />} />
              <Line label="Investment" value={fmt(COST)} sub="Pay-at-completion option available" />
              <Line label="After Renovation Value" value={fmt(ARV)} valueNote={<span className="font-medium tabular-nums text-[var(--green)]">+{fmt(ADDED)}</span>} />
              <Line label="Timeline" value={TIMELINE} sub="Cash-out upfront option available" />
              <div className="flex items-center justify-between gap-4 pt-4">
                <span className="text-[14px] font-semibold text-[#1b2a52]">Return on investment</span>
                <span className="shrink-0 text-[16px] font-semibold tabular-nums text-[#1b2a52]">{ROI}%</span>
              </div>
              {opt === 'f' ? (
                <CostSplit open={openPlan} />
              ) : (
                <p className="mt-3 rounded-xl bg-[#f3f5f9] px-4 py-3 text-[14px] leading-5 text-[#5b5f6e]">
                  Every $1 you invest could add about <span className="font-semibold tabular-nums text-[#1b2a52]">${PER_DOLLAR}</span> to your home’s value.
                </p>
              )}
            </div>
            {opt === 'd' && <RoomRow open={openPlan} />}
          </div>
          <HelpPanel />
        </div>
      </section>
      {sources && <SourcesDialog onClose={() => setSources(false)} />}
    </>
  )
}

export function BreakdownDialog({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])

  return createPortal(
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-[#1b1f4f]/40 backdrop-blur-[2px] sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Renovation breakdown"
        onClick={(e) => e.stopPropagation()}
        className="rp-menu flex max-h-[92dvh] w-full max-w-[760px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-[0_24px_60px_-12px_rgba(27,31,79,0.35)] sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-4 px-6 pb-2 pt-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-[20px] font-medium leading-7">Renovation breakdown</h2>
            <p className="text-[14px] leading-5 text-[#5b5f6e]">What it takes to bring each area to the condition that sells best nearby.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full text-[#5b5f6e] transition-colors hover:bg-[var(--line-soft)]">
            <X className="size-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 pb-2">
          <div className="hidden grid-cols-[minmax(0,1fr)_110px_130px] gap-4 border-b border-[#eef0f4] py-3 text-[12px] text-[#8f94a1] sm:grid">
            <span>Area</span>
            <span className="text-right">Cost</span>
            <span className="text-right">Value added</span>
          </div>
          {ITEMS.map((i) => (
            <div key={i.name} className="grid grid-cols-[56px_minmax(0,1fr)] gap-x-4 gap-y-2 border-b border-[#eef0f4] py-4 sm:grid-cols-[56px_minmax(0,1fr)_110px_130px] sm:items-center">
              <img src={i.photo} alt="" className="size-14 rounded-xl object-cover" />
              <div className="flex min-w-0 flex-col gap-1">
                <span className="text-[15px] font-medium">{i.name}</span>
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
                  <span className="font-medium text-[#1b2a52]">{SCALE[i.from - 1]}</span>
                  {i.to > i.from && (
                    <>
                      <ArrowRight className="size-3.5 text-[#8f94a1]" />
                      <span className="font-medium text-[var(--green)]">{SCALE[i.to - 1]}</span>
                    </>
                  )}
                </span>
                <span className="text-[13px] leading-5 text-[#5b5f6e]">{i.work}</span>
              </div>
              <div className="col-start-2 flex items-baseline justify-between gap-2 sm:col-start-auto sm:block sm:text-right">
                <span className="text-[12px] text-[#8f94a1] sm:hidden">Cost</span>
                <span className="text-[15px] tabular-nums">{i.cost ? fmt(i.cost) : '—'}</span>
              </div>
              <div className="col-start-2 flex flex-col gap-1.5 sm:col-start-auto sm:items-end">
                <span className="flex items-baseline justify-between gap-2 sm:block">
                  <span className="text-[12px] text-[#8f94a1] sm:hidden">Value added</span>
                  <span className={cn('text-[15px] font-medium tabular-nums', i.value ? 'text-[var(--green)]' : 'text-[#8f94a1]')}>{i.value ? `+${fmt(i.value)}` : '—'}</span>
                </span>
                <span className="h-1.5 w-full max-w-[130px] overflow-hidden rounded-full bg-[#eef0f4] max-sm:max-w-none">
                  <span className="block h-full rounded-full bg-[var(--green)]" style={{ width: `${(i.value / MAX) * 100}%` }} />
                </span>
              </div>
            </div>
          ))}

          <div className="flex flex-col gap-2.5 py-5 text-[14px]">
            <Row label="As-is value today" value={fmt(AS_IS)} />
            <Row label="Investment" value={fmt(COST)} />
            <Row label="Timeline" value={TIMELINE} />
            <Row label="Value added" value={`+${fmt(ADDED)}`} teal />
            <Row label="After Renovation Value" value={fmt(ARV)} strong />
            <Row label="Price per ft²" value={`${fmt(AS_IS / sqft)} → ${fmt(ARV / sqft)}`} />
          </div>
          <div className="mb-4 flex items-center justify-between gap-4 rounded-2xl bg-[linear-gradient(135deg,#14204a_0%,#1f3468_55%,#2c4a8c_100%)] px-5 py-4 text-white">
            <div className="flex flex-col">
              <span className="text-[13px] text-[#aebbdc]">Return on renovation</span>
              <span className="text-[13px] text-[#7fe3d6]">
                +{fmt(ADDED - COST)} after costs, on {fmt(COST)} spent
              </span>
            </div>
            <span className="text-[32px] font-medium leading-10 tabular-nums">{ROI}%</span>
          </div>
          <p className="pb-4 text-[12px] leading-5 text-[#8f94a1]">
            Estimates from recent renovation costs and home sales nearby. Not an appraisal; actual costs and values will vary.
          </p>
        </div>

        <div className="flex justify-end border-t border-[#eef0f4] px-6 py-4">
          <button onClick={onClose} className="h-10 rounded-lg border border-[#d8dadf] px-4 text-[14px] font-medium transition-colors hover:bg-[var(--line-soft)]">
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function Row({ label, value, teal, strong }: { label: string; value: string; teal?: boolean; strong?: boolean }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-4', strong && 'border-t border-[#eef0f4] pt-2.5')}>
      <span className={strong ? 'font-medium' : 'text-[#5b5f6e]'}>{label}</span>
      <span className={cn('tabular-nums', teal && 'font-medium text-[var(--green)]', strong && 'text-[16px] font-semibold')}>{value}</span>
    </div>
  )
}

// What the big online valuation sites say the home is worth today. Sample figures. Names only, no logos.
const SOURCES = [
  { name: 'Zillow', value: 3_820_000 },
  { name: 'Redfin', value: 3_910_000 },
  { name: 'Realtor.com', value: 3_870_000 },
  { name: 'HouseCanary', value: 4_020_000 },
  { name: 'ATTOM', value: 3_790_000 },
  { name: 'RentCast', value: 3_740_000 },
]
const AVG = Math.round(SOURCES.reduce((s, x) => s + x.value, 0) / SOURCES.length / 100) * 100

/** Online estimates against the home's potential (its value in the condition that sells best nearby). */
function SourcesDialog({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  const LO = 3_500_000
  const HI = 5_750_000
  const TICKS = [3_500_000, 4_000_000, 4_500_000, 5_000_000, 5_500_000]
  const y = (v: number) => ((v - LO) / (HI - LO)) * 100 // % from the bottom of the plot

  return createPortal(
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-[#1b1f4f]/40 backdrop-blur-[2px] sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Online estimates compared"
        onClick={(e) => e.stopPropagation()}
        className="rp-menu flex max-h-[92dvh] w-full max-w-[820px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-[0_24px_60px_-12px_rgba(27,31,79,0.35)] sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-4 px-6 pb-2 pt-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-[20px] font-medium leading-7">How online estimates compare</h2>
            <p className="text-[14px] leading-5 text-[#5b5f6e]">Online sites value the home as it is today. None of them account for what it could sell for once updated.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full text-[#5b5f6e] transition-colors hover:bg-[var(--line-soft)]">
            <X className="size-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 pb-6">
          <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-2 pt-4 text-[13px] text-[#5b5f6e]">
            <span className="flex items-center gap-2"><span className="h-3 w-5 rounded-[4px] bg-[#1b2a52]" />Online estimate</span>
            <span className="flex items-center gap-2"><span className="h-3 w-5 rounded-[4px] bg-[#e3e7ef]" />Missed value</span>
          </div>

          <div className="-mx-6 overflow-x-auto px-6">
            <div className="min-w-[560px] pt-10">
              <div className="grid grid-cols-[56px_minmax(0,1fr)]">
                {/* y axis */}
                <div className="relative h-[280px]">
                  {TICKS.map((t) => (
                    <span key={t} className="absolute right-3 translate-y-1/2 text-[12px] tabular-nums text-[#8f94a1]" style={{ bottom: `${y(t)}%` }}>
                      {short(t)}
                    </span>
                  ))}
                </div>
                {/* plot */}
                <div className="relative h-[280px]">
                  {TICKS.map((t) => (
                    <span key={t} className="absolute inset-x-0 border-t border-dotted border-[#e3e7ef]" style={{ bottom: `${y(t)}%` }} />
                  ))}
                  <span className="absolute inset-x-0 border-t-2 border-dashed border-[#1b2a52]" style={{ bottom: `${y(ARV)}%` }} />
                  <span className="absolute left-2 -translate-y-1 text-[13px] font-semibold text-[#1b2a52]" style={{ bottom: `${y(ARV)}%` }}>
                    Your home’s potential · {short(ARV)}
                  </span>
                  <div className="absolute inset-0 grid grid-cols-6">
                    {SOURCES.map((s) => (
                      <div key={s.name} className="relative flex justify-center">
                        <span className="absolute bottom-0 w-8 rounded-t-[6px] bg-[#e3e7ef]" style={{ height: `${y(ARV)}%` }} />
                        <span className="absolute bottom-0 w-8 bg-[#1b2a52]" style={{ height: `${y(s.value)}%` }} />
                        <span
                          className="absolute translate-y-1/2 rounded-md border border-[#1b2a52]/80 bg-white px-2 py-1 text-[13px] font-semibold tabular-nums text-[#1b2a52]"
                          style={{ bottom: `${y(s.value)}%` }}
                        >
                          {short(s.value)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="ml-14 mt-3 grid grid-cols-6 border-t border-[#e3e7ef] pt-3">
                {SOURCES.map((s) => (
                  <span key={s.name} className="text-center text-[13px] font-medium text-[#1b2a52]">
                    {s.name}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1 rounded-xl bg-[#f3f5f9] p-4">
              <span className="text-[13px] text-[#5b5f6e]">Average online estimate</span>
              <span className="text-[17px] font-medium tabular-nums">{fmt(AVG)}</span>
            </div>
            <div className="flex flex-col gap-1 rounded-xl bg-[#f3f5f9] p-4">
              <span className="text-[13px] text-[#5b5f6e]">Our as-is value</span>
              <span className="text-[17px] font-medium tabular-nums">{fmt(AS_IS)}</span>
            </div>
            <div className="flex flex-col gap-1 rounded-xl bg-[#f3f5f9] p-4">
              <span className="text-[13px] text-[#5b5f6e]">Your home’s potential</span>
              <span className="text-[17px] font-medium tabular-nums">{fmt(ARV)}</span>
            </div>
          </div>
          <p className="mt-4 text-[12px] leading-5 text-[#8f94a1]">Online estimates are sample figures for this prototype. Potential is the estimated value after updates, based on recent sales nearby.</p>
        </div>
      </div>
    </div>,
    document.body,
  )
}
