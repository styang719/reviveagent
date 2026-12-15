import { ArrowRight, CalendarClock, ChevronRight, HardHat, PencilRuler, X } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { HOME, HOME_FACTS } from '@/data/reportHome'
import { cn } from '@/lib/utils'

// The money side of the condition analysis: what the home is worth in its condition today, what it takes
// to bring it to the condition that sells best nearby, and what it is worth then. Sample estimates.

const AS_IS = 3_975_700 // same as the left panel
const [front, kitchen, living, bath] = HOME.photos
const SCALE = ['Poor', 'Fair', 'Good', 'Great', 'Excellent'] as const
const ITEMS = [
  { name: 'Kitchen', photo: kitchen.src, from: 2, to: 4, cost: 185_000, value: 755_600, work: 'New cabinets, stone counters and appliances' },
  { name: 'Bathrooms', photo: bath.src, from: 2, to: 4, cost: 140_000, value: 560_000, work: 'New tile, fixtures and vanities in 3 baths' },
  { name: 'Interiors', photo: living.src, from: 3, to: 4, cost: 65_000, value: 390_000, work: 'Paint, lighting and refinished floors' },
  { name: 'Exteriors', photo: front.src, from: 3, to: 3, cost: 0, value: 0, work: 'Already market ready. No work needed.' },
]
const COST = ITEMS.reduce((s, i) => s + i.cost, 0)
const ADDED = ITEMS.reduce((s, i) => s + i.value, 0)
const ARV = AS_IS + ADDED
const TIMELINE = '3–4 months'
const ROI = Math.round(((ADDED - COST) / COST) * 100)
const MAX = Math.max(...ITEMS.map((i) => i.value))
const sqft = parseInt(HOME_FACTS.sqft.replace(/,/g, ''), 10)

const fmt = (n: number) => '$' + Math.round(n).toLocaleString('en-US')

/** A key figure: a label on the left, its value on the right, and an optional note under them. */
function Line({ label, value, teal, sub }: { label: string; value: string; teal?: boolean; sub?: ReactNode }) {
  return (
    <div className={cn('flex min-h-12 flex-1 flex-col justify-center border-b border-[#eef0f4]', sub && 'gap-1 py-3')}>
      <div className="flex items-center justify-between gap-4">
        <span className="text-[15px] text-[#5b5f6e]">{label}</span>
        <span className={cn('shrink-0 text-[17px] font-medium tabular-nums', teal && 'text-[var(--green)]')}>{value}</span>
      </div>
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
  const H = 232 // px height of the taller column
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

  const col = (word: string, level: number, tone: 'navy' | 'teal', added: number, delay: number) => (
    <div className="flex w-[76px] flex-col items-center">
      {/* figures live in the table beside the chart */}
      <div className="flex w-14 flex-col items-center justify-end gap-2.5" style={{ height: H }}>
        {added > 0 && (
          <span className="relative grid w-full place-items-center overflow-hidden rounded-[14px] bg-[var(--green)] motion-reduce:!transition-none" style={grow(added - 10, delay + 700)}>
            <span className="text-[12px] font-semibold text-white" style={fade(delay + 1300)}>
              +{short(ADDED)}
            </span>
          </span>
        )}
        <span className="block w-full rounded-[14px] bg-[#dfe4ec] motion-reduce:!transition-none" style={grow(base, delay)} />
      </div>
      <span className="mt-3 flex flex-col items-center gap-1.5">
        <span className={cn('text-[14px] font-medium', tone === 'teal' ? 'text-[var(--green)]' : 'text-[#1b2a52]')}>{word}</span>
        <Dots level={level} tone={tone} />
      </span>
    </div>
  )
  return (
    <div ref={ref} className="flex items-end gap-6" role="img" aria-label={`Fair today ${fmt(AS_IS)}; Great after renovation ${fmt(ARV)}`}>
      {col('Fair', 2, 'navy', 0, 0)}
      {col('Great', 4, 'teal', H - base, 150)}
    </div>
  )
}

// How the work gets done. Kept brand-neutral: the report can be white-labeled by an agent.
const HELP = [
  { icon: PencilRuler, title: 'Design', text: 'Updates planned around what buyers pay for nearby.' },
  { icon: HardHat, title: 'Build', text: 'Licensed contractors handle permits and construction.' },
  { icon: CalendarClock, title: 'Pay when you sell', text: 'No upfront cost. It is paid back from the sale.' },
]

/** A note link under the as-is value: opens the online estimates comparison. */
function CompareLink({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--blue)] hover:underline">
      Compare with {SOURCES.length} online sources <ChevronRight className="size-3.5" />
    </button>
  )
}

