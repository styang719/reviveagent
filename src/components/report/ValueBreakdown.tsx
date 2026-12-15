import { ArrowRight, CalendarClock, HardHat, PencilRuler, TrendingUp, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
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

/** A key figure: a label on the left, its value on the right. */
function Line({ label, value, teal }: { label: string; value: string; teal?: boolean }) {
  return (
    <div className="flex min-h-12 flex-1 items-center justify-between gap-4 border-b border-[#eef0f4]">
      <span className="text-[15px] text-[#5b5f6e]">{label}</span>
      <span className={cn('shrink-0 text-[17px] font-medium tabular-nums', teal && 'text-[var(--green)]')}>{value}</span>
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

  const col = (word: string, level: number, tone: 'navy' | 'teal', value: string, added: number, delay: number) => (
    <div className="flex w-[76px] flex-col items-center">
      {/* the figure sits right on top of its own bar */}
      <div className="flex w-14 flex-col items-center justify-end gap-1" style={{ height: H + 36 }}>
        <span className={cn('mb-2 whitespace-nowrap text-[20px] font-semibold leading-6 tabular-nums', tone === 'teal' ? 'text-[var(--green)]' : 'text-[#1b2a52]')} style={fade(delay + 500)}>
          {value}
        </span>
        {added > 0 && (
          <span className="relative grid w-full place-items-center overflow-hidden rounded-[14px] bg-[var(--green)] motion-reduce:!transition-none" style={grow(added - 4, delay + 700)}>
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
      {col('Fair', 2, 'navy', short(AS_IS), 0, 0)}
      {col('Great', 4, 'teal', short(ARV), H - base, 150)}
    </div>
  )
}

// How the work gets done. Kept brand-neutral: the report can be white-labeled by an agent.
const HELP = [
  { icon: PencilRuler, title: 'Design', text: 'Updates planned around what buyers pay for nearby.' },
  { icon: HardHat, title: 'Build', text: 'Licensed contractors handle permits and construction.' },
  { icon: CalendarClock, title: 'Pay when you sell', text: 'No upfront cost. It is paid back from the sale.' },
]

/**
 * One report section under one title: the value today and after renovation as bars on a shared scale,
 * the key figures beside them, then how the work gets done in a grey band with the call to action.
 */
export function ValueStrip() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <section className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h3 className="text-[18px] font-medium leading-7">How to get to the best-selling condition</h3>
          <p className="text-[14px] leading-5 text-[#5b5f6e]">Estimated from renovation costs and recent sales nearby.</p>
        </div>

        <div className="grid grid-cols-1 gap-8 @min-[640px]:grid-cols-[auto_minmax(0,1fr)] @min-[640px]:gap-12 @min-[940px]:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)]">
          <div className="self-end">
            <ValueColumns />
          </div>

          <div className="flex flex-col">
            <Line label="As-is value" value={fmt(AS_IS)} />
            <Line label="Investment" value={fmt(COST)} />
            <Line label="Added value" teal value={`+${fmt(ADDED)}`} />
            <Line label="After Renovation Value" value={fmt(ARV)} />
            <Line label="Timeline" value={TIMELINE} />
            {/* the result: set apart by a tinted band, not by a bigger number */}
            <div className="mt-4 flex h-12 items-center justify-between gap-4 rounded-xl bg-[#dff1ed] px-4">
              <span className="flex items-center gap-2.5 text-[15px] font-semibold text-[#0b4f47]">
                <TrendingUp className="size-[18px] text-[var(--green)]" strokeWidth={2} />
                Return on investment
              </span>
              <span className="text-[17px] font-semibold tabular-nums text-[var(--green)]">{ROI}%</span>
            </div>
          </div>

          <div className="flex flex-col rounded-2xl bg-[#f3f5f9] p-6 @min-[640px]:col-span-2 @min-[940px]:col-span-1">
            <span className="text-[15px] font-semibold">One team takes it from plan to finish</span>
            <ul className="mb-6 mt-4 flex flex-col gap-3.5">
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
            <button
              onClick={() => setOpen(true)}
              className="mt-auto flex h-11 items-center justify-center gap-2 self-start rounded-xl bg-[#1b2a52] px-5 text-[15px] font-medium text-white transition-colors hover:bg-[#24386b] max-[480px]:self-stretch"
            >
              Explore opportunity <ArrowRight className="size-4" />
            </button>
          </div>
        </div>
      </section>
      {open && <BreakdownDialog onClose={() => setOpen(false)} />}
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
