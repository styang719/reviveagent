import { ArrowRight, Equal, Plus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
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
const ROI = Math.round(((ADDED - COST) / COST) * 100)
const MAX = Math.max(...ITEMS.map((i) => i.value))
const sqft = parseInt(HOME_FACTS.sqft.replace(/,/g, ''), 10)

const fmt = (n: number) => '$' + Math.round(n).toLocaleString('en-US')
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

/** A value with the condition it belongs to. */
function Cell({ label, value, cond, tone }: { label: string; value: string; cond?: number; tone?: 'navy' | 'teal' }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-[13px] text-[#5b5f6e]">{label}</span>
      <span className={cn('text-[24px] font-medium leading-8 tabular-nums tracking-[-0.01em]', tone === 'teal' && 'text-[var(--green)]')}>{value}</span>
      {cond ? (
        <span className="flex items-center gap-2 text-[12px] text-[#5b5f6e]">
          <span className={cn('font-medium', tone === 'teal' ? 'text-[var(--green)]' : 'text-[#1b2a52]')}>{SCALE[cond - 1]}</span>
          <Dots level={cond} tone={tone ?? 'navy'} />
        </span>
      ) : (
        <span className="text-[12px] text-[#5b5f6e]">Kitchen, baths, interiors</span>
      )}
    </div>
  )
}

const Op = ({ children }: { children: React.ReactNode }) => (
  <span className="grid size-7 shrink-0 place-items-center self-center rounded-full bg-[#f1f3f7] text-[#5b5f6e] max-[640px]:hidden">{children}</span>
)

/** As-is (Fair) + renovation = after renovation (Great), with the return and a button for the breakdown. */
export function ValueStrip() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <div className="grid max-w-[1080px] grid-cols-1 overflow-hidden rounded-2xl border border-[#e1e7f5] @min-[860px]:grid-cols-[minmax(0,1fr)_260px]">
        <div className="flex flex-col gap-5 p-6">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[15px] font-semibold">From Fair to Great</span>
          </div>
          <div className="grid grid-cols-1 gap-5 min-[641px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] min-[641px]:gap-4">
            <Cell label="As-is value" value={fmt(AS_IS)} cond={2} tone="navy" />
            <Op>
              <Plus className="size-3.5" />
            </Op>
            <Cell label="Renovation cost" value={fmt(COST)} />
            <Op>
              <Equal className="size-3.5" />
            </Op>
            <Cell label="After Renovation Value" value={fmt(ARV)} cond={4} tone="teal" />
          </div>
        </div>
        <div className="relative flex flex-col justify-between gap-4 overflow-hidden bg-[linear-gradient(135deg,#14204a_0%,#1f3468_55%,#2c4a8c_100%)] p-6 text-white">
          <span className="pointer-events-none absolute -right-10 -top-14 size-40 rounded-full bg-[#5fd3c3]/15 blur-2xl" />
          <div className="relative flex flex-col gap-1">
            <span className="text-[13px] text-[#aebbdc]">Return on renovation</span>
            <span className="flex items-start">
              <span className="text-[40px] font-medium leading-[44px] tabular-nums tracking-[-0.02em]">{ROI}</span>
              <span className="ml-0.5 mt-1 text-[18px] font-medium">%</span>
            </span>
            <span className="text-[13px] text-[#7fe3d6]">+{short(ADDED - COST)} after costs</span>
          </div>
          <button
            onClick={() => setOpen(true)}
            className="group relative flex h-10 items-center justify-center gap-1.5 self-start rounded-lg bg-white px-4 text-[14px] font-medium text-[#1b2a52] transition-colors hover:bg-[#eef2fb]"
          >
            See breakdown <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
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
            <Row label="Renovation cost" value={fmt(COST)} />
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
