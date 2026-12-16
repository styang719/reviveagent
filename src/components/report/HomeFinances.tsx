import { ArrowRight, Pencil } from 'lucide-react'
import { type ReactNode, createContext, useContext, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { BreakdownDialog } from '@/components/report/ValueBreakdown'
import { ADDED, ARV, AS_IS, COST } from '@/data/renovation'

// What selling after the renovation could leave in the owner's pocket: the value after renovation, less the
// mortgage, the renovation and the cost of selling. Sample estimates; the mortgage can be edited.

const ROI = Math.round(((ADDED - COST) / COST) * 100) // return on the renovation spend
const SELLING = 0.06 // agent fees, transfer tax and closing, as a share of the sale price
const fmt = (n: number) => '$' + Math.round(n).toLocaleString('en-US')

const short = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3)}K`)

type Part = 'pocket' | 'costs' | 'mortgage'

const SLICES: Record<Part, { label: string; color: string; tone: string }> = {
  pocket: { label: 'In your pocket', color: 'var(--green)', tone: 'text-[var(--green)]' },
  costs: { label: 'Estimated costs', color: '#1b2a52', tone: 'text-[#1b2a52]' },
  mortgage: { label: 'Mortgage payoff', color: '#c9d0dc', tone: 'text-[#5b5f6e]' },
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
  const W = 28 // ring thickness
  const R = (SIZE - W - 14) / 2 // leaves room for the active slice to swell
  const C = 2 * Math.PI * R
  const GAP = 10 // px of empty ring between slices
  const arcs = parts.map((p, i) => {
    const offset = (parts.slice(0, i).reduce((s, q) => s + q.value, 0) / total) * C
    return { ...p, offset, len: Math.max(0, (p.value / total) * C - GAP) }
  })
  const focus = active ? parts.find((p) => p.key === active)! : null
  const pct = (v: number) => Math.round((v / total) * 100)
  const toggle = (k: Part) => setActive(active === k ? null : k)

  return (
    // one dashboard card: the headline figure, the ring with its legend, then three supporting numbers
    <div ref={ref} className="@container/donut flex h-full w-full flex-col rounded-2xl border border-[#e3e7ef] bg-white">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-5 pt-5 @min-[480px]/donut:px-7 @min-[480px]/donut:pt-6">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] font-medium uppercase tracking-[0.06em] text-[#8f94a1]">Potential proceeds after improvements</span>
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-[30px] font-semibold leading-9 tabular-nums text-[#1b2a52]">{fmt(ARV)}</span>
            <span className="text-[14px] text-[#5b5f6e]">{idle.label.toLowerCase()}</span>
          </span>
        </div>
        <span className="mt-1 rounded-full bg-[#dff1ed] px-3 py-1 text-[13px] font-semibold tabular-nums text-[#0b4f47]">+{fmt(ADDED)} value increase</span>
      </div>

      <div className="grid flex-1 grid-cols-1 items-center gap-6 px-5 py-6 @min-[520px]/donut:grid-cols-[minmax(0,280px)_minmax(0,1fr)] @min-[760px]/donut:grid-cols-[minmax(0,320px)_minmax(0,1fr)] @min-[760px]/donut:gap-12 @min-[520px]/donut:gap-8 @min-[480px]/donut:px-7">
        <div className="relative mx-auto w-full max-w-[320px]">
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
                aria-label={`${SLICES[a.key].label}: ${fmt(a.value)}, ${pct(a.value)}%`}
                onMouseEnter={() => setActive(a.key)}
                onFocus={() => setActive(a.key)}
                onBlur={() => setActive(null)}
                onClick={() => toggle(a.key)}
                className="cursor-pointer outline-none transition-[stroke-dasharray,stroke-width,opacity] duration-700 ease-out"
                style={{ opacity: active && active !== a.key ? 0.3 : 1, transitionDelay: shown ? `${i * 150}ms, 0ms, 0ms` : '0ms' }}
              />
            ))}
          </svg>
          {/* the middle answers the question people come for: what is left for them */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[14px] text-[#5b5f6e]">{SLICES[focus?.key ?? 'pocket'].label}</span>
            <span className={cn('text-[30px] font-semibold leading-9 tabular-nums', SLICES[focus?.key ?? 'pocket'].tone)}>{short((focus ?? parts[0]).value)}</span>
            <span className="text-[13px] tabular-nums text-[#8f94a1]">{pct((focus ?? parts[0]).value)}% of the sale</span>
          </div>
        </div>

        {/* the legend as rows, each with its amount and a bar for its share */}
        <ul className="flex flex-col gap-1.5">
          {parts.map((p) => (
            <li key={p.key}>
              <button
                onMouseEnter={() => setActive(p.key)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(p.key)}
                onBlur={() => setActive(null)}
                onClick={() => toggle(p.key)}
                aria-pressed={active === p.key}
                className={cn(
                  'flex w-full flex-col gap-2 rounded-xl px-3 py-3 text-left transition-[background-color,opacity]',
                  active === p.key ? 'bg-[#f3f5f9]' : 'hover:bg-[#f7f8fb]',
                  active && active !== p.key && 'opacity-50',
                )}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="flex items-center gap-2 whitespace-nowrap text-[14px] text-[#5b5f6e]">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: SLICES[p.key].color }} />
                    {SLICES[p.key].label}
                  </span>
                  <span className="text-[20px] font-semibold tabular-nums text-[#1b2a52]">{short(p.value)}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#eef0f4]">
                    <span className="block h-full rounded-full transition-[width] duration-700 ease-out" style={{ width: shown ? `${pct(p.value)}%` : 0, background: SLICES[p.key].color }} />
                  </span>
                  <span className="w-8 text-right text-[13px] tabular-nums text-[#8f94a1]">{pct(p.value)}%</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* three supporting numbers along the foot of the card */}
      <dl className="grid grid-cols-3 border-t border-[#eef0f4]">
        {[
          ['Strategic investment', short(COST)],
          ['Estimated return on investment', `${ROI}%`],
          ['Estimated project timeline', '3–4 months'],
        ].map(([k, v], i) => (
          <div key={k} className={cn('flex flex-col gap-0.5 px-5 py-4 @min-[480px]/donut:px-7', i > 0 && 'border-l border-[#eef0f4]')}>
            <dt className="text-[13px] leading-[18px] text-[#8f94a1]">{k}</dt>
            <dd className="mt-auto pt-1 text-[18px] font-semibold tabular-nums text-[#1b2a52]">{v}</dd>
          </div>
        ))}
      </dl>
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
          {dot && <span className="size-2 shrink-0 rounded-full" style={{ background: SLICES[dot].color }} />}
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
    <div className="flex @min-[880px]:col-span-2">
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
      <div className="mt-2 grid grid-cols-1 gap-4 @min-[880px]:grid-cols-3">
        {summary}
        {/* the breakdown on its own soft panel, read top to bottom like a statement */}
        <div className="flex flex-col rounded-2xl bg-[#f6f8fc] p-3 @min-[480px]:p-4">
          <span className="px-3 pb-1 pt-2 text-[13px] font-medium uppercase tracking-[0.06em] text-[#8f94a1]">Financial breakdown</span>
          <Row label="Potential home value" value={fmt(ARV)} strong />
          <Row
            dot="mortgage"
            label={<label htmlFor="mortgage">Mortgage payoff</label>}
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
            <Sub label="Current equity" value={fmt(Math.max(0, AS_IS - mortgage))} />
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
              View seller net sheet <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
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
