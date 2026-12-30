import { ArrowDown } from 'lucide-react'
import { type ReactNode, useContext, useEffect, useRef, useState } from 'react'
import { ExpansionPlan, KINDS, NOW_FT, ROOM_LEFT, estimate, kindOf, type Choice, type Finish, type Kind, type PlanItem } from '@/data/expansion'
import { cn } from '@/lib/utils'
import iconConvert from '@/assets/expand/convert.png'
import iconOut from '@/assets/expand/out.png'
import iconUp from '@/assets/expand/up.png'

// The expand page's calculator, kept simple: three cards, one per way to add space, each with a size and a finish,
// and a fourth card that adds them up. Every way with a size above zero counts; Home finances below sells the home
// with all of them.

const money = (n: number) => (Math.abs(n) >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3).toLocaleString('en-US')}K`)
const signed = (n: number) => `${n >= 0 ? '+' : '−'}${money(Math.abs(n))}`
const ft = (n: number) => `${n.toLocaleString('en-US')} ft²`
const ICON: Record<Kind, string> = { out: iconOut, up: iconUp, convert: iconConvert }

/** each way's starting size */
const START_FT: Record<Kind, number> = { out: 300, up: 450, convert: 200 }

/** the three ways' set-ups, and the plan they make: every way with a size above zero */
function useBuilder() {
  const plan = useContext(ExpansionPlan)!
  const [drafts, setDrafts] = useState<Record<Kind, Choice>>(() => {
    const d = {} as Record<Kind, Choice>
    for (const k of KINDS) d[k.k] = { kind: k.k, sub: k.subs[0].k, rooms: [], ft: START_FT[k.k], finish: 'standard' }
    return d
  })
  // each slider has its own fixed range, so moving one never moves another: outward or upward up to the whole zoning
  // limit, a conversion up to the space it uses; the total card says when outward and upward together go over
  const capFor = (k: Kind) => {
    const info = kindOf(k)
    return info.addsArea ? ROOM_LEFT : (info.subs.find((s) => s.k === drafts[k].sub) ?? info.subs[0]).max
  }
  const items: PlanItem[] = KINDS.filter((k) => drafts[k.k].ft > 0).map((k, i) => ({ ...drafts[k.k], ...estimate(drafts[k.k]), id: i + 1 }))
  // the plan feeds Home finances below
  const key = JSON.stringify(items)
  useEffect(() => {
    plan.replace(items)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const set = (k: Kind, p: Partial<Choice>) => setDrafts((d) => ({ ...d, [k]: { ...d[k], ...p } }))
  return { drafts, items, capFor, set }
}
type B = ReturnType<typeof useBuilder>

/** a small radio choice, for the finish */
function Radio({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className="group flex items-center gap-2 text-[14px]">
      <span className={cn('grid size-[18px] place-items-center rounded-full border-[1.5px] bg-white transition-colors', on ? 'border-[#1b2a52]' : 'border-[#c9d0dc] group-hover:border-[#8f94a1]')}>
        <span className={cn('size-2 rounded-full bg-[#1b2a52] transition-transform duration-150', on ? 'scale-100' : 'scale-0')} />
      </span>
      <span className={on ? 'font-medium text-[#1b2a52]' : 'text-[#5b5f6e]'}>{children}</span>
    </button>
  )
}

function WayCard({ b, k, i, shown, settled }: { b: B; k: Kind; i: number; shown: boolean; settled: boolean }) {
  const info = kindOf(k)
  const c = b.drafts[k]
  const cap = Math.max(0, b.capFor(k))
  const e = estimate(c)
  const pct = cap ? (Math.min(c.ft, cap) / cap) * 100 : 0
  const rate = (info.subs.find((s) => s.k === c.sub)?.cost ?? info.cost)[c.finish]
  return (
    <div className={cn('flex flex-col rounded-[20px] border bg-white px-5 pb-5 pt-4 transition-colors', c.ft ? 'border-[#e3e7ef] hover:border-[#c9d0dc]' : 'border-dashed border-[#d5dae3]')}>
      <img
        src={ICON[k]}
        alt=""
        style={{ transitionDelay: settled ? '0ms' : `${i * 160}ms` }}
        className={cn('mx-auto -mb-1 size-[96px] origin-bottom object-contain transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.22,1.2,0.36,1)] motion-reduce:transition-none', shown ? 'scale-100 opacity-100' : 'scale-[0.6] opacity-0')}
      />
      <span className="text-center text-[16px] font-semibold text-[#1b2a52]">{info.title}</span>
      <span className="mt-0.5 min-h-9 text-center text-[13px] leading-[18px] text-[#5b5f6e]">{info.line}</span>

      {/* how big */}
      <span className="mt-6 flex items-baseline justify-between gap-3 text-[14px]">
        <span className="text-[#5b5f6e]">{info.addsArea ? 'Added space' : 'Area to convert'}</span>
        <span className="font-semibold tabular-nums text-[#1b2a52]">{ft(c.ft)}</span>
      </span>
      {/* a plain track with no outline: a light rail, the filled part in navy, and a round thumb */}
      <span className="relative mt-2.5 flex h-5 items-center">
        <span className="absolute inset-x-0 h-1.5 rounded-full bg-[#e6e9f0]" />
        <span
          className={cn('absolute left-0 h-1.5 rounded-full bg-[#1b2a52]', !settled && 'transition-[width] duration-[900ms] ease-out motion-reduce:transition-none')}
          style={{ width: shown ? `calc(${pct}% + ${9 - pct * 0.18}px)` : '0px', transitionDelay: settled ? undefined : `${200 + i * 160}ms` }}
        />
        <input
          type="range"
          aria-label={`${info.title} size`}
          min={0}
          max={cap}
          step={10}
          value={Math.min(c.ft, cap)}
          onChange={(ev) => b.set(k, { ft: Math.min(cap, Number(ev.target.value)) })}
          style={{ transitionDelay: settled ? undefined : `${800 + i * 160}ms` }}
          className={cn('relative h-5 w-full cursor-pointer appearance-none bg-transparent transition-opacity duration-300 motion-reduce:transition-none', shown ? 'opacity-100' : 'opacity-0', ' focus-visible:outline-none [&::-moz-range-thumb]:size-[18px] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-[#1b2a52] [&::-moz-range-thumb]:shadow-[0_1px_4px_rgba(16,24,40,0.3)] [&::-moz-range-track]:bg-transparent [&::-webkit-slider-thumb]:size-[18px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-[#1b2a52] [&::-webkit-slider-thumb]:shadow-[0_1px_4px_rgba(16,24,40,0.3)] focus-visible:[&::-webkit-slider-thumb]:ring-2 focus-visible:[&::-webkit-slider-thumb]:ring-[#3e62b6]/40')}
        />
      </span>

      {/* which finish */}
      <span role="radiogroup" aria-label={`${info.title} finish`} className="mt-5 flex items-center gap-5">
        {(['standard', 'premium'] as Finish[]).map((f) => (
          <Radio key={f} on={c.finish === f} onClick={() => b.set(k, { finish: f })}>
            {f === 'standard' ? 'Standard' : 'Premium'}
          </Radio>
        ))}
      </span>

      {/* what it costs */}
      <span className="mt-5 flex items-baseline justify-between gap-3 border-t border-[#eef1f6] pt-4">
        <span className="flex items-baseline gap-1.5">
          <span className="text-[14px] text-[#5b5f6e]">From</span>
          <span className="text-[22px] font-semibold tabular-nums text-[#1b2a52]">{c.ft ? money(e.cost) : '$0'}</span>
        </span>
        <span className="text-[13px] tabular-nums text-[#8f94a1]">${rate}/ft²</span>
      </span>
    </div>
  )
}

/** the fourth card: every way added up */
function TotalCard({ b }: { b: B }) {
  const items = b.items
  const added = items.reduce((s, i) => s + i.ft, 0)
  const area = items.filter((i) => kindOf(i.kind).addsArea).reduce((s, i) => s + i.ft, 0)
  const cost = items.reduce((s, i) => s + i.cost, 0)
  const value = items.reduce((s, i) => s + i.value, 0)
  // outward and upward share the zoning limit
  const over = area > ROOM_LEFT
  const row = 'flex items-baseline justify-between gap-3 text-[14px]'
  return (
    <div className="flex flex-col rounded-[20px] bg-[#f3f5f9] p-5">
      <span className="text-[16px] font-semibold text-[#1b2a52]">Your total</span>
      <span className="mt-4 text-[13px] text-[#5b5f6e]">Added living space</span>
      <span className="text-[28px] font-light leading-9 tracking-[-0.01em] tabular-nums text-[var(--ink)]">+{ft(added)}</span>
      <span className="text-[13px] tabular-nums text-[#5b5f6e]">
        {ft(NOW_FT)} → {ft(NOW_FT + added)}
      </span>
      {/* the share of the zoning limit that building outward and upward use */}
      <span className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e3e7ef]">
        <span className={cn('block h-full rounded-full transition-[width,background-color] duration-500', over ? 'bg-[#b42318]' : 'bg-[#1b2a52]')} style={{ width: `${Math.min(100, (area / ROOM_LEFT) * 100)}%` }} />
      </span>
      <span className={cn('mt-1.5 text-[12px] tabular-nums', over ? 'font-medium text-[#b42318]' : 'text-[#8f94a1]')}>
        {over ? `${ft(area - ROOM_LEFT)} over the ${ft(ROOM_LEFT)} zoning limit` : `${area.toLocaleString('en-US')} of ${ft(ROOM_LEFT)} zoning limit used`}
      </span>
      <span className="mt-4 flex flex-col gap-1.5 border-t border-[#e3e7ef] pt-4">
        <span className={row}>
          <span className="text-[#5b5f6e]">Build cost</span>
          <span className="font-semibold tabular-nums text-[#1b2a52]">{money(cost)}</span>
        </span>
        <span className={row}>
          <span className="text-[#5b5f6e]">Added value</span>
          <span className="font-semibold tabular-nums text-[#1b2a52]">{signed(value)}</span>
        </span>
        <span className={row}>
          <span className="font-medium text-[#1b2a52]">Net gain</span>
          <span className="text-[18px] font-semibold tabular-nums text-[var(--green)]">{signed(value - cost)}</span>
        </span>
      </span>
      <span className="min-h-5 flex-1" />
      <a
        href="#equity"
        className={cn('flex h-11 items-center justify-center gap-1.5 rounded-[12px] text-[14px] font-medium transition-colors', items.length ? 'bg-[#1b2a52] text-white hover:bg-[#2a3c6b]' : 'pointer-events-none bg-[#c9d0dc] text-white')}
      >
        See your finances <ArrowDown className="size-4" />
      </a>
    </div>
  )
}

export function ExpansionPlanner({ aside }: { aside?: ReactNode }) {
  const b = useBuilder()
  // the first time the cards scroll into view, each house grows in and its slider fills to its size, one card after another
  const ref = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        setShown(true)
        io.disconnect()
      },
      { threshold: 0.35 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (!shown) return
    // once played, moving a slider should follow the hand with no lag
    const t = setTimeout(() => setSettled(true), 1600)
    return () => clearTimeout(t)
  }, [shown])
  return (
    <div ref={ref} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 @min-[560px]:grid-cols-2 @min-[960px]:grid-cols-4">
        {KINDS.map((k) => (
          <WayCard key={k.k} b={b} k={k.k} i={KINDS.indexOf(k)} shown={shown} settled={settled} />
        ))}
        <TotalCard b={b} />
      </div>
      <p className="text-[13px] leading-5 text-[#8f94a1]">Sample sizes and starting costs. Your home’s layout, structure and local rules determine what’s possible. Set a size to zero to leave a way out.</p>
      {aside}
    </div>
  )
}
