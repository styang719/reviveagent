import { type ReactNode, useContext, useEffect, useRef, useState } from 'react'
import { ExpansionPlan, KINDS, NOW_FT, ROOM_LEFT, estimate, kindOf, type Choice, type Finish, type Kind, type PlanItem } from '@/data/expansion'
import { ScheduleCallDialog } from '@/components/report/ScheduleCall'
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

/** each way's starting size: building outward is filled in, as the way with the most to gain on this lot (up to the
 * whole zoning limit at the best net per ft² of the two additions); the other two start out of the total */
const START_FT: Record<Kind, number> = { out: 450, up: 0, convert: 0 }
const BEST: Kind = 'out'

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

/**
 * The house builds itself the first time the cards come into view: the home as it is appears first, then what this
 * way adds — a wing slides out to the side, a floor rises on top, or the converted room fills with colour. One picture,
 * drawn twice and clipped into the two parts; once played, both parts together are the whole picture.
 */
const PARTS: Record<Kind, { base: string; addFrom: string; addTo: string; muted?: boolean }> = {
  // the wing on the right, from the left of the main house's wall
  out: { base: 'polygon(0 0, 100% 0, 100% 50.5%, 51.5% 50.5%, 51.5% 100%, 0 100%)', addFrom: 'inset(50.5% 48.5% 0 51.5%)', addTo: 'inset(50.5% 0 0 51.5%)' },
  // the upper floor and roof, above the first floor's ceiling
  up: { base: 'inset(52% 0 0 0)', addFrom: 'inset(52% 0 48% 0)', addTo: 'inset(0 0 48% 0)' },
  // the converted room, filling from the floor up, while the rest of the house stays as it is
  convert: { base: 'inset(0)', addFrom: 'inset(86% 19% 14% 44%)', addTo: 'inset(50% 19% 14% 44%)', muted: true },
}
function HouseBuild({ k, shown, delay }: { k: Kind; shown: boolean; delay: number }) {
  const part = PARTS[k]
  const ease = 'cubic-bezier(0.22, 1, 0.36, 1)'
  return (
    <span aria-hidden className="relative mx-auto -mb-1 block size-[96px]">
      {/* the home as it is */}
      <img
        src={ICON[k]}
        alt=""
        className="absolute inset-0 size-full object-contain motion-reduce:!transition-none"
        style={{
          clipPath: part.base,
          opacity: shown ? 1 : 0,
          transform: shown ? 'none' : 'translateY(6px)',
          filter: part.muted && shown ? 'none' : part.muted ? 'saturate(0.15)' : 'none',
          transition: `opacity 500ms ${ease} ${delay}ms, transform 500ms ${ease} ${delay}ms, filter 600ms ease ${delay + 1500}ms`,
        }}
      />
      {/* what this way adds */}
      <img
        src={ICON[k]}
        alt=""
        className="absolute inset-0 size-full object-contain motion-reduce:!transition-none"
        style={{
          clipPath: shown ? part.addTo : part.addFrom,
          opacity: shown ? 1 : 0,
          transition: `clip-path 900ms ${ease} ${delay + 550}ms, opacity 200ms linear ${delay + 550}ms`,
        }}
      />
    </span>
  )
}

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
    <div className={cn('relative flex flex-col rounded-[20px] border bg-white px-5 pb-5 pt-4 transition-colors', c.ft ? 'border-[#e3e7ef] hover:border-[#c9d0dc]' : 'border-dashed border-[#d5dae3]')}>
      {k === BEST && (
        <span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-[#cfe7da] bg-[#eef8f2] px-2.5 py-[3px] text-[12px] font-medium text-[var(--green)]">
          Highest potential gain
        </span>
      )}
      <HouseBuild k={k} shown={shown} delay={i * 220} />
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
        {c.ft ? (
          <span className="flex items-baseline gap-1.5">
            <span className="text-[14px] text-[#5b5f6e]">From</span>
            <span className="text-[22px] font-semibold tabular-nums text-[#1b2a52]">{money(e.cost)}</span>
          </span>
        ) : (
          <span className="flex h-[33px] items-center text-[14px] text-[#8f94a1]">Not included</span>
        )}
        <span className="text-[13px] tabular-nums text-[#8f94a1]">${rate}/ft²</span>
      </span>
    </div>
  )
}

