import { ArrowRight, Pencil } from 'lucide-react'
import { type ReactNode, createContext, useContext, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { BreakdownDialog } from '@/components/report/ValueBreakdown'
import { ADDED, ARV, AS_IS, COST } from '@/data/renovation'

// What selling after the renovation could leave in the owner's pocket: the value after renovation, less the
// mortgage, the renovation and the cost of selling. Sample estimates; the mortgage can be edited.

const SELLING = 0.06 // agent fees, transfer tax and closing, as a share of the sale price
const fmt = (n: number) => '$' + Math.round(n).toLocaleString('en-US')

const short = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3)}K`)

type Part = 'pocket' | 'costs' | 'mortgage'

const SLICES: Record<Part, { label: string; color: string; tone: string }> = {
  pocket: { label: 'In your pocket', color: 'var(--green)', tone: 'text-[var(--green)]' },
  costs: { label: 'Estimated costs', color: '#1b2a52', tone: 'text-[#1b2a52]' },
  mortgage: { label: 'Mortgage', color: '#c9d0dc', tone: 'text-[#5b5f6e]' },
}

/**
 * The sale price as a donut: what is left in your pocket, the costs and the mortgage. Hover, focus or tap a
 * slice (or its legend card, or its line in the breakdown) to see its amount in the middle. Draws in on first view.
 */
/** What the middle of the ring shows when no slice is picked. */
type Idle = { label: string; value: string; note: ReactNode; tone: string }

function Donut({ parts, active, setActive, idle }: { parts: { key: Part; value: number }[]; active: Part | null; setActive: (p: Part | null) => void; idle: Idle }) {
  const ref = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setShown(true), io.disconnect()), { threshold: 0.4 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const total = parts.reduce((s, p) => s + p.value, 0)
  const SIZE = 400
  const W = 24 // ring thickness
  const R = (SIZE - W - 14) / 2 // leaves room for the active slice to swell
  const C = 2 * Math.PI * R
  const GAP = 10 // px of empty ring between slices
  const arcs = parts.map((p, i) => {
    const offset = (parts.slice(0, i).reduce((s, q) => s + q.value, 0) / total) * C
    return { ...p, offset, len: Math.max(0, (p.value / total) * C - GAP) }
  })
  const focus = active ? parts.find((p) => p.key === active)! : null
  const share = (v: number) => `${Math.round((v / total) * 100)}%`
  const toggle = (k: Part) => setActive(active === k ? null : k)

  return (
    <div ref={ref} className="@container/donut flex w-full flex-col">
      <div className="flex flex-1 flex-col items-center gap-7 @min-[440px]/donut:flex-row @min-[440px]/donut:items-stretch @min-[440px]/donut:gap-6">
      {/* legend cards: in a row above the ring when narrow; when there is room, a column to its left as tall as the breakdown, led by the potential value */}
      <ul className="grid w-full grid-cols-1 gap-2 @min-[360px]/donut:grid-cols-3 @min-[440px]/donut:w-[188px] @min-[440px]/donut:shrink-0 @min-[440px]/donut:grid-cols-1 @min-[440px]/donut:grid-rows-4 @min-[440px]/donut:gap-3">
        <li className="hidden @min-[440px]/donut:block">
          <div className="flex h-full flex-col justify-center gap-1 rounded-xl bg-[#1b2a52] px-4 text-white">
            <span className="text-[14px] leading-5 text-white/70">{idle.label}</span>
            <span className="flex items-baseline gap-2">
              <span className="text-[26px] font-semibold leading-9 tabular-nums">{idle.value}</span>
              <span className="text-[14px] font-medium tabular-nums text-[#8fe3d6]">+{short(ADDED)}</span>
            </span>
          </div>
        </li>
        {parts.map((p) => (
          <li key={p.key} className="@min-[440px]/donut:min-h-0">
            <button
              onMouseEnter={() => setActive(p.key)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(p.key)}
              onBlur={() => setActive(null)}
              onClick={() => toggle(p.key)}
              aria-pressed={active === p.key}
              className={cn(
                'flex h-full w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors @min-[360px]/donut:flex-col @min-[360px]/donut:items-start @min-[360px]/donut:gap-1 @min-[440px]/donut:justify-center @min-[440px]/donut:gap-1 @min-[440px]/donut:px-4 @min-[440px]/donut:py-0',
                active === p.key ? 'border-[#d5dae3] bg-[#f3f5f9]' : 'border-[#eef0f4] hover:bg-[#f7f8fb]',
                active && active !== p.key && 'opacity-50',
              )}
            >
              <span className="flex flex-1 items-center gap-1.5 text-[13px] leading-4 text-[#5b5f6e] @min-[360px]/donut:flex-none @min-[360px]/donut:text-[12px] @min-[440px]/donut:text-[14px] @min-[440px]/donut:leading-5">
                <span className="size-2 shrink-0 rounded-full" style={{ background: SLICES[p.key].color }} />
                {SLICES[p.key].label}
              </span>
              <span className="flex items-baseline gap-2">
                <span className="text-[15px] font-semibold tabular-nums text-[#1b2a52] @min-[440px]/donut:text-[26px] @min-[440px]/donut:leading-9">{short(p.value)}</span>
                <span className="text-[12px] tabular-nums text-[#8f94a1] @min-[440px]/donut:text-[14px]">{share(p.value)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="flex w-full min-w-0 items-center justify-center @min-[440px]/donut:flex-1">
      <div className="relative w-full max-w-[440px]">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="block w-full -rotate-90" onMouseLeave={() => setActive(null)}>
          {arcs.map((a, i) => (
            <circle
              key={a.key}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              fill="none"
              stroke={SLICES[a.key].color}
              strokeWidth={active === a.key ? W + 8 : W}
              strokeDasharray={`${shown ? a.len : 0} ${C}`}
              strokeDashoffset={-a.offset}
              tabIndex={0}
              role="button"
              aria-label={`${SLICES[a.key].label}: ${fmt(a.value)}, ${share(a.value)}`}
              onMouseEnter={() => setActive(a.key)}
              onFocus={() => setActive(a.key)}
              onBlur={() => setActive(null)}
              onClick={() => toggle(a.key)}
              className="cursor-pointer outline-none transition-[stroke-dasharray,stroke-width,opacity] duration-700 ease-out"
              style={{ opacity: active && active !== a.key ? 0.3 : 1, transitionDelay: shown ? `${i * 150}ms, 0ms, 0ms` : '0ms' }}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          {focus ? (
            <>
              <span className="text-[16px] text-[#5b5f6e]">{SLICES[focus.key].label}</span>
              <span className={cn('text-[40px] font-semibold leading-[48px] tabular-nums', SLICES[focus.key].tone)}>{short(focus.value)}</span>
              <span className="text-[15px] tabular-nums text-[#8f94a1]">{share(focus.value)} of the sale</span>
            </>
          ) : (
            <>
              <span className="text-[16px] text-[#5b5f6e]">{idle.label}</span>
              <span className={cn('text-[40px] font-semibold leading-[48px] tabular-nums', idle.tone)}>{idle.value}</span>
              {idle.note && <span className="max-w-[240px] text-[15px] leading-6 tabular-nums">{idle.note}</span>}
            </>
          )}
        </div>
      </div>
      </div>
      </div>
    </div>
  )
}

/** A line of the breakdown: a main figure, with smaller lines under it that add up to it. */
const Active = createContext<{ active: Part | null; setActive: (p: Part | null) => void }>({ active: null, setActive: () => {} })

function Row({ label, value, dot, strong, teal, children }: { label: ReactNode; value: ReactNode; dot?: Part; strong?: boolean; teal?: boolean; children?: ReactNode }) {
  const { active, setActive } = useContext(Active)
  return (
    // the divider sits on the outer line so it stays straight; the rounded highlight sits inside it
    <div className="border-b border-[#e3e7ef] py-1 last:border-b-0">
    <div
      onMouseEnter={dot && (() => setActive(dot))}
      onMouseLeave={dot && (() => setActive(null))}
      className={cn('flex flex-col gap-2 rounded-xl px-3 py-3 transition-colors', dot && active === dot && 'bg-white shadow-[0_1px_3px_rgba(16,24,40,0.06)]')}
    >
      <div className="flex items-center justify-between gap-4">
        <span className={cn('flex items-center gap-2 text-[14px]', strong ? 'font-semibold text-[#1b2a52]' : 'text-[#5b5f6e]')}>
          {dot && <span className="size-2 rounded-full" style={{ background: SLICES[dot].color }} />}
          {label}
        </span>
        <span className={cn('shrink-0 text-[16px] tabular-nums', strong ? 'font-semibold' : 'font-medium', teal && 'text-[var(--green)]')}>{value}</span>
      </div>
      {children}
    </div>
    </div>
  )
}

function Sub({ label, value, teal }: { label: string; value: string; teal?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 pl-4 text-[13px] leading-5">
      <span className="text-[#8f94a1]">{label}</span>
      <span className={cn('tabular-nums text-[#5b5f6e]', teal && 'text-[var(--green)]')}>{value}</span>
    </div>
  )
}

export function HomeFinances() {
  const [mortgage, setMortgage] = useState(675_000)
  const [draft, setDraft] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<Part | null>(null)

  const selling = ARV * SELLING
  const costs = COST + selling
  const pocket = Math.max(0, ARV - mortgage - costs)

  // the ring is centred on the sale price its slices split
  const idle: Idle = { label: 'Potential home value', value: short(ARV), note: <span className="font-medium text-[var(--green)]">+{fmt(ADDED)} value increase</span>, tone: 'text-[#1b2a52]' }
  const summary = (
    <div className="flex">
      <Donut
        idle={idle}
        parts={[
          { key: 'pocket', value: pocket },
          { key: 'costs', value: costs },
          { key: 'mortgage', value: mortgage },
        ]}
        active={active}
        setActive={setActive}
      />
    </div>
  )

  return (
    <Active.Provider value={{ active, setActive }}>
      <div className="mt-2 grid grid-cols-1 gap-8 @min-[820px]:grid-cols-[minmax(0,1fr)_360px] @min-[1300px]:grid-cols-[minmax(0,1fr)_420px]">
        {summary}
        {/* the breakdown on its own soft panel, read top to bottom like a statement */}
        <div className="flex flex-col rounded-2xl bg-[#f6f8fc] p-3 @min-[480px]:p-4">
          <span className="px-3 pb-1 pt-2 text-[13px] font-medium uppercase tracking-[0.06em] text-[#8f94a1]">Breakdown if you sell</span>
          <Row label="Potential home value" value={fmt(ARV)} strong />
          <Row
            dot="mortgage"
            label={<label htmlFor="mortgage">Mortgage balance</label>}
            value={
              <span className="flex items-center gap-1 rounded-lg border border-[#d5dae3] bg-white px-2.5 py-1 focus-within:border-[var(--blue)] focus-within:ring-2 focus-within:ring-[var(--blue)]/15">
                <span>−</span>
                <input
                  id="mortgage"
                  inputMode="numeric"
                  value={draft ?? fmt(mortgage)}
                  onFocus={() => setDraft(String(mortgage))}
                  onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, ''))}
                  onBlur={() => {
                    if (draft !== null && draft !== '') setMortgage(Math.min(AS_IS, Number(draft)))
                    setDraft(null)
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                  className="w-[5.5rem] bg-transparent outline-none"
                />
                <Pencil className="size-3.5 text-[#8f94a1]" />
              </span>
            }
          />
          <Row label="Potential equity before costs" value={fmt(ARV - mortgage)}>
            <Sub label="Current home equity" value={fmt(Math.max(0, AS_IS - mortgage))} />
            <Sub label="Potential value increase" value={`+${fmt(ADDED)}`} teal />
          </Row>
          <Row dot="costs" label="Estimated costs" value={`−${fmt(costs)}`}>
            <Sub label="Renovation" value={`−${fmt(COST)}`} />
            <Sub label={`Selling expenses (${SELLING * 100}%)`} value={`−${fmt(selling)}`} />
          </Row>
          <Row dot="pocket" label="In your pocket" value={fmt(pocket)} strong teal />
          <div className="mt-auto flex flex-col items-start gap-3 px-3 pb-2 pt-5">
            <button
              onClick={() => setOpen(true)}
              className="group flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#d5dae3] bg-white px-4 text-[14px] font-medium text-[#1b2a52] transition-colors hover:bg-[#f3f5f9]"
            >
              Explore financial breakdown <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </button>
            <p className="text-[13px] leading-5 text-[#8f94a1]">
              Estimated proceeds if sold after renovation, before income taxes and any financing or holding costs.
            </p>
          </div>
        </div>
      </div>
      {open && <BreakdownDialog onClose={() => setOpen(false)} />}
    </Active.Provider>
  )
}
