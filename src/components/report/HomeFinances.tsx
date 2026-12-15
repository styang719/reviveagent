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
 * slice (or its legend line, or its line in the breakdown) to see its amount in the middle. Draws in on first view.
 */
// on the navy panel the navy slice would vanish, so the slices switch to lighter tints there
const DARK: Record<Part, string> = { pocket: '#3cc7b1', costs: '#8ea8e8', mortgage: '#dfe4ec' }

function Donut({ parts, active, setActive, dark }: { parts: { key: Part; value: number }[]; active: Part | null; setActive: (p: Part | null) => void; dark?: boolean }) {
  const color = (k: Part) => (dark ? DARK[k] : SLICES[k].color)
  const ref = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setShown(true), io.disconnect()), { threshold: 0.5 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const total = parts.reduce((s, p) => s + p.value, 0)
  const R = 84
  const C = 2 * Math.PI * R
  const GAP = 6 // px of empty ring between slices
  const arcs = parts.map((p, i) => {
    const offset = (parts.slice(0, i).reduce((s, q) => s + q.value, 0) / total) * C
    return { ...p, offset, len: Math.max(0, (p.value / total) * C - GAP) }
  })
  const focus = parts.find((p) => p.key === (active ?? 'pocket'))!
  const share = (v: number) => `${Math.round((v / total) * 100)}%`

  return (
    <div ref={ref} className="flex flex-col items-center gap-6 @min-[480px]:flex-row @min-[480px]:gap-8">
      <div className="relative size-[200px] shrink-0">
        <svg viewBox="0 0 220 220" className="size-full -rotate-90" onMouseLeave={() => setActive(null)}>
          <circle cx="110" cy="110" r={R} fill="none" stroke={dark ? 'rgba(255,255,255,0.08)' : '#f3f5f9'} strokeWidth="26" />
          {arcs.map((a, i) => (
            <circle
              key={a.key}
              cx="110"
              cy="110"
              r={R}
              fill="none"
              stroke={color(a.key)}
              strokeWidth={active === a.key ? 32 : 26}
              strokeDasharray={`${shown ? a.len : 0} ${C}`}
              strokeDashoffset={-a.offset}
              tabIndex={0}
              role="button"
              aria-label={`${SLICES[a.key].label}: ${fmt(a.value)}, ${share(a.value)}`}
              onMouseEnter={() => setActive(a.key)}
              onFocus={() => setActive(a.key)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(active === a.key ? null : a.key)}
              className="cursor-pointer outline-none transition-[stroke-dasharray,stroke-width,opacity] duration-700 ease-out"
              style={{ opacity: active && active !== a.key ? 0.35 : 1, transitionDelay: shown ? `${i * 150}ms, 0ms, 0ms` : '0ms' }}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className={cn('text-[13px]', dark ? 'text-white/70' : 'text-[#5b5f6e]')}>{SLICES[focus.key].label}</span>
          <span className={cn('text-[22px] font-semibold leading-8 tabular-nums', dark ? 'text-white' : SLICES[focus.key].tone)}>{short(focus.value)}</span>
          <span className={cn('text-[13px] tabular-nums', dark ? 'text-white/55' : 'text-[#8f94a1]')}>{share(focus.value)} of the sale</span>
        </div>
      </div>
      <ul className="flex w-full min-w-0 flex-col gap-1">
        {parts.map((p) => (
          <li key={p.key}>
            <button
              onMouseEnter={() => setActive(p.key)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(p.key)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(active === p.key ? null : p.key)}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left transition-colors',
                dark ? (active === p.key ? 'bg-white/10' : 'hover:bg-white/10') : active === p.key ? 'bg-[#f3f5f9]' : 'hover:bg-[#f3f5f9]',
                active && active !== p.key && 'opacity-50',
              )}
            >
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: color(p.key) }} />
              <span className={cn('flex-1 whitespace-nowrap text-[14px]', dark ? 'text-white/80' : 'text-[#5b5f6e]')}>{SLICES[p.key].label}</span>
              <span className={cn('text-[14px] font-medium tabular-nums', dark && 'text-white')}>{share(p.value)}</span>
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

/** look: how the chart side is set apart from the breakdown. 1 a thin divider, 2 a soft floating card, 3 a navy panel. */
export function HomeFinances({ look = 1 }: { look?: 1 | 2 | 3 }) {
  const [mortgage, setMortgage] = useState(675_000)
  const [draft, setDraft] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<Part | null>(null)

  const selling = ARV * SELLING
  const costs = COST + selling
  const pocket = Math.max(0, ARV - mortgage - costs)
  const asIsPocket = Math.max(0, AS_IS - mortgage - AS_IS * SELLING)

  const dark = look === 3
  const summary = (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        <span className={cn('text-[14px]', dark ? 'text-white/70' : 'text-[#5b5f6e]')}>Estimated cash in your pocket</span>
        <span className={cn('text-[32px] font-medium leading-10 tabular-nums', dark && 'text-white')}>{fmt(pocket)}</span>
        <span className={cn('text-[14px] font-medium tabular-nums', dark ? 'text-[#3cc7b1]' : 'text-[var(--green)]')}>+{fmt(pocket - asIsPocket)} vs. selling as-is</span>
      </div>
      <Donut
        parts={[
          { key: 'pocket', value: pocket },
          { key: 'costs', value: costs },
          { key: 'mortgage', value: mortgage },
        ]}
        active={active}
        setActive={setActive}
        dark={dark}
      />
    </div>
  )

  return (
    <Active.Provider value={{ active, setActive }}>
      <div
        className={cn(
          'mt-2 grid grid-cols-1 gap-8 @min-[820px]:grid-cols-2',
          look === 1 ? '@min-[820px]:gap-0' : '@min-[820px]:gap-10',
        )}
      >
        <div
          className={cn(
            'flex flex-col justify-center',
            look === 1 && '@min-[820px]:justify-start @min-[820px]:pr-10',
            look === 2 && 'rounded-3xl bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_12px_32px_-12px_rgba(27,42,82,0.18)] @min-[700px]:p-7',
            look === 3 && 'rounded-3xl bg-[#1b2a52] p-6 text-white @min-[700px]:p-7',
          )}
        >
          {summary}
        </div>

        <div
          className={cn(
            'flex flex-col',
            look === 1 && 'border-t border-[#e3e7ef] pt-4 @min-[820px]:border-l @min-[820px]:border-t-0 @min-[820px]:pl-10 @min-[820px]:pt-0',
            look !== 1 && '@min-[820px]:pt-2',
          )}
        >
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
