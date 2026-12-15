import { ArrowRight, Pencil } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { BreakdownDialog } from '@/components/report/ValueBreakdown'
import { ADDED, ARV, AS_IS, COST } from '@/data/renovation'

// What selling after the renovation could leave in the owner's pocket: the value after renovation, less the
// mortgage, the renovation and the cost of selling. Sample estimates; the mortgage can be edited.

const SELLING = 0.06 // agent fees, transfer tax and closing, as a share of the sale price
const fmt = (n: number) => '$' + Math.round(n).toLocaleString('en-US')

const PARTS = {
  pocket: { label: 'In your pocket', bar: 'bg-[var(--green)] text-white', dot: 'bg-[var(--green)]' },
  costs: { label: 'Estimated costs', bar: 'bg-[#1b2a52] text-white', dot: 'bg-[#1b2a52]' },
  mortgage: { label: 'Mortgage', bar: 'bg-[#dfe4ec] text-[#1b2a52]', dot: 'bg-[#c9d0dc]' },
} as const

const short = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3)}K`)

/**
 * A step-down bar chart in the style of the value chart: the sale price, what the mortgage and the costs take
 * off it, and what is left. Each step floats where the one before it ends. Grows in on first view.
 */
function Waterfall({ value, mortgage, costs, pocket }: { value: number; mortgage: number; costs: number; pocket: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setShown(true), io.disconnect()), { threshold: 0.5 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const H = 220
  const y = (n: number) => (n / value) * H
  const cols = [
    { label: 'Home value', tag: short(value), from: 0, to: value, bar: 'bg-[#dfe4ec]', tone: 'text-[#1b2a52]' },
    { label: 'Mortgage', tag: `−${short(mortgage)}`, from: value - mortgage, to: value, bar: 'bg-[#c9d0dc]', tone: 'text-[#5b5f6e]' },
    { label: 'Costs', tag: `−${short(costs)}`, from: pocket, to: value - mortgage, bar: 'bg-[#1b2a52]', tone: 'text-[#5b5f6e]' },
    { label: 'In your pocket', tag: short(pocket), from: 0, to: pocket, bar: 'bg-[var(--green)]', tone: 'text-[var(--green)]' },
  ]
  return (
    <div ref={ref} role="img" aria-label={`Home value ${fmt(value)}, less mortgage ${fmt(mortgage)} and costs ${fmt(costs)}, leaves ${fmt(pocket)}`}>
      <div className="relative grid grid-cols-4 gap-3 border-b border-[#e3e7ef]" style={{ height: H + 28 }}>
        {cols.map((c, i) => (
          <div key={c.label} className="relative flex justify-center">
            {/* a dashed step from the top of this bar across to where the next one starts */}
            {i < 2 && (
              <span
                className={cn('absolute left-1/2 w-[calc(100%+12px)] border-t border-dashed border-[#c9d0dc] transition-opacity duration-300', shown ? 'opacity-100' : 'opacity-0')}
                style={{ bottom: y(i === 0 ? value : value - mortgage), transitionDelay: '900ms' }}
              />
            )}
            <div
              className="absolute w-full max-w-[64px] transition-[bottom,height] duration-700 ease-out"
              style={{ bottom: shown ? y(c.from) : 0, height: shown ? Math.max(4, y(c.to - c.from)) : 0, transitionDelay: `${i * 140}ms` }}
            >
              <div className={cn('h-full w-full rounded-[14px]', c.bar)} />
              <span
                className={cn('absolute inset-x-[-12px] bottom-full pb-1.5 text-center text-[13px] font-semibold tabular-nums transition-opacity duration-300', c.tone, shown ? 'opacity-100' : 'opacity-0')}
                style={{ transitionDelay: `${i * 140 + 500}ms` }}
              >
                {c.tag}
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2.5 grid grid-cols-4 gap-3">
        {cols.map((c) => (
          <span key={c.label} className="text-center text-[13px] leading-[18px] text-[#5b5f6e]">
            {c.label}
          </span>
        ))}
      </div>
    </div>
  )
}

/** A line of the breakdown: a main figure, with smaller lines under it that add up to it. */
function Row({ label, value, dot, strong, teal, children }: { label: ReactNode; value: ReactNode; dot?: keyof typeof PARTS; strong?: boolean; teal?: boolean; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-b border-[#e3e7ef] py-4 last:border-b-0">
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
      <div className="grid grid-cols-1 gap-8 @min-[820px]:grid-cols-2 @min-[820px]:gap-10">
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-1">
            <span className="text-[14px] text-[#5b5f6e]">Estimated cash in your pocket</span>
            <span className="text-[32px] font-medium leading-10 tabular-nums">{fmt(pocket)}</span>
            <span className="text-[14px] font-medium tabular-nums text-[var(--green)]">+{fmt(pocket - asIsPocket)} vs. selling as-is</span>
          </div>
          <Waterfall value={ARV} mortgage={mortgage} costs={costs} pocket={pocket} />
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

        <div className="flex flex-col rounded-2xl bg-[#f3f5f9] px-6 py-2 @min-[700px]:px-7">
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
        </div>
      </div>
      {open && <BreakdownDialog onClose={() => setOpen(false)} />}
    </>
  )
}
