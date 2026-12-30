import { ArrowRight, Check, Pencil } from 'lucide-react'
import { type ReactNode, createContext, useContext, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { BreakdownDialog, ROI, TIMELINE } from '@/components/report/ValueBreakdown'
import { ARV, AS_IS, COST } from '@/data/renovation'
import improveIcon from '@/assets/finance/improve.png'
import cashIcon from '@/assets/finance/cash.png'
import asisIcon from '@/assets/finance/asis.png'

// What the owner could take home, by what matters most to them: selling as it is, improving first to sell
// higher, or improving with part of the equity paid out before the sale. Sample estimates; the mortgage can be edited.

const short = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3)}K`)
const SELLING = 0.06 // agent fees, transfer tax and closing, as a share of the sale price
// sample terms for taking cash before the sale; placeholders until the real terms are set
const UPFRONT = 300_000 // paid out before the work starts
const UPFRONT_FEE = 0.05 // the cost of that cash, as a share of it, taken at the sale

type Plan = 'asis' | 'improve' | 'cash'
const PLAN_ICON: Record<Plan, string> = { improve: improveIcon, cash: cashIcon, asis: asisIcon }
/** what is sold instead of the improved home: the expand page's plan, its sale price and build cost */
export type FinanceBase = { sale: number; work: number }
const EXPAND_TEXT: Record<Plan, [string, string]> = {
  improve: ['Expand & maximize sale value', 'Add the space, paid for at closing, and sell for more.'],
  cash: ['Cash upfront, sell for more', 'Access equity upfront, build the addition, and receive the remaining proceeds at sale.'],
  asis: ['Sell as-is', 'Sell without adding space.'],
}
const PLANS: { k: Plan; title: string; text: string; when: string }[] = [
  { k: 'improve', title: 'Improve & maximize sale value', text: 'Increase your home’s value with improvements paid for at closing.', when: 'Sold in about 5–6 months' },
  { k: 'cash', title: 'Cash upfront, sell for more', text: 'Access equity upfront, improve your home, and receive the remaining proceeds at sale.', when: `${short(UPFRONT)} before the work starts` },
  { k: 'asis', title: 'Sell as-is', text: 'Sell without making strategic improvements.', when: 'Sold in about 1–2 months' },
]

/** The figures for one plan: the sale price, what comes off it, and what is left. */
function figures(plan: Plan, mortgage: number, base?: FinanceBase) {
  const sale = plan === 'asis' ? AS_IS : (base?.sale ?? ARV)
  const work = plan === 'asis' ? 0 : (base?.work ?? COST)
  const selling = sale * SELLING
  const fee = plan === 'cash' ? UPFRONT * UPFRONT_FEE : 0
  const pocket = Math.max(0, sale - mortgage - work - selling - fee)
  const upfront = plan === 'cash' ? Math.min(UPFRONT, pocket) : 0
  return { sale, work, selling, fee, pocket, upfront, later: pocket - upfront }
}
const fmt = (n: number) => '$' + Math.round(n).toLocaleString('en-US')


type Part = 'upfront' | 'pocket' | 'costs' | 'mortgage'

const SLICES: Record<Part, { label: string; color: string; tone: string }> = {
  upfront: { label: 'Cash before the sale', color: '#7fd6ca', tone: 'text-[#0b6b5f]' },
  pocket: { label: 'In your pocket', color: 'var(--green)', tone: 'text-[var(--green)]' },
  costs: { label: 'Estimated costs', color: '#1b2a52', tone: 'text-[#1b2a52]' },
  mortgage: { label: 'Mortgage payoff', color: '#c9d0dc', tone: 'text-[#5b5f6e]' },
}

/**
 * The sale price as a donut: what is left in your pocket, the costs and the mortgage. Hover, focus or tap a
 * slice (or its legend card, or its line in the breakdown) to see its amount in the middle. Draws in on first view.
 */
/** What the middle of the ring shows when no slice is picked. */
function Donut({ parts, title, price, pill, loss, active, setActive, head, compact }: { parts: { key: Part; value: number; label?: string }[]; title: string; price: number; pill?: string; loss?: boolean; active: Part | null; setActive: (p: Part | null) => void; head?: ReactNode; compact?: boolean }) {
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
  const focus = active ? (parts.find((p) => p.key === active) ?? null) : null
  const name = (p: { key: Part; label?: string }) => p.label ?? SLICES[p.key].label
  // with cash before the sale, the middle still leads with the whole take-home, both payments together
  const split = parts[0].key === 'upfront'
  const lead = focus ?? (split ? { key: 'pocket' as const, value: parts[0].value + parts[1].value, label: 'In your pocket' } : parts[0])
  const pct = (v: number) => Math.round((v / total) * 100)
  const toggle = (k: Part) => setActive(active === k ? null : k)

  return (
    // the headline figure, then the ring with its legend; no frame of its own, it sits straight in the plan card
    <div ref={ref} className="@container/donut flex h-full w-full flex-col">
      {head ?? (
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="flex flex-col gap-1">
            <span className="text-[13px] font-medium uppercase tracking-[0.06em] text-[#8f94a1]">{title}</span>
            <span className="text-[30px] font-semibold leading-9 tabular-nums text-[#1b2a52]">{fmt(price)}</span>
          </div>
        </div>
      )}

      <div className={cn('grid flex-1 grid-cols-1 items-center gap-6 py-6', !compact && '@min-[520px]/donut:grid-cols-[minmax(0,320px)_minmax(0,1fr)] @min-[520px]/donut:gap-8 @min-[760px]/donut:grid-cols-[minmax(0,420px)_minmax(0,1fr)] @min-[760px]/donut:gap-12')}>
        <div className={cn('relative mx-auto w-full', compact ? 'max-w-[300px]' : 'max-w-[420px]')}>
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
                aria-label={`${name(a)}: ${fmt(a.value)}, ${pct(a.value)}%`}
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
            <span className="text-[15px] text-[#5b5f6e]">{name(lead)}</span>
            <span className={cn('text-[36px] font-semibold leading-[44px] tabular-nums', SLICES[lead.key].tone)}>{short(lead.value)}</span>
            <span className="text-[14px] tabular-nums text-[#8f94a1]">{pct(lead.value)}% of the sale</span>
            {/* how this plan compares with selling as it is today */}
            {pill && (
              <span className={cn('mt-3 rounded-full px-3 py-1 text-[13px] font-semibold tabular-nums transition-opacity', loss ? 'bg-[#fdecec] text-[#b42318]' : 'bg-[#dff1ed] text-[#0b4f47]', focus && !(focus.key === 'pocket' || focus.key === 'upfront') && 'opacity-0')}>
                {pill}
              </span>
            )}
          </div>
        </div>

        {/* the legend as rows, each with its amount and a bar for its share */}
        <ul className={compact ? 'grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-1.5' : 'flex flex-col gap-1.5'}>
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
                <span className={cn('flex gap-3', compact ? 'flex-col items-start gap-1' : 'items-baseline justify-between')}>
                  <span className="flex items-center gap-2 whitespace-nowrap text-[14px] text-[#5b5f6e]">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: SLICES[p.key].color }} />
                    {name(p)}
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
      className={cn('flex flex-col gap-2 rounded-xl px-3 py-3 transition-colors', dot && active === dot && 'bg-[#1b2a52]/[0.04]')}
    >
      <div className="flex items-center justify-between gap-4">
        <span className={cn('flex items-center gap-2 text-[14px]', strong ? 'font-semibold text-[#1b2a52]' : 'text-[#5b5f6e]')}>
          {label}
        </span>
        <span className={cn('shrink-0 text-[16px] tabular-nums', strong ? 'font-semibold' : 'font-medium', teal && 'text-[var(--green)]')}>{value}</span>
      </div>
      {children}
    </div>
    </div>
  )
}

function Sub({ label, value, teal, red }: { label: string; value: string; teal?: boolean; red?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 pl-4 text-[13px] leading-5">
      <span className="text-[#8f94a1]">{label}</span>
      <span className={cn('whitespace-nowrap tabular-nums text-[#5b5f6e]', teal && 'text-[var(--green)]', red && 'text-[#b42318]')}>{value}</span>
    </div>
  )
}

export function HomeFinances({ base }: { base?: FinanceBase } = {}) {
  const [mortgage, setMortgage] = useState(675_000)
  const [draft, setDraft] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<Part | null>(null)
  const [plan, setPlan] = useState<Plan>('improve')
  const [cardLook, setCardLook] = useState(1) // the prototype's three ways to show the chosen plan
  // option 3 sizes its square plan cards so the three together are as tall as the sheet beside them
  const sheet = useRef<HTMLDivElement>(null)
  const [side, setSide] = useState(0)
  useEffect(() => {
    const el = sheet.current
    if (!el || cardLook !== 3) return setSide(0)
    const ro = new ResizeObserver(() => setSide(window.innerWidth >= 1024 ? Math.max(150, (el.offsetHeight - 24) / 3) : 0))
    ro.observe(el)
    return () => ro.disconnect()
  }, [cardLook, plan])

  const f = figures(plan, mortgage, base)
  const all = Object.fromEntries(PLANS.map((p) => [p.k, figures(p.k, mortgage, base)])) as Record<Plan, ReturnType<typeof figures>>
  const title = (p: Plan) => (base ? EXPAND_TEXT[p][0] : PLANS.find((x) => x.k === p)!.title)
  const noun = base ? 'expansion' : 'improvements'
  const more = f.pocket - all.asis.pocket
  const costs = f.work + f.selling + f.fee

  // the mortgage is the one figure the owner can change, typed straight into its line
  const mortgageInput = (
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
  )

  // the improve page lays out like the expansion planner did: the three plans as cards on top, then the ring on the
  // left beside a grey sheet that adds it all up on the right, with how long it takes and what the work returns
  if (!base) {
    const choose = (k: Plan) => {
      setPlan(k)
      setActive(null)
    }
    // three ways to show the chosen plan, picked above the section while we compare
    // each plan's glass house: rising (improve), with cash (cash upfront), with a price tag (sell as-is)
    const icon = (k: Plan, size: string) => <img src={PLAN_ICON[k]} alt="" aria-hidden className={cn('shrink-0 object-contain', size)} />
    const pocket = (k: Plan, on: boolean) => (
      <span className="flex flex-wrap items-baseline gap-x-1.5 text-[13px] text-[#8f94a1]">
        Est. in your pocket
        <span className={cn('text-[15px] font-semibold tabular-nums', on ? 'text-[var(--green)]' : 'text-[#3d4256]')}>{short(all[k].pocket)}</span>
      </span>
    )
    const cards =
      cardLook === 3 ? (
        // 3: the plans stacked down the left as square cards, together as tall as the sheet on the right; the chosen one on
        // a soft grey with a fine edge, the others white
        <div role="radiogroup" aria-label="What matters most to you" className="grid grid-cols-3 gap-3 @min-[880px]:flex @min-[880px]:flex-col">
          {PLANS.map((p) => {
            const on = plan === p.k
            return (
              <button
                key={p.k}
                role="radio"
                aria-checked={on}
                onClick={() => choose(p.k)}
                style={side ? { width: side, height: side } : undefined}
                className={cn('flex aspect-square flex-col justify-between rounded-[20px] border p-4 text-left transition-colors duration-200', on ? 'border-[#c9d0dc] bg-[#f3f5f9]' : 'border-[#e3e7ef] bg-white hover:bg-[#fafbfd]')}
              >
                {icon(p.k, 'size-16')}
                <span className="flex flex-col gap-1">
                  <span className={cn('text-[15px] leading-5', on ? 'font-semibold text-[#1b2a52]' : 'font-medium text-[#5b5f6e]')}>{p.title}</span>
                  {pocket(p.k, on)}
                </span>
              </button>
            )
          })}
        </div>
      ) : (
        <div role="radiogroup" aria-label="What matters most to you" className="grid grid-cols-1 gap-3 @min-[640px]:grid-cols-3">
          {PLANS.map((p) => {
            const on = plan === p.k
            return (
              <button
                key={p.k}
                role="radio"
                aria-checked={on}
                onClick={() => choose(p.k)}
                className={cn(
                  'relative flex items-center gap-4 rounded-[20px] border p-4 text-left transition-[border-color,background-color,box-shadow] duration-200',
                  cardLook === 1
                    ? // 1: like the tabs it replaces, a radio on each; the chosen card is white with a fine edge, the others sit back on grey
                      on ? 'border-[#c9d0dc] bg-white' : 'border-transparent bg-[#f6f8fc] hover:bg-[#eef1f6]'
                    : // 2: the chosen card lifts on a soft shadow with a check; the others stay flat
                      on ? 'border-[#e3e7ef] bg-white shadow-[0_8px_24px_-8px_rgba(27,42,82,0.18)]' : 'border-[#eef0f4] bg-[#fafbfd] hover:border-[#dfe3ea]',
                )}
              >
                {icon(p.k, 'size-16')}
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="flex items-center gap-2">
                    {cardLook === 1 && (
                      <span aria-hidden className={cn('grid size-4 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors', on ? 'border-[#1b2a52] bg-[#1b2a52]' : 'border-[#b9c1d0] bg-white')}>
                        <span className={cn('size-1.5 rounded-full bg-white transition-opacity', on ? 'opacity-100' : 'opacity-0')} />
                      </span>
                    )}
                    <span className={cn('text-[15px] leading-5', on ? 'font-semibold text-[#1b2a52]' : 'font-medium text-[#5b5f6e]')}>{p.title}</span>
                  </span>
                  {pocket(p.k, on)}
                </span>
                {cardLook === 2 && on && (
                  <span aria-hidden className="absolute right-3 top-3 grid size-5 place-items-center rounded-full bg-[var(--green)] text-white">
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )
    // left: the plan in a sentence, then the sale price split into what you keep, the costs and the mortgage
    const donut = (
    <div className="flex @min-[880px]:pr-8">
      <Donut
        key={plan}
        title={plan === 'asis' ? 'Sale price as-is' : 'Sale price after improvements'}
        price={f.sale}
        pill={plan === 'asis' ? `−${short(all.improve.pocket - f.pocket)} vs. maximized sale` : `+${short(more)} vs. selling as-is`}
        loss={plan === 'asis'}
        parts={[
          ...(plan === 'cash' ? [{ key: 'upfront' as const, value: f.upfront }, { key: 'pocket' as const, value: f.later, label: 'At the sale' }] : [{ key: 'pocket' as const, value: f.pocket }]),
          { key: 'costs', value: costs },
          { key: 'mortgage', value: mortgage },
        ]}
        active={active}
        setActive={setActive}
        head={<p className="text-pretty text-[20px] font-medium leading-7 text-[#1b2a52]">{PLANS.find((x) => x.k === plan)!.text}</p>}
        compact={cardLook === 3}
      />
    </div>
    )
    // right: how long and what it returns on a soft panel, then the breakdown read top to bottom like a statement
    const right = (
      <div ref={sheet} className="flex flex-col rounded-[20px] bg-[#f3f5f9] px-3 py-5">
        <span className="px-3 pb-1 text-[13px] font-medium uppercase tracking-[0.06em] text-[#8f94a1]">Financial breakdown</span>
        <Row label={plan === 'asis' ? 'Home value as-is' : 'Home value after improvements'} value={fmt(f.sale)} strong />
        <Row dot="mortgage" label={<label htmlFor="mortgage">Mortgage payoff</label>} value={mortgageInput} />
        <Row dot="costs" label="Estimated costs" value={`−${fmt(costs)}`}>
          {f.work > 0 && <Sub label="Improvements" value={`−${fmt(f.work)}`} />}
          <Sub label={`Selling expenses (${SELLING * 100}%)`} value={`−${fmt(f.selling)}`} />
          {f.fee > 0 && <Sub label={`Cost of early cash (${UPFRONT_FEE * 100}%)`} value={`−${fmt(f.fee)}`} />}
        </Row>
        <Row dot="pocket" label="In your pocket" value={fmt(f.pocket)} strong teal>
          {plan === 'cash' && (
            <>
              <Sub label="Before the work starts" value={fmt(f.upfront)} teal />
              <Sub label="At the sale" value={fmt(f.later)} />
            </>
          )}
          {plan !== 'asis' && <Sub label="More than selling as-is" value={`+${fmt(more)}`} teal />}
          {plan !== 'asis' && <Sub label="Return on improvements" value={`${ROI}%`} teal />}
          {plan === 'asis' && <Sub label="Less than a maximized sale" value={`−${fmt(all.improve.pocket - f.pocket)}`} red />}
        </Row>
        <Row label="Est. timeline" value={plan === 'asis' ? '1–2 months' : '5–6 months'} strong>
          {plan !== 'asis' && <Sub label="Improvements" value={TIMELINE} />}
          <Sub label="Listing and sale" value="1–2 months" />
        </Row>
        <div className="mt-auto flex flex-col items-start gap-3 px-3 pt-5">
          <button
            onClick={() => setOpen(true)}
            className="group flex h-10 items-center justify-center gap-1.5 rounded-[12px] border border-[#d5dae3] bg-white px-4 text-[14px] font-medium text-[#1b2a52] transition-colors hover:bg-[#f8f9fb]"
          >
            View seller net sheet <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    )
    return (
      <Active.Provider value={{ active, setActive }}>
        {/* prototype only: switch between the three card styles being compared */}
        <div className="-mb-2 flex items-center justify-end gap-2 text-[13px] text-[#8f94a1]">
          Card option
          <span className="flex rounded-full bg-[#f3f5f9] p-0.5">
            {[1, 2, 3].map((n) => (
              <button key={n} onClick={() => setCardLook(n)} aria-pressed={cardLook === n} className={cn('grid size-7 place-items-center rounded-full text-[13px] font-medium transition-colors', cardLook === n ? 'bg-white text-[#1b2a52] shadow-sm' : 'text-[#8f94a1] hover:text-[#1b2a52]')}>
                {n}
              </button>
            ))}
          </span>
        </div>
        {cardLook === 3 ? (
          <div className="mt-2 grid grid-cols-1 gap-6 @min-[880px]:grid-cols-[auto_minmax(0,1fr)_340px] @min-[880px]:items-start">
            {cards}
            {donut}
            {right}
          </div>
        ) : (
          <div className="mt-2 flex flex-col gap-4">
            {cards}
            <div className="mt-6 grid grid-cols-1 gap-8 @min-[880px]:grid-cols-[minmax(0,1fr)_calc((100%-24px)/3)] @min-[880px]:gap-3">
              {donut}
              {right}
            </div>
          </div>
        )}
        {open && <BreakdownDialog onClose={() => setOpen(false)} />}
      </Active.Provider>
    )
  }

  // the ring is centred on the sale price its slices split
  const summary = (
    <div className="flex @min-[880px]:pr-10">
      <Donut
        key={plan}
        title={plan === 'asis' ? 'Sale price as-is' : `Sale price after ${noun}`}
        price={f.sale}
        pill={plan === 'asis' ? `−${short(all.improve.pocket - f.pocket)} vs. maximized sale` : `+${short(more)} vs. selling as-is`}
        loss={plan === 'asis'}
        parts={[
          ...(plan === 'cash' ? [{ key: 'upfront' as const, value: f.upfront }, { key: 'pocket' as const, value: f.later, label: 'At the sale' }] : [{ key: 'pocket' as const, value: f.pocket }]),
          { key: 'costs', value: costs },
          { key: 'mortgage', value: mortgage },
        ]}
        active={active}
        setActive={setActive}
      />
    </div>
  )

  // what matters most: three tabs along the top of one card. Each says what you'd keep, so the choice is a comparison;
  // the chosen tab is white and opens straight into the figures below it, the others sit back on grey
  const plans = (
    <div role="tablist" aria-label="What matters most to you" className="grid grid-cols-1 @min-[560px]:grid-cols-3">
      {PLANS.map((p, i) => {
        const on = plan === p.k
        return (
          <button
            key={p.k}
            role="tab"
            aria-selected={on}
            aria-controls="plan-panel"
            onClick={() => {
              setPlan(p.k)
              setActive(null)
            }}
            className={cn(
              'flex flex-col gap-1 px-5 py-4 text-left transition-colors duration-200 @min-[880px]:px-6',
              i > 0 && '@min-[560px]:border-l @min-[560px]:border-[#e3e7ef]',
              on ? 'bg-white' : 'border-b border-[#e3e7ef] bg-[#f6f8fc] hover:bg-[#eef1f6]',
            )}
          >
            <span className="flex items-start gap-2.5">
              <span aria-hidden className={cn('mt-1 grid size-4 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors', on ? 'border-[#1b2a52] bg-[#1b2a52]' : 'border-[#b9c1d0] bg-white')}>
                <span className={cn('size-1.5 rounded-full bg-white transition-opacity', on ? 'opacity-100' : 'opacity-0')} />
              </span>
              <span className={cn('text-[15px] leading-6', on ? 'font-semibold text-[#1b2a52]' : 'font-medium text-[#5b5f6e]')}>{title(p.k)}</span>
            </span>
            <span className="flex flex-wrap items-baseline gap-x-1.5 pl-[26px] text-[13px] text-[#8f94a1]">
              <span className="whitespace-nowrap">Est. in your pocket</span>
              <span className={cn('text-[16px] font-medium tabular-nums', on ? 'text-[var(--green)]' : 'text-[#3d4256]')}>{short(all[p.k].pocket)}</span>
            </span>
          </button>
        )
      })}
    </div>
  )

  return (
    <Active.Provider value={{ active, setActive }}>
      <div className="mt-2 overflow-hidden rounded-[20px] border border-[#e3e7ef] bg-white">
      {plans}
      <div id="plan-panel" role="tabpanel" className="flex flex-col gap-5 p-4 @min-[480px]:p-6 @min-[560px]:pl-[50px] @min-[880px]:pb-8 @min-[880px]:pl-[50px] @min-[880px]:pr-8">
      {base && <p className="text-[15px] leading-6 text-[#5b5f6e]">{EXPAND_TEXT[plan][1]}</p>}
      {/* the breakdown's divider sits under the third tab's left edge, and its text lines up with that tab's title.
          The card is the panel plus its 50px left and 32px right padding, so a third of it is (100% + 82px) / 3. */}
      <div className="grid grid-cols-1 gap-8 @min-[880px]:grid-cols-[minmax(0,1fr)_calc((100%+82px)/3-32px)] @min-[880px]:gap-0">
        {summary}
        {/* the breakdown on its own soft panel, read top to bottom like a statement */}
        <div className="-mx-3 flex flex-col @min-[880px]:mx-0 @min-[880px]:border-l @min-[880px]:border-[#e3e7ef] @min-[880px]:pl-[37px]">
          <span className="px-3 pb-1 text-[13px] font-medium uppercase tracking-[0.06em] text-[#8f94a1]">Financial breakdown</span>
          <Row label={plan === 'asis' ? 'Home value as-is' : `Home value after ${noun}`} value={fmt(f.sale)} strong />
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
          <Row dot="costs" label="Estimated costs" value={`−${fmt(costs)}`}>
            {f.work > 0 && <Sub label={base ? 'Expansion' : 'Improvements'} value={`−${fmt(f.work)}`} />}
            <Sub label={`Selling expenses (${SELLING * 100}%)`} value={`−${fmt(f.selling)}`} />
            {f.fee > 0 && <Sub label={`Cost of early cash (${UPFRONT_FEE * 100}%)`} value={`−${fmt(f.fee)}`} />}
          </Row>
          <Row dot="pocket" label="In your pocket" value={fmt(f.pocket)} strong teal>
            {plan === 'cash' && (
              <>
                <Sub label="Before the work starts" value={fmt(f.upfront)} teal />
                <Sub label="At the sale" value={fmt(f.later)} />
              </>
            )}
            {plan !== 'asis' && <Sub label="More than selling as-is" value={`+${fmt(more)}`} teal />}
            {plan === 'asis' && <Sub label="Less than a maximized sale" value={`−${fmt(all.improve.pocket - f.pocket)}`} red />}
          </Row>
          <div className="mt-auto flex flex-col items-start gap-3 px-3 pb-2 pt-5">
            <button
              onClick={() => setOpen(true)}
              className="group flex h-10 items-center justify-center gap-1.5 rounded-[12px] border border-[#d5dae3] bg-white px-4 text-[14px] font-medium text-[#1b2a52] transition-colors hover:bg-[#f3f5f9]"
            >
              View seller net sheet <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
      </div>
      </div>
      </div>
      {open && <BreakdownDialog onClose={() => setOpen(false)} />}
    </Active.Provider>
  )
}