function Cta({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1b2a52] px-5 text-[15px] font-medium text-white transition-colors hover:bg-[#24386b]',
        className,
      )}
    >
      Explore opportunity <ArrowRight className="size-4" />
    </button>
  )
}

/** How the work gets done, laid out in a row, with the call to action at the end. */
function HelpRow({ onExplore }: { onExplore: () => void }) {
  return (
    <div className="flex flex-col gap-6 rounded-2xl bg-[#f3f5f9] p-6 @min-[900px]:flex-row @min-[900px]:items-center @min-[900px]:gap-8">
      <ul className="grid flex-1 grid-cols-1 gap-5 @min-[640px]:grid-cols-3">
        {HELP.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-[#1b2a52]">
              <Icon className="size-4" strokeWidth={1.75} />
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-[14px] font-semibold">{title}</span>
              <span className="text-[13px] leading-5 text-[#5b5f6e]">{text}</span>
            </span>
          </li>
        ))}
      </ul>
      <Cta onClick={onExplore} className="self-start @min-[900px]:self-center max-[480px]:self-stretch" />
    </div>
  )
}

/** A figure with a small label above and an optional note below. */
function Stat({ label, value, note, teal }: { label: string; value: string; note?: ReactNode; teal?: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[13px] text-[#5b5f6e]">{label}</span>
      <span className={cn('text-[22px] font-medium leading-8 tabular-nums', teal && 'text-[var(--green)]')}>{value}</span>
      {note && <span className="text-[13px] leading-5 text-[#8f94a1]">{note}</span>}
    </div>
  )
}

/** Option A: the home today and after renovation as two cards, the plan in one row below. */
function OptionA({ onSources, onExplore }: { onSources: () => void; onExplore: () => void }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 items-stretch gap-3 @min-[700px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] @min-[700px]:gap-4">
        <div className="flex flex-col gap-5 rounded-2xl border border-[#e3e7ef] p-6">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium uppercase tracking-[0.08em] text-[#8f94a1]">Today</span>
            <span className="flex items-center gap-2 text-[14px] font-medium text-[#1b2a52]">
              Fair <Dots level={2} tone="navy" />
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[14px] text-[#5b5f6e]">As-is value</span>
            <span className="text-[32px] font-medium leading-10 tabular-nums">{fmt(AS_IS)}</span>
          </div>
          <div className="mt-auto">
            <CompareLink onClick={onSources} />
          </div>
        </div>
        <span className="grid size-10 place-items-center self-center justify-self-center rounded-full border border-[#e3e7ef] bg-white text-[#1b2a52] max-[699px]:rotate-90">
          <ArrowRight className="size-4" />
        </span>
        <div className="flex flex-col gap-5 rounded-2xl bg-[#f3f5f9] p-6">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium uppercase tracking-[0.08em] text-[#8f94a1]">After renovation</span>
            <span className="flex items-center gap-2 text-[14px] font-medium text-[var(--green)]">
              Great <Dots level={4} tone="teal" />
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[14px] text-[#5b5f6e]">After Renovation Value</span>
            <span className="text-[32px] font-medium leading-10 tabular-nums">{fmt(ARV)}</span>
          </div>
          <span className="mt-auto text-[14px] font-medium text-[var(--green)]">+{fmt(ADDED)} added value</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 border-y border-[#eef0f4] py-6 @min-[700px]:grid-cols-3 @min-[700px]:gap-0 @min-[700px]:divide-x @min-[700px]:divide-[#eef0f4]">
        <div className="@min-[700px]:pr-8">
          <Stat label="Investment" value={fmt(COST)} note="Pay-at-completion option available" />
        </div>
        <div className="@min-[700px]:px-8">
          <Stat label="Timeline" value={TIMELINE} note="Our in-house team and vetted contractor network take it from plan to finish" />
        </div>
        <div className="@min-[700px]:pl-8">
          <Stat label="Return on investment" value={`${ROI}%`} note={`${fmt(ADDED)} added for ${fmt(COST)} invested`} />
        </div>
      </div>

      <HelpRow onExplore={onExplore} />
    </div>
  )
}

/** Option B: the plan as a journey, from the home today to the sale, then the result and the next step. */
function OptionB({ onSources, onExplore }: { onSources: () => void; onExplore: () => void }) {
  const steps = [
    { k: 'Today', label: 'As-is value', value: fmt(AS_IS), cond: { word: 'Fair', level: 2, tone: 'navy' as const }, note: <CompareLink onClick={onSources} /> },
    { k: 'Invest', label: 'Investment', value: fmt(COST), note: 'Pay-at-completion option available' },
    { k: 'Renovate', label: 'Timeline', value: TIMELINE, note: 'Our in-house team and vetted contractor network take it from plan to finish' },
    { k: 'Sell', label: 'After Renovation Value', value: fmt(ARV), cond: { word: 'Great', level: 4, tone: 'teal' as const }, note: <span className="font-medium text-[var(--green)]">+{fmt(ADDED)} added value</span> },
  ]
  return (
    <div className="flex flex-col gap-8">
      <ol className="grid grid-cols-1 gap-7 @min-[760px]:grid-cols-4 @min-[760px]:gap-6">
        {steps.map((s, i) => (
          <li key={s.k} className="relative flex gap-4 @min-[760px]:flex-col @min-[760px]:gap-4">
            {/* the rail joining the steps: down on a phone, across on wider screens */}
            {i < steps.length - 1 && (
              <span className="absolute left-[11px] top-7 h-[calc(100%+4px)] w-px bg-[#e3e7ef] @min-[760px]:left-7 @min-[760px]:top-[11px] @min-[760px]:h-px @min-[760px]:w-[calc(100%-4px)]" />
            )}
            <span
              className={cn(
                'relative z-10 grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold',
                i === steps.length - 1 ? 'bg-[var(--green)] text-white' : 'border border-[#cfd5e0] bg-white text-[#1b2a52]',
              )}
            >
              {i + 1}
            </span>
            <div className="flex flex-col gap-1">
              <span className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-[0.08em] text-[#8f94a1]">
                {s.k}
                {s.cond && (
                  <span className={cn('flex items-center gap-1.5 normal-case tracking-normal', s.cond.tone === 'teal' ? 'text-[var(--green)]' : 'text-[#1b2a52]')}>
                    <span className="text-[#cfd5e0]">·</span> {s.cond.word} <Dots level={s.cond.level} tone={s.cond.tone} />
                  </span>
                )}
              </span>
              <span className="text-[14px] text-[#5b5f6e]">{s.label}</span>
              <span className="text-[22px] font-medium leading-8 tabular-nums">{s.value}</span>
              <span className="text-[13px] leading-5 text-[#8f94a1]">{s.note}</span>
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-5 rounded-2xl bg-[#f3f5f9] p-6 @min-[760px]:flex-row @min-[760px]:items-center @min-[760px]:justify-between">
        <div className="flex flex-col gap-1">
          <span className="text-[14px] text-[#5b5f6e]">Return on investment</span>
          <span className="text-[28px] font-medium leading-9 tabular-nums text-[#1b2a52]">{ROI}%</span>
          <span className="text-[13px] text-[#5b5f6e]">Design, build and pay when you sell, all handled by one team.</span>
        </div>
        <Cta onClick={onExplore} className="self-start @min-[760px]:self-center max-[480px]:self-stretch" />
      </div>
    </div>
  )
}

/** Option C: one card holding the chart and the figures side by side, the plan in a row below. */
function OptionC({ onSources, onExplore }: { onSources: () => void; onExplore: () => void }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-8 rounded-2xl border border-[#e3e7ef] p-6 @min-[700px]:grid-cols-[auto_minmax(0,1fr)] @min-[700px]:gap-12 @min-[700px]:p-8">
        <div className="self-end">
          <ValueColumns />
        </div>
        <div className="flex flex-col">
          <Line label="As-is value" value={fmt(AS_IS)} sub={<CompareLink onClick={onSources} />} />
          <Line label="Investment" value={fmt(COST)} sub="Pay-at-completion option available" />
          <Line label="Added value" teal value={`+${fmt(ADDED)}`} />
          <Line label="After Renovation Value" value={fmt(ARV)} />
          <Line label="Timeline" value={TIMELINE} sub="Our in-house team and vetted contractor network take it from plan to finish" />
          <div className="flex min-h-12 flex-1 items-center justify-between gap-4">
            <span className="text-[15px] font-semibold text-[#1b2a52]">Return on investment</span>
            <span className="shrink-0 text-[17px] font-semibold tabular-nums text-[#1b2a52]">{ROI}%</span>
          </div>
        </div>
      </div>
      <HelpRow onExplore={onExplore} />
    </div>
  )
}

const OPTIONS = [
  { id: 'A', name: 'Before & after' },
  { id: 'B', name: 'Journey' },
  { id: 'C', name: 'Chart card' },
] as const

/**
 * One report section under one title: what the home is worth today, what it takes to reach the condition
 * that sells best, and what it is worth then. Three layouts to compare, picked with the switch at the top.
 */
export function ValueStrip() {
  const [open, setOpen] = useState(false)
  const [sources, setSources] = useState(false)
  const [opt, setOpt] = useState<'A' | 'B' | 'C'>('A')
  const props = { onSources: () => setSources(true), onExplore: () => setOpen(true) }
  return (
    <>
      <section className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h3 className="text-[18px] font-medium leading-7">How to get to the best-selling condition</h3>
            <p className="text-[14px] leading-5 text-[#5b5f6e]">Estimated from renovation costs and recent sales nearby.</p>
          </div>
          {/* prototype only: switch between the layout options */}
          <div className="flex rounded-full bg-[#f3f5f9] p-1 text-[13px] font-medium" role="tablist" aria-label="Layout option">
            {OPTIONS.map((o) => (
              <button
                key={o.id}
                role="tab"
                aria-selected={opt === o.id}
                onClick={() => setOpt(o.id)}
                className={cn('rounded-full px-3 py-1.5 transition-colors', opt === o.id ? 'bg-white text-[#1b2a52] shadow-[0_1px_2px_rgba(27,31,79,0.12)]' : 'text-[#5b5f6e] hover:text-[#1b2a52]')}
              >
                {o.id} · {o.name}
              </button>
            ))}
          </div>
        </div>
        {opt === 'A' && <OptionA {...props} />}
        {opt === 'B' && <OptionB {...props} />}
        {opt === 'C' && <OptionC {...props} />}
      </section>
      {open && <BreakdownDialog onClose={() => setOpen(false)} />}
      {sources && <SourcesDialog onClose={() => setSources(false)} />}
    </>
  )
}

function BreakdownDialog({ onClose }: { onClose: () => void }) {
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
