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
  const SIZE = 340
  const W = 22 // ring thickness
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
    <div ref={ref} className="flex flex-col items-center gap-7">
      <div className="relative w-full max-w-[340px]">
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
              <span className="text-[14px] text-[#5b5f6e]">{SLICES[focus.key].label}</span>
              <span className={cn('text-[32px] font-semibold leading-10 tabular-nums', SLICES[focus.key].tone)}>{short(focus.value)}</span>
              <span className="text-[13px] tabular-nums text-[#8f94a1]">{share(focus.value)} of the sale</span>
            </>
          ) : (
            <>
              <span className="text-[14px] text-[#5b5f6e]">{idle.label}</span>
              <span className={cn('text-[32px] font-semibold leading-10 tabular-nums', idle.tone)}>{idle.value}</span>
              <span className="max-w-[200px] text-[13px] leading-5 tabular-nums">{idle.note}</span>
            </>
          )}
        </div>
      </div>

      {/* three equal legend cards under the ring, each with its amount and share */}
      <ul className="grid w-full grid-cols-1 gap-2 @min-[560px]:grid-cols-3">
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
                'flex h-full w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors @min-[560px]:flex-col @min-[560px]:items-start @min-[560px]:gap-1',
                active === p.key ? 'border-[#d5dae3] bg-[#f3f5f9]' : 'border-[#eef0f4] hover:bg-[#f7f8fb]',
                active && active !== p.key && 'opacity-50',
              )}
            >
              <span className="flex flex-1 items-center gap-1.5 text-[13px] leading-4 text-[#5b5f6e] @min-[560px]:flex-none @min-[560px]:text-[12px]">
                <span className="size-2 shrink-0 rounded-full" style={{ background: SLICES[p.key].color }} />
                {SLICES[p.key].label}
              </span>
              <span className="text-[15px] font-semibold tabular-nums text-[#1b2a52]">{short(p.value)}</span>
              <span className="text-[12px] tabular-nums text-[#8f94a1]">{share(p.value)}</span>
            </button>
          </li>
        ))}
      </ul>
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
      className={cn('flex flex-col gap-2 rounded-xl px-3 py-3 transition-colors', dot && active === dot && 'bg-[#f3f5f9]')}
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
  const [center, setCenter] = useState<'value' | 'pocket'>('value') // prototype only: two takes on the ring's middle
  const [mortgage, setMortgage] = useState(675_000)
  const [draft, setDraft] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<Part | null>(null)

  const selling = ARV * SELLING
  const costs = COST + selling
  const pocket = Math.max(0, ARV - mortgage - costs)
  const asIsPocket = Math.max(0, AS_IS - mortgage - AS_IS * SELLING)

  const gain = <span className="font-medium text-[var(--green)]">+{fmt(pocket - asIsPocket)} vs. selling as-is</span>
  // A: the figure stays on the left and the ring is centred on the sale price the slices split.
  // B: the ring carries the figure itself, so the left heading goes.
  const idle: Idle =
    center === 'value'
      ? { label: 'Potential home value', value: short(ARV), note: <span className="text-[#8f94a1]">before mortgage and costs</span>, tone: 'text-[#1b2a52]' }
      : { label: 'Estimated cash in your pocket', value: fmt(pocket), note: gain, tone: 'text-[#1b2a52]' }
  const summary = (
    <div className={cn('flex flex-col gap-8', center === 'pocket' && 'justify-center')}>
      {center === 'value' && (
        <div className="flex flex-col gap-1">
          <span className="text-[14px] text-[#5b5f6e]">Estimated cash in your pocket</span>
          <span className="text-[32px] font-medium leading-10 tabular-nums">{fmt(pocket)}</span>
          <span className="text-[14px] tabular-nums">{gain}</span>
        </div>
      )}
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
      {/* prototype only: compare the two versions */}
      <div className="flex items-center gap-1 self-start rounded-full bg-[#f3f5f9] p-1 text-[13px]" role="radiogroup" aria-label="Ring centre">
        {(
          [
            ['value', 'A · Home value'],
            ['pocket', 'B · Cash in pocket'],
          ] as const
        ).map(([v, label]) => (
          <button
            key={v}
            role="radio"
            aria-checked={center === v}
            onClick={() => setCenter(v)}
            className={cn('rounded-full px-3 py-1 font-medium transition-colors', center === v ? 'bg-white text-[#1b2a52] shadow-sm' : 'text-[#5b5f6e] hover:text-[#1b2a52]')}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-1 gap-8 rounded-2xl border border-[#e3e7ef] p-6 @min-[820px]:grid-cols-2 @min-[820px]:gap-12 @min-[820px]:p-8">
        {summary}
        <div className="flex flex-col">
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
          <div className="mt-5 flex flex-col gap-4 px-3">
            <p className="text-[13px] leading-5 text-[#8f94a1]">
              Estimated proceeds if sold after renovation, before income taxes and any financing or holding costs.
            </p>
            <button
              onClick={() => setOpen(true)}
              className="group flex h-10 items-center justify-center gap-1.5 self-start rounded-lg border border-[#d5dae3] bg-white px-4 text-[14px] font-medium text-[#1b2a52] transition-colors hover:bg-[#f3f5f9]"
            >
              Explore financial breakdown <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
      </div>
      {open && <BreakdownDialog onClose={() => setOpen(false)} />}
    </Active.Provider>
  )
}
