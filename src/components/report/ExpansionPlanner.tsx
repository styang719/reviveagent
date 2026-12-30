import { ArrowDown, Check, Minus, Plus } from 'lucide-react'
import { type ReactNode, useContext, useEffect, useState } from 'react'
import { ExpansionPlan, KINDS, NOW_FT, ROOMS, ROOM_LEFT, estimate, kindOf, type Choice, type Finish, type Kind, type PlanItem, type RoomKey } from '@/data/expansion'
import { cn } from '@/lib/utils'
import iconConvert from '@/assets/expand/convert.png'
import iconOut from '@/assets/expand/out.png'
import iconUp from '@/assets/expand/up.png'

// The expand page's calculator. Each of the three ways to add space keeps its own set-up: pick a card to shape it,
// and adding rooms puts it in the plan. The sheet on the right adds up every way in the plan, and Home finances
// below sells the home with all of them.

const money = (n: number) => (Math.abs(n) >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3).toLocaleString('en-US')}K`)
const signed = (n: number) => `${n >= 0 ? '+' : '−'}${money(Math.abs(n))}`
const ft = (n: number) => `${n.toLocaleString('en-US')} ft²`
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const MIN_FT = 100
const FINISH: Record<Finish, { label: string; note: string }> = {
  standard: { label: 'Standard', note: 'Quality builder-grade finishes' },
  premium: { label: 'Premium', note: 'Designer finishes that add more value' },
}
const ICON: Record<Kind, string> = { out: iconOut, up: iconUp, convert: iconConvert }
const sumFt = (rooms: RoomKey[]) => rooms.reduce((s, r) => s + ROOMS[r].ft, 0)
const subOf = (c: Choice) => kindOf(c.kind).subs.find((s) => s.k === c.sub) ?? kindOf(c.kind).subs[0]

/** the three ways' set-ups, and the plan they make: every way with at least one room */
function useBuilder() {
  const plan = useContext(ExpansionPlan)!
  const [drafts, setDrafts] = useState<Record<Kind, Choice>>(() => {
    const d = {} as Record<Kind, Choice>
    for (const k of KINDS) d[k.k] = { kind: k.k, sub: k.subs[0].k, rooms: k.k === 'out' ? k.start : [], ft: k.addsArea ? (k.k === 'out' ? sumFt(k.start) : MIN_FT) : k.subs[0].max, finish: 'standard' }
    return d
  })
  const [kind, setKind] = useState<Kind>('out')
  const inPlan = (k: Kind) => drafts[k].rooms.length > 0
  // the floor area the zoning still allows a way: what is left after the other outward or upward ways in the plan
  const capFor = (c: Choice) => {
    const info = kindOf(c.kind)
    if (!info.addsArea) return subOf(c).max
    const others = KINDS.filter((k) => k.k !== c.kind && k.addsArea && inPlan(k.k)).reduce((s, k) => s + drafts[k.k].ft, 0)
    return Math.max(MIN_FT, Math.min(subOf(c).max, ROOM_LEFT - others))
  }
  const sized = (c: Choice): Choice => ({ ...c, ft: clamp(c.ft, MIN_FT, capFor(c)) })
  const items: PlanItem[] = KINDS.filter((k) => inPlan(k.k)).map((k, i) => {
    const c = sized(drafts[k.k])
    return { ...c, ...estimate(c), id: i + 1 }
  })
  // the plan feeds Home finances below
  const key = JSON.stringify(items)
  useEffect(() => {
    plan.replace(items)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const c = sized(drafts[kind])
  const info = kindOf(kind)
  const cap = capFor(drafts[kind])
  const set = (p: Partial<Choice>) => setDrafts((d) => ({ ...d, [kind]: { ...d[kind], ...p } }))
  // adding a room sizes the space to fit the rooms; the size can still be changed after
  const setRooms = (rooms: RoomKey[]) => set({ rooms, ft: rooms.length && info.addsArea ? clamp(sumFt(rooms), MIN_FT, cap) : c.ft })
  const step = (r: RoomKey, d: 1 | -1) => {
    if (d > 0) return setRooms([...c.rooms, r])
    const i = c.rooms.lastIndexOf(r)
    if (i >= 0) setRooms(c.rooms.filter((_, j) => j !== i))
  }
  const setSub = (sub: string) => {
    const s = info.subs.find((x) => x.k === sub)!
    set({ sub, ft: sub === 'full' ? s.max : info.addsArea ? c.ft : s.max })
  }
  return { drafts, items, kind, setKind, inPlan, c, info, cap, set, step, setSub, sized }
}
type B = ReturnType<typeof useBuilder>

/** the size as a slider with its range */
function SizeSlider({ b }: { b: B }) {
  return (
    <div className="flex flex-col gap-2">
      <input
        type="range"
        aria-label="Added floor area"
        min={MIN_FT}
        max={b.cap}
        step={10}
        value={b.c.ft}
        onChange={(ev) => b.set({ ft: Number(ev.target.value) })}
        className="h-1.5 w-full cursor-pointer accent-[#1b2a52]"
      />
      <span className="flex justify-between text-[13px] tabular-nums text-[#8f94a1]">
        <span>{ft(MIN_FT)}</span>
        <span>{ft(b.cap)}</span>
      </span>
    </div>
  )
}

function Stepper({ n, onMinus, onPlus, label }: { n: number; onMinus: () => void; onPlus: () => void; label: string }) {
  const btn = 'grid size-8 place-items-center rounded-full border border-[#d5dae3] text-[#1b2a52] transition-colors hover:border-[#1b2a52] disabled:border-[#eef1f6] disabled:text-[#c9d0dc]'
  return (
    <span className="flex items-center gap-3">
      <button type="button" aria-label={`One fewer ${label}`} onClick={onMinus} disabled={n === 0} className={btn}>
        <Minus className="size-3.5" strokeWidth={2.25} />
      </button>
      <span className={cn('w-4 text-center text-[16px] font-medium tabular-nums', n ? 'text-[#1b2a52]' : 'text-[#a3a8b4]')}>{n}</span>
      <button type="button" aria-label={`One more ${label}`} onClick={onPlus} className={btn}>
        <Plus className="size-3.5" strokeWidth={2.25} />
      </button>
    </span>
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
                  <span className="font-medium text-[#1b2a52]">{subOf(i).label}</span>
                  <span className="tabular-nums text-[#5b5f6e]">
                    {ft(i.ft)} × ${Math.round(i.cost / i.ft).toLocaleString('en-US')}/ft²
                  </span>
                </span>
                <span className="tabular-nums text-[#3d4256]">{money(i.cost)}</span>
              </span>
            ))}
          </span>
        ) : (
          <span className="text-[13px] text-[#8f94a1]">Add rooms to any of the three ways to build your plan.</span>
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
  const count = (r: RoomKey) => c.rooms.filter((x) => x === r).length
  return (
    <div className="flex flex-col gap-4">
      <KindCards b={b} />
      <div className="grid grid-cols-1 gap-4 @min-[880px]:grid-cols-[minmax(0,1fr)_340px]">
        {/* shape the chosen way */}
        <div className="flex flex-col gap-7 pt-4 @min-[880px]:pr-6">
          <div className="flex flex-col gap-3">
            <span className="text-[15px] font-semibold text-[#1b2a52]">{info.ask}</span>
            <Seg value={c.sub} options={info.subs.map((s) => ({ k: s.k, label: s.label }))} onChange={b.setSub} />
            <span className="text-[13px] text-[#8f94a1]">{subOf(c).note}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[15px] font-semibold text-[#1b2a52]">Rooms</span>
            <span className="pb-1 text-[13px] text-[#8f94a1]">Add rooms to put {info.title.toLowerCase()} in your plan</span>
            {/* room for six rows whichever way is picked, so the calculator keeps its height when switching */}
            <div className="flex min-h-[318px] flex-col">
              {info.rooms.map((r) => (
                <div key={r} className="flex items-center justify-between gap-4 border-b border-[#eef1f6] py-2.5 last:border-b-0">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-[15px] text-[var(--ink)]">{ROOMS[r].label}</span>
                    <span className="text-[13px] tabular-nums text-[#8f94a1]">~{ft(ROOMS[r].ft)}</span>
                  </span>
                  <Stepper n={count(r)} label={ROOMS[r].label.toLowerCase()} onMinus={() => b.step(r, -1)} onPlus={() => b.step(r, 1)} />
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <span className="flex items-baseline justify-between gap-3">
              <span className="text-[15px] font-semibold text-[#1b2a52]">Total size</span>
              <span className="text-[15px] font-medium tabular-nums text-[#1b2a52]">{ft(c.ft)}</span>
            </span>
            <SizeSlider b={b} />
            <span className="text-[13px] text-[#8f94a1]">{info.addsArea ? 'Outward and upward additions share the zoning limit' : 'Inside the home, so it uses none of the zoning limit'}</span>
          </div>
          <div className="flex flex-col gap-3">
            <span className="text-[15px] font-semibold text-[#1b2a52]">Finish</span>
            <Seg value={c.finish} options={(['standard', 'premium'] as Finish[]).map((f) => ({ k: f, label: FINISH[f].label }))} onChange={(f) => b.set({ finish: f })} />
            <span className="text-[13px] text-[#8f94a1]">{FINISH[c.finish].note}</span>
          </div>
        </div>
        <Sheet b={b} />
      </div>
      {aside}
    </div>
  )
}