/** the fourth card: every way added up */
/**
 * The fourth card: every way added up, in the order a homeowner asks: what do I gain, how does that add up, what do I
 * get, and what's next.
 */
function TotalCard({ b }: { b: B }) {
  const items = b.items
  const [call, setCall] = useState(false)
  const added = items.reduce((s, i) => s + i.ft, 0)
  const area = items.filter((i) => kindOf(i.kind).addsArea).reduce((s, i) => s + i.ft, 0)
  const cost = items.reduce((s, i) => s + i.cost, 0)
  const value = items.reduce((s, i) => s + i.value, 0)
  // outward and upward share the zoning limit
  const over = area > ROOM_LEFT
  const row = 'flex items-baseline justify-between gap-3 text-[14px]'
  return (
    <div className="flex flex-col rounded-[20px] bg-[#f3f5f9] p-5">
      {/* what you gain */}
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-[14px] font-medium text-[#1b2a52]">Est. net gain</span>
        <span className="text-[12px] tabular-nums text-[#8f94a1]">{items.length} of 3 ways</span>
      </span>
      <span className={cn('mt-1 text-[34px] font-light leading-10 tracking-[-0.01em] tabular-nums', items.length ? 'text-[var(--green)]' : 'text-[#a3a8b4]')}>{items.length ? signed(value - cost) : '$0'}</span>
      <span className="text-[13px] text-[#5b5f6e]">after build costs</span>

      {/* how it adds up */}
      <span className="mt-4 flex flex-col gap-1.5 border-t border-[#e3e7ef] pt-4">
        <span className={row}>
          <span className="text-[#5b5f6e]">Added value</span>
          <span className="font-medium tabular-nums text-[#1b2a52]">{signed(value)}</span>
        </span>
        <span className={row}>
          <span className="text-[#5b5f6e]">Build cost</span>
          <span className="font-medium tabular-nums text-[#1b2a52]">{cost ? `−${money(cost)}` : '$0'}</span>
        </span>
      </span>

      {/* what you get */}
      <span className="mt-4 flex flex-col border-t border-[#e3e7ef] pt-4">
        <span className={row}>
          <span className="text-[#5b5f6e]">Home size</span>
          <span className="font-medium tabular-nums text-[#1b2a52]">
            {NOW_FT.toLocaleString('en-US')} → {ft(NOW_FT + added)}
          </span>
        </span>
        {/* the share of the zoning limit that building outward and upward use */}
        <span className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#e3e7ef]">
          <span className={cn('block h-full rounded-full transition-[width,background-color] duration-500', over ? 'bg-[#b42318]' : 'bg-[#1b2a52]')} style={{ width: `${Math.min(100, (area / ROOM_LEFT) * 100)}%` }} />
        </span>
        <span className={cn('mt-1.5 text-[12px] tabular-nums', over ? 'font-medium text-[#b42318]' : 'text-[#8f94a1]')}>
          {over ? `${ft(area - ROOM_LEFT)} over the zoning limit` : `${area.toLocaleString('en-US')} of ${ft(ROOM_LEFT)} zoning limit used`}
        </span>
      </span>

      {/* what's next */}
      <span className="min-h-5 flex-1" />
      <button
        type="button"
        onClick={() => setCall(true)}
        className="flex h-11 items-center justify-center rounded-[12px] bg-[#1b2a52] text-[14px] font-medium text-white transition-colors hover:bg-[#2a3c6b]"
      >
        Discover your plan
      </button>
      <span className="mt-2 text-center text-[12px] text-[#8f94a1]">A free call with our design team</span>
      {call && <ScheduleCallDialog onClose={() => setCall(false)} />}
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
      {aside}
    </div>
  )
}
