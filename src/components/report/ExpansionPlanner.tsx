import { ArrowDown, Check } from 'lucide-react'
import { type ReactNode, useContext, useEffect, useState } from 'react'
import { ExpansionPlan, KINDS, NOW_FT, ROOM_LEFT, estimate, kindOf, type Choice, type Finish, type Kind, type PlanItem } from '@/data/expansion'
import { cn } from '@/lib/utils'
import iconConvert from '@/assets/expand/convert.png'
import iconOut from '@/assets/expand/out.png'
import iconUp from '@/assets/expand/up.png'

// The expand page's calculator, kept simple: each of the three ways to add space has a size and a finish. Any way
// with a size above zero is in the plan; the sheet on the right adds them all up, and Home finances below sells the
// home with all of them.

const money = (n: number) => (Math.abs(n) >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3).toLocaleString('en-US')}K`)
const signed = (n: number) => `${n >= 0 ? '+' : '−'}${money(Math.abs(n))}`
const ft = (n: number) => `${n.toLocaleString('en-US')} ft²`
const FINISH: Record<Finish, { label: string; note: string }> = {
  standard: { label: 'Standard', note: 'Quality builder-grade finishes' },
  premium: { label: 'Premium', note: 'Designer finishes that add more value' },
}
const ICON: Record<Kind, string> = { out: iconOut, up: iconUp, convert: iconConvert }

/** the most a conversion can take: the largest space inside the home that could become living space */
const CONVERT_MAX = 600

/** the three ways' set-ups, and the plan they make: every way with a size above zero */
function useBuilder() {
  const plan = useContext(ExpansionPlan)!
  const [drafts, setDrafts] = useState<Record<Kind, Choice>>(() => {
    const d = {} as Record<Kind, Choice>
    for (const k of KINDS) d[k.k] = { kind: k.k, sub: k.subs[0].k, rooms: [], ft: k.k === 'out' ? 450 : 0, finish: 'standard' }
    return d
  })
  const [kind, setKind] = useState<Kind>('out')
  // the most a way can add: outward and upward share what the zoning allows, a conversion is limited by the space inside
  const capFor = (k: Kind) =>
    kindOf(k).addsArea ? ROOM_LEFT - KINDS.filter((x) => x.k !== k && x.addsArea).reduce((s, x) => s + drafts[x.k].ft, 0) : CONVERT_MAX
  const items: PlanItem[] = KINDS.filter((k) => drafts[k.k].ft > 0).map((k, i) => ({ ...drafts[k.k], ...estimate(drafts[k.k]), id: i + 1 }))
  // the plan feeds Home finances below
  const key = JSON.stringify(items)
  useEffect(() => {
    plan.replace(items)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const c = drafts[kind]
  const set = (p: Partial<Choice>) => setDrafts((d) => ({ ...d, [kind]: { ...d[kind], ...p } }))
  return { items, kind, setKind, c, info: kindOf(kind), cap: capFor(kind), set }
}
type B = ReturnType<typeof useBuilder>

/** the size as a slider with its range */
function SizeSlider({ b }: { b: B }) {
  return (
    <div className="flex flex-col gap-2">
      <input
        type="range"
        aria-label="Added floor area"
        min={0}
        max={b.cap}
        step={10}
        value={b.c.ft}
        onChange={(ev) => b.set({ ft: Math.min(b.cap, Number(ev.target.value)) })}
        className="h-1.5 w-full cursor-pointer accent-[#1b2a52]"
      />
      <span className="flex justify-between text-[13px] tabular-nums text-[#8f94a1]">
        <span>{ft(0)}</span>
        <span>{ft(b.cap)}</span>
      </span>
    </div>
  )
}

/** a quiet two- or three-way switch, text only */
function Seg<T extends string>({ value, options, onChange }: { value: T; options: { k: T; label: string }[]; onChange: (k: T) => void }) {
  return (
    <div className="flex gap-1 rounded-[12px] bg-[#f3f5f9] p-1">
      {options.map((o) => (
        <button
          key={o.k}
          type="button"
          aria-pressed={value === o.k}
          onClick={() => onChange(o.k)}
          className={cn('flex-1 rounded-[9px] px-3 py-2 text-[14px] font-medium transition-[background-color,box-shadow]', value === o.k ? 'bg-white text-[#1b2a52] shadow-[0_1px_3px_rgba(16,24,40,0.1)]' : 'text-[#5b5f6e] hover:bg-white/60')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** the three ways, as cards in a row with the picture beside the words */
function KindCards({ b }: { b: B }) {
  return (
    <div role="radiogroup" aria-label="Ways to expand" className="grid grid-cols-1 gap-3 @min-[640px]:grid-cols-3">
      {KINDS.map((k) => {
        const on = b.kind === k.k
        const item = b.items.find((i) => i.kind === k.k)
        return (
          <button
            key={k.k}
            role="radio"
            aria-checked={on}
            onClick={() => b.setKind(k.k)}
            className={cn(
              'group relative flex items-center gap-4 rounded-[20px] border py-4 pl-3 pr-5 text-left transition-[border-color,background-color,box-shadow] duration-200',
              on ? 'border-[#3e62b6] bg-[#f3f6fd] shadow-[inset_0_0_0_1px_#3e62b6]' : 'border-[#e3e7ef] bg-white hover:border-[#b9c1d0] hover:bg-[#fafbfd]',
            )}
          >
            <img src={ICON[k.k]} alt="" className="-my-3 size-[104px] shrink-0 object-contain transition-transform duration-300 group-hover:scale-[1.04]" />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className={cn('text-[16px] text-[#1b2a52]', on ? 'font-semibold' : 'font-medium')}>{k.title}</span>
              <span className="text-[14px] leading-5 text-[#5b5f6e]">{k.line}</span>
              {/* what this way adds to the plan, once it has rooms */}
              <span className={cn('flex items-center gap-1 pt-1 text-[13px] font-medium tabular-nums', item ? 'text-[var(--green)]' : 'text-[#a3a8b4]')}>
                {item ? (
                  <>
                    <Check className="size-3.5" strokeWidth={2.5} /> +{ft(item.ft)} in your plan
                  </>
                ) : (
                  'Not in your plan'
                )}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** the whole plan in one sheet: the space it adds, the share of the zoning limit, the cost line by line, and the gain */
function Sheet({ b }: { b: B }) {
  const items = b.items
  const added = items.reduce((s, i) => s + i.ft, 0)
  const area = items.filter((i) => kindOf(i.kind).addsArea).reduce((s, i) => s + i.ft, 0)
  const cost = items.reduce((s, i) => s + i.cost, 0)
  const value = items.reduce((s, i) => s + i.value, 0)
  const rule = 'border-t border-[#e3e7ef] pt-5'
  return (
    <div className="flex flex-col gap-5 rounded-[20px] bg-[#f3f5f9] p-6">
      <span className="text-[16px] font-semibold text-[#1b2a52]">Your plan</span>
      <div className="flex flex-col gap-1">
        <span className="text-[14px] text-[#5b5f6e]">Added living space</span>
        <span className="text-[32px] font-light leading-9 tracking-[-0.01em] tabular-nums text-[var(--ink)]">+{ft(added)}</span>
        <span className="text-[13px] tabular-nums text-[#5b5f6e]">
          Home size {ft(NOW_FT)} → {ft(NOW_FT + added)}
        </span>
      </div>
      <div className={cn('flex flex-col gap-2', rule)}>
        <span className="text-[14px] font-medium text-[#1b2a52]">Overall expansion limit</span>
        <span className="h-2 overflow-hidden rounded-full bg-[#e3e7ef]">
          <span className="block h-full rounded-full bg-[#1b2a52] transition-[width] duration-500" style={{ width: `${Math.min(100, (area / ROOM_LEFT) * 100)}%` }} />
        </span>
        <span className="flex flex-col text-[13px] tabular-nums">
          <span className="text-[#1b2a52]">
            {area.toLocaleString('en-US')} of {ft(ROOM_LEFT)} used
          </span>
          <span className="text-[#5b5f6e]">{ft(Math.max(0, ROOM_LEFT - area))} remaining overall</span>
        </span>
      </div>
      <div className={cn('flex flex-col gap-3', rule)}>
        <span className="flex flex-col gap-1">
          <span className="text-[14px] text-[#5b5f6e]">Est. build cost</span>
          <span className="text-[32px] font-light leading-9 tracking-[-0.01em] tabular-nums text-[var(--ink)]">{money(cost)}</span>
        </span>
        {items.length ? (
          <span className="flex flex-col gap-2.5">
            {items.map((i) => (
              <span key={i.kind} className="flex items-baseline justify-between gap-3 text-[13px] leading-[18px]">
                <span className="flex flex-col">
                  <span className="font-medium text-[#1b2a52]">{kindOf(i.kind).title}</span>
                  <span className="tabular-nums text-[#5b5f6e]">
                    {ft(i.ft)} × ${Math.round(i.cost / i.ft).toLocaleString('en-US')}/ft²
                  </span>
                </span>
                <span className="tabular-nums text-[#3d4256]">{money(i.cost)}</span>
              </span>
            ))}
          </span>
        ) : (
          <span className="text-[13px] text-[#8f94a1]">Set a size for any of the three ways to build your plan.</span>
        )}
      </div>
      <div className={cn('flex flex-col gap-2 text-[14px]', rule)}>
        <span className="flex items-baseline justify-between gap-3">
          <span className="text-[#5b5f6e]">Est. added value</span>
          <span className="font-semibold tabular-nums text-[#1b2a52]">{signed(value)}</span>
        </span>
        <span className="flex items-baseline justify-between gap-3">
          <span className="font-medium text-[#1b2a52]">Est. net value gain</span>
          <span className="text-[18px] font-semibold tabular-nums text-[var(--green)]">{signed(value - cost)}</span>
        </span>
      </div>
      <a
        href="#equity"
        className={cn('mt-auto flex h-12 items-center justify-center gap-2 rounded-[12px] text-[15px] font-medium transition-colors', items.length ? 'bg-[#1b2a52] text-white hover:bg-[#2a3c6b]' : 'pointer-events-none bg-[#c9d0dc] text-white')}
      >
        See your finances <ArrowDown className="size-4" />
      </a>
      <p className="text-[12px] leading-[18px] text-[#8f94a1]">Estimated from building costs and larger homes that sold nearby. Final figures come with your design.</p>
    </div>
  )
}

export function ExpansionPlanner({ aside }: { aside?: ReactNode }) {
  const b = useBuilder()
  const { c, info } = b
  const e = estimate(c)
  return (
    <div className="flex flex-col gap-4">
      <KindCards b={b} />
      <div className="mt-4 grid grid-cols-1 gap-4 @min-[880px]:grid-cols-[minmax(0,1fr)_340px] @min-[880px]:items-start">
        {/* shape the chosen way: how big, and which finish */}
        <div className="flex flex-col gap-9 @min-[880px]:pr-6">
          <div className="flex flex-col gap-4">
            <span className="flex flex-col gap-1">
              <span className="text-[15px] font-semibold text-[#1b2a52]">How much space would you add?</span>
              <span className="text-[13px] text-[#8f94a1]">
                {info.addsArea ? 'Building outward and upward share what the zoning allows.' : 'A garage, attic or basement turned into living space. It uses none of the zoning limit.'}
              </span>
            </span>
            <span className="flex items-baseline gap-1">
              <span className={cn('text-[40px] font-light leading-[44px] tracking-[-0.01em] tabular-nums', c.ft ? 'text-[var(--ink)]' : 'text-[#a3a8b4]')}>
                {c.ft ? '+' : ''}
                {c.ft.toLocaleString('en-US')}
              </span>
              <span className="text-[18px]">ft²</span>
            </span>
            <SizeSlider b={b} />
          </div>
          <div className="flex flex-col gap-3">
            <span className="text-[15px] font-semibold text-[#1b2a52]">Finish</span>
            <Seg value={c.finish} options={(['standard', 'premium'] as Finish[]).map((f) => ({ k: f, label: FINISH[f].label }))} onChange={(f) => b.set({ finish: f })} />
            <span className="text-[13px] text-[#8f94a1]">{FINISH[c.finish].note}</span>
          </div>
          {/* what this way adds on its own */}
          <div className="grid grid-cols-3 gap-4 border-t border-[#e3e7ef] pt-6">
            {(
              [
                ['Build cost', c.ft ? money(e.cost) : '—', 'text-[var(--ink)]'],
                ['Added value', c.ft ? signed(e.value) : '—', 'text-[var(--ink)]'],
                ['Net gain', c.ft ? signed(e.net) : '—', c.ft ? 'text-[var(--green)]' : 'text-[var(--ink)]'],
              ] as [string, string, string][]
            ).map(([label, v, tone]) => (
              <span key={label} className="flex flex-col gap-0.5">
                <span className="text-[13px] text-[#5b5f6e]">{label}</span>
                <span className={cn('text-[20px] font-medium tabular-nums', tone)}>{v}</span>
              </span>
            ))}
          </div>
        </div>
        <Sheet b={b} />
      </div>
      {aside}
    </div>
  )
}
