import { ArrowRight, Pencil } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { BreakdownDialog } from '@/components/report/ValueBreakdown'
import { ADDED, ARV, AS_IS, COST } from '@/data/renovation'

// What selling after the renovation could leave in the owner's pocket: the value after renovation, less the
// mortgage, the renovation and the cost of selling. Sample estimates; the mortgage can be edited.

const SELLING = 0.06 // agent fees, transfer tax and closing, as a share of the sale price
const fmt = (n: number) => '$' + Math.round(n).toLocaleString('en-US')
const pct = (n: number) => `${(n * 100).toFixed(1)}%`

const PARTS = {
  pocket: { label: 'In your pocket', bar: 'bg-[var(--green)] text-white', dot: 'bg-[var(--green)]' },
  costs: { label: 'Estimated costs', bar: 'bg-[#1b2a52] text-white', dot: 'bg-[#1b2a52]' },
  mortgage: { label: 'Mortgage', bar: 'bg-[#dfe4ec] text-[#1b2a52]', dot: 'bg-[#c9d0dc]' },
} as const

/** The sale price split three ways, as soft rounded bars like the other charts. Grows in on first view. */
function SplitBar({ parts }: { parts: { key: keyof typeof PARTS; value: number }[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setShown(true), io.disconnect()), { threshold: 0.6 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const total = parts.reduce((s, p) => s + p.value, 0)
  return (
    <div ref={ref} role="img" aria-label={parts.map((p) => `${PARTS[p.key].label} ${pct(p.value / total)}`).join(', ')} className="flex flex-col gap-3">
      <div className="flex h-16 gap-1.5">
        {parts.map((p, i) => (
          <div
            key={p.key}
            className={cn('grid min-w-0 place-items-center overflow-hidden rounded-[16px] text-[14px] font-semibold tabular-nums transition-[flex-grow] duration-700 ease-out', PARTS[p.key].bar)}
            style={{ flexGrow: shown ? p.value : 1, flexBasis: 0, transitionDelay: `${i * 120}ms` }}
          >
            {p.value / total >= 0.1 && <span className={cn(p.value / total < 0.2 && 'hidden @min-[560px]:inline')}>{pct(p.value / total)}</span>}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        {parts.map((p) => (
          <span key={p.key} className="flex items-center gap-1.5 text-[13px] text-[#5b5f6e]">
            <span className={cn('size-2 rounded-full', PARTS[p.key].dot)} />
            {PARTS[p.key].label} <span className="tabular-nums text-[#8f94a1]">{pct(p.value / total)}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

/** A line of the breakdown: a main figure, with smaller lines under it that add up to it. */
function Row({ label, value, dot, strong, teal, children }: { label: ReactNode; value: ReactNode; dot?: keyof typeof PARTS; strong?: boolean; teal?: boolean; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-b border-[#eef0f4] py-4 last:border-b-0">
      <div className="flex items-center justify-between gap-4">
        <span className={cn('flex items-center gap-2 text-[14px]', strong ? 'font-semibold text-[#1b2a52]' : 'text-[#5b5f6e]')}>
          {dot && <span className={cn('size-2 rounded-full', PARTS[dot].dot)} />}
          {label}
        </span>
        <span className={cn('shrink-0 text-[16px] tabular-nums', strong ? 'font-semibold' : 'font-medium', teal && 'text-[var(--green)]')}>{value}</span>
      </div>
      {children}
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

  const selling = ARV * SELLING
  const costs = COST + selling
  const pocket = Math.max(0, ARV - mortgage - costs)
  const asIsPocket = Math.max(0, AS_IS - mortgage - AS_IS * SELLING)

  return (
    <>
      <div className="grid grid-cols-1 gap-8 rounded-2xl border border-[#e3e7ef] p-6 @min-[820px]:grid-cols-2 @min-[820px]:gap-12">
        <div className="flex flex-col gap-7">
          <div className="flex flex-col gap-1">
            <span className="text-[14px] text-[#5b5f6e]">Estimated cash in your pocket</span>
            <span className="text-[32px] font-medium leading-10 tabular-nums">{fmt(pocket)}</span>
            <span className="text-[14px] font-medium tabular-nums text-[var(--green)]">+{fmt(pocket - asIsPocket)} vs. selling as-is</span>
          </div>
          <SplitBar
            parts={[
              { key: 'pocket', value: pocket },
              { key: 'costs', value: costs },
              { key: 'mortgage', value: mortgage },
            ]}
          />
          <div className="mt-auto flex flex-col gap-4">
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

        <div className="flex flex-col">
          <Row label="Potential home value" value={fmt(ARV)} strong />
          <Row
            dot="mortgage"
            label={<label htmlFor="mortgage">Mortgage balance</label>}
            value={
              <span className="flex items-center gap-1 rounded-lg border border-[#e3e7ef] px-2.5 py-1 focus-within:border-[var(--blue)] focus-within:ring-2 focus-within:ring-[var(--blue)]/15">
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
        </div>
      </div>
      {open && <BreakdownDialog onClose={() => setOpen(false)} />}
    </>
  )
}
