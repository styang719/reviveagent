import { ArrowDown, Check, Minus, Plus, X } from 'lucide-react'
import { type ReactNode, useContext, useState } from 'react'
import { ExpansionPlan, KINDS, NOW_FT, ROOMS, ROOM_LEFT, estimate, kindOf, roomsText, totals, type Choice, type Finish, type Kind, type RoomKey } from '@/data/expansion'
import { cn } from '@/lib/utils'
import iconConvert from '@/assets/expand/convert.png'
import iconOut from '@/assets/expand/out.png'
import iconUp from '@/assets/expand/up.png'

// The expand page's calculator: pick one of three ways to add space (small cards with an icon), shape it in the
// middle, and read its cost and value in the sheet beside it; then add it to the plan. The plan can hold several,
// and Home finances below sells the home with all of them.

const money = (n: number) => (Math.abs(n) >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3).toLocaleString('en-US')}K`)
const signed = (n: number) => `${n >= 0 ? '+' : '−'}${money(Math.abs(n))}`
const ft = (n: number) => `${n.toLocaleString('en-US')} ft²`
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const MIN_FT = 100
const FINISH: Record<Finish, { label: string; note: string }> = {
  standard: { label: 'Standard', note: 'Quality builder-grade finishes' },
  premium: { label: 'Premium', note: 'Designer finishes that add more value' },
}

/** the cap on size: the space itself, and for outward or upward what the zoning still allows */
function capFor(kind: Kind, sub: string, used: number) {
  const info = kindOf(kind)
  const s = info.subs.find((x) => x.k === sub) ?? info.subs[0]
  return info.addsArea ? Math.min(s.max, ROOM_LEFT - used) : s.max
}
const sumFt = (rooms: RoomKey[]) => rooms.reduce((s, r) => s + ROOMS[r].ft, 0)

/** the builder's state and the figures it shows, shared by the three layouts */
function useBuilder() {
  const plan = useContext(ExpansionPlan)!
  const used = totals(plan.items).area
  const startFor = (kind: Kind): Choice => {
    const info = kindOf(kind)
    const sub = info.subs[0].k
    return { kind, sub, rooms: info.start, ft: clamp(info.addsArea ? sumFt(info.start) : info.subs[0].max, MIN_FT, Math.max(MIN_FT, capFor(kind, sub, used))), finish: 'standard' }
  }
  const [c, setC] = useState<Choice>(() => startFor('out'))
  // once added, the result keeps showing what was added until the next change
  const [added, setAdded] = useState<{ size: number; e: ReturnType<typeof estimate>; from: number } | null>(null)
  const info = kindOf(c.kind)
  const cap = Math.max(MIN_FT, capFor(c.kind, c.sub, used))
  const full = capFor(c.kind, c.sub, used) < MIN_FT
  const size = clamp(c.ft, MIN_FT, cap)
  const live = { size, e: estimate({ ...c, ft: size }), from: NOW_FT + totals(plan.items).ft }
  const set = (p: Partial<Choice>) => {
    setAdded(null)
    setC((o) => ({ ...o, ...p }))
  }
  // picking rooms sizes the space to fit them; the size can still be changed after
  const setRooms = (rooms: RoomKey[]) => set({ rooms, ft: rooms.length && info.addsArea ? clamp(sumFt(rooms), MIN_FT, cap) : c.ft })
  const toggleRoom = (r: RoomKey) => setRooms(c.rooms.includes(r) ? c.rooms.filter((x) => x !== r) : [...c.rooms, r])
  const step = (r: RoomKey, d: 1 | -1) => {
    if (d > 0) return setRooms([...c.rooms, r])
    const i = c.rooms.lastIndexOf(r)
    if (i >= 0) setRooms(c.rooms.filter((_, j) => j !== i))
  }
  const setSub = (sub: string) => set({ sub, ft: sub === 'full' ? Math.max(MIN_FT, capFor(c.kind, sub, used)) : info.addsArea ? c.ft : info.subs.find((s) => s.k === sub)!.max })
  const pick = (k: Kind) => {
    setAdded(null)
    setC(startFor(k))
  }
  const add = () => {
    plan.add({ ...c, ft: size })
    setAdded(live)
  }
  return { plan, used, c, info, cap, full, size, live, shown: added ?? live, added: !!added, set, setRooms, toggleRoom, step, setSub, pick, add }
}
type B = ReturnType<typeof useBuilder>

/** the main action, in the design system's button shape */
function AddButton({ b, className }: { b: B; className?: string }) {
  return (
    <button
      onClick={b.add}
      disabled={b.full || b.added}
      className={cn(
        'flex h-12 items-center justify-center gap-2 rounded-[12px] px-6 text-[15px] font-medium transition-colors',
        b.added ? 'bg-[#e4f3f0] text-[#0b6b5f]' : 'bg-[#1b2a52] text-white hover:bg-[#2a3c6b] disabled:bg-[#c9d0dc]',
        className,
      )}
    >
      {b.added ? (
        <>
          <Check className="size-4" strokeWidth={2.5} /> Added to your plan
        </>
      ) : b.full ? (
        'No floor area left'
      ) : (
        'Add to plan'
      )}
    </button>
  )
}
const fullNote = `Your plan already uses all ${ft(ROOM_LEFT)} the zoning allows. Convert a garage, attic or basement, or remove an idea from your plan.`

/** the size as a slider with its range, inside a menu or on the page */
function SizeSlider({ b }: { b: B }) {
  return (
    <div className="flex flex-col gap-2">
      <input
        type="range"
        aria-label="Added floor area"
        min={MIN_FT}
        max={b.cap}
        step={10}
        value={b.size}
        disabled={b.full}
        onChange={(ev) => b.set({ ft: Number(ev.target.value) })}
        className="h-1.5 w-full cursor-pointer accent-[#1b2a52] disabled:cursor-not-allowed"
      />
      <span className="flex justify-between text-[13px] tabular-nums text-[#8f94a1]">
        <span>{ft(MIN_FT)}</span>
        <span>{ft(b.cap)}</span>
      </span>
    </div>
  )
}

/* ------------------------------------------------------------------ 2: steppers and a statement */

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


/* ------------------------------------------------------------------ the three ways, as small cards with an icon */

/** the three ways' glass house icons */
const ICON: Record<Kind, string> = { out: iconOut, up: iconUp, convert: iconConvert }

// how a card shows it is chosen, while we compare (VITE_CARD_SEL): 1 a light blue fill with a check badge, 2 a blue ring
// with a soft lift (the others' icons a little muted), 3 a radio in the corner over a soft blue wash
const SEL = Number(import.meta.env.VITE_CARD_SEL ?? 1)
// VITE_CARD_TOP: the cards in a row above the choices, picture beside the words, instead of a column on the left
const TOP = import.meta.env.VITE_CARD_TOP === '1'
const CARD_SEL: Record<number, { on: string; off: string }> = {
  1: { on: 'border-[#3e62b6] bg-[#f3f6fd]', off: 'border-[#e3e7ef] bg-white hover:border-[#b9c1d0] hover:bg-[#fafbfd]' },
  2: {
    on: 'border-[#3e62b6] bg-white shadow-[0_0_0_1px_#3e62b6,0_10px_28px_rgba(62,98,182,0.16)]',
    off: 'border-[#e3e7ef] bg-white hover:border-[#c9d0dc] hover:shadow-[0_6px_20px_rgba(16,24,40,0.07)]',
  },
  3: { on: 'border-[#9fb3e3] bg-[linear-gradient(160deg,#eaf0fd_0%,#ffffff_70%)]', off: 'border-[#e3e7ef] bg-white hover:border-[#c9d0dc] hover:bg-[#fafbfd]' },
}

function KindCards({ b }: { b: B }) {
  const count = (k: Kind) => b.plan.items.filter((i) => i.kind === k).length
  return (
    <div role="radiogroup" aria-label="Ways to expand" className={cn('grid grid-cols-1 gap-3 @min-[640px]:grid-cols-3', !TOP && '@min-[960px]:flex @min-[960px]:h-full @min-[960px]:flex-col @min-[960px]:justify-between')}>
      {KINDS.map((k) => {
        const on = b.c.kind === k.k
        const n = count(k.k)
        return (
          <button
            key={k.k}
            role="radio"
            aria-checked={on}
            onClick={() => b.pick(k.k)}
            className={cn(
              'group relative flex rounded-[20px] border text-left transition-[border-color,background-color,box-shadow] duration-200',
              TOP ? 'items-center gap-4 py-4 pl-3 pr-10' : 'aspect-square flex-col gap-2 p-5',
              CARD_SEL[SEL][on ? 'on' : 'off'],
            )}
          >
            {/* the chosen mark: a check badge (1), none beyond the ring (2), or a radio (3) */}
            {SEL === 1 && on && (
              <span className={cn('absolute right-4 grid size-6 place-items-center rounded-full bg-[#3e62b6] text-white', TOP ? 'top-1/2 -translate-y-1/2' : 'top-4')}>
                <Check className="size-3.5" strokeWidth={3} />
              </span>
            )}
            {SEL === 3 && (
              <span className={cn('absolute right-4 grid size-5 place-items-center rounded-full border-[1.5px] bg-white transition-colors', TOP ? 'top-1/2 -translate-y-1/2' : 'top-4', on ? 'border-[#3e62b6]' : 'border-[#c9d0dc] group-hover:border-[#8f94a1]')}>
                <span className={cn('size-2.5 rounded-full bg-[#3e62b6] transition-transform duration-200', on ? 'scale-100' : 'scale-0')} />
              </span>
            )}
            <img
              src={ICON[k.k]}
              alt=""
              className={cn(
                'shrink-0 object-contain transition-[transform,filter,opacity] duration-300 group-hover:scale-[1.04]',
                TOP ? '-my-3 size-[104px]' : '-my-3 -ml-3 size-[150px]',
                SEL === 2 && !on && 'opacity-75 saturate-[0.6] group-hover:opacity-100 group-hover:saturate-100',
              )}
            />
            <span className={cn('flex min-w-0 flex-col gap-0.5', !TOP && 'mt-auto')}>
              <span className={cn('text-[16px] text-[#1b2a52]', on ? 'font-semibold' : 'font-medium')}>{k.title}</span>
              <span className="text-[14px] leading-5 text-[#5b5f6e]">{k.line}</span>
              {n > 0 && (
                <span className="flex items-center gap-1 pt-1 text-[13px] font-medium text-[var(--green)]">
                  <Check className="size-3.5" strokeWidth={2.5} /> {n === 1 ? 'In your plan' : `${n} in your plan`}
                </span>
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** the cost and value, read like a statement in a sheet beside the choices */
function Sheet({ b }: { b: B }) {
  const { c, shown } = b
  const count = (r: RoomKey) => c.rooms.filter((x) => x === r).length
  // each room's share of the build, in proportion to its size
  const lines = [...new Set(c.rooms)].map((r) => {
    const share = (ROOMS[r].ft * count(r)) / Math.max(1, sumFt(c.rooms))
    const size = Math.round(shown.size * share)
    return { r, n: count(r), ft: size, cost: estimate({ ...c, rooms: [r], ft: size }).cost }
  })
  const row = 'flex items-baseline justify-between gap-4'
  return (
    <div className="flex flex-col gap-5 rounded-[20px] bg-[#f3f5f9] p-6">
      <span className="text-[16px] font-semibold text-[#1b2a52]">Your estimate</span>
      {b.full && !b.added ? (
        <p className="text-[15px] leading-6 text-[#5b5f6e]">{fullNote}</p>
      ) : (
        <>
          <div className="flex flex-col gap-2.5 text-[14px]">
            <span className="text-[13px] font-medium text-[#8f94a1]">Build cost</span>
            {lines.map((l) => (
              <span key={l.r} className={row}>
                <span className="text-[#5b5f6e]">
                  {l.n > 1 ? `${l.n} × ` : ''}
                  {ROOMS[l.r].label} · {ft(l.ft)}
                </span>
                <span className="tabular-nums text-[#3d4256]">{money(l.cost)}</span>
              </span>
            ))}
            <span className={cn(row, 'border-t border-[#e3e7ef] pt-2.5')}>
              <span className="font-medium text-[#1b2a52]">Est. build cost</span>
              <span className="font-semibold tabular-nums text-[#1b2a52]">{money(shown.e.cost)}</span>
            </span>
            <span className={row}>
              <span className="font-medium text-[#1b2a52]">Est. added value</span>
              <span className="font-semibold tabular-nums text-[var(--green)]">{signed(shown.e.value)}</span>
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-[14px] bg-white px-5 py-4">
            <span className="text-[14px] text-[#5b5f6e]">Est. net value gain</span>
            <span className="text-[28px] font-semibold leading-9 tabular-nums text-[var(--green)]">{signed(shown.e.net)}</span>
            <span className="text-[13px] tabular-nums text-[#8f94a1]">
              Home grows from {ft(shown.from)} to {ft(shown.from + shown.size)}
            </span>
          </div>
        </>
      )}
      <AddButton b={b} className="mt-auto" />
      <p className="text-[12px] leading-[18px] text-[#8f94a1]">Estimated from building costs and larger homes that sold nearby. Final figures come with your design.</p>
    </div>
  )
}

function LookCards({ b }: { b: B }) {
  const { c, info } = b
  const count = (r: RoomKey) => c.rooms.filter((x) => x === r).length
  return (
    <div className={cn('grid grid-cols-1 gap-4', TOP ? '@min-[880px]:grid-cols-[minmax(0,1fr)_340px]' : '@min-[960px]:grid-cols-[261px_minmax(0,1fr)_300px]')}>
      <div className={cn(TOP && '@min-[880px]:col-span-2')}>
        <KindCards b={b} />
      </div>

      {/* shape it */}
      <div className="flex flex-col gap-7 rounded-[20px] border border-[#e3e7ef] bg-white p-6 @min-[720px]:p-7">
        <div className="flex flex-col gap-3">
          <span className="text-[15px] font-semibold text-[#1b2a52]">{info.ask}</span>
          <Seg value={c.sub} options={info.subs.map((s) => ({ k: s.k, label: s.label }))} onChange={b.setSub} />
          <span className="text-[13px] text-[#8f94a1]">{info.subs.find((s) => s.k === c.sub)!.note}</span>
        </div>
        <div className="flex flex-col">
          <span className="pb-1 text-[15px] font-semibold text-[#1b2a52]">Rooms</span>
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
            <span className="text-[15px] font-medium tabular-nums text-[#1b2a52]">{ft(b.size)}</span>
          </span>
          <SizeSlider b={b} />
          <span className="text-[13px] text-[#8f94a1]">{info.addsArea ? `${ft(Math.max(0, ROOM_LEFT - b.used))} left under zoning` : 'Inside the home, so it uses no extra floor area'}</span>
        </div>
        <div className="flex flex-col gap-3">
          <span className="text-[15px] font-semibold text-[#1b2a52]">Finish</span>
          <Seg value={c.finish} options={(['standard', 'premium'] as Finish[]).map((f) => ({ k: f, label: FINISH[f].label }))} onChange={(f) => b.set({ finish: f })} />
          <span className="text-[13px] text-[#8f94a1]">{FINISH[c.finish].note}</span>
        </div>
      </div>

      <Sheet b={b} />
    </div>
  )
}

/* ------------------------------------------------------------------ the plan */

export function ExpansionPlanner({ aside }: { aside?: ReactNode }) {
  const b = useBuilder()
  return (
    <div className="flex flex-col gap-4">
      <LookCards b={b} />
      {/* the plan so far, with the help panel beside it */}
      <div className="grid grid-cols-1 gap-4 @min-[880px]:grid-cols-[minmax(0,1fr)_340px] @min-[880px]:items-start">
        <PlanList />
        {aside}
      </div>
    </div>
  )
}

/** what is in the plan so far, read like a statement, with its totals */
function PlanList() {
  const plan = useContext(ExpansionPlan)!
  const t = totals(plan.items)
  return (
    <div className="flex flex-col rounded-[20px] border border-[#e3e7ef] bg-white p-6 @min-[720px]:p-8">
      <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="text-[18px] font-medium text-[#1b2a52]">Your expansion plan</span>
        {plan.items.length > 0 && (
          <span className="text-[14px] tabular-nums text-[#5b5f6e]">
            {ft(t.area)} of {ft(ROOM_LEFT)} allowed in use
          </span>
        )}
      </span>
      {!plan.items.length ? (
        <p className="mt-2 max-w-[520px] text-[15px] leading-6 text-[#5b5f6e]">Nothing added yet. Shape an idea above and add it. You can combine several, and Home finances below follows your plan.</p>
      ) : (
        <>
          <ul className="mt-4 flex flex-col">
            {plan.items.map((i) => {
              const info = kindOf(i.kind)
              const sub = info.subs.find((s) => s.k === i.sub)!
              return (
                <li key={i.id} className="flex items-center gap-4 border-t border-[#eef1f6] py-4">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[15px] font-medium text-[#1b2a52]">{(roomsText(i.rooms, true) || 'living space').replace(/^./, (x) => x.toUpperCase())}</span>
                    <span className="text-[13px] text-[#5b5f6e]">
                      {info.title} · {sub.label} · {ft(i.ft)} · {FINISH[i.finish].label}
                    </span>
                  </span>
                  <span className="flex flex-col items-end text-[14px] tabular-nums">
                    <span className="font-medium text-[var(--green)]">{signed(i.value - i.cost)}</span>
                    <span className="text-[13px] text-[#8f94a1]">{money(i.cost)} to build</span>
                  </span>
                  <button aria-label="Remove from plan" onClick={() => plan.remove(i.id)} className="grid size-8 shrink-0 place-items-center rounded-full text-[#a3a8b4] transition-colors hover:bg-[#f3f5f9] hover:text-[#1b2a52]">
                    <X className="size-4" />
                  </button>
                </li>
              )
            })}
          </ul>
          <div className="mt-auto flex flex-wrap items-end justify-between gap-6 border-t border-[#e3e7ef] pt-5">
            <span className="flex gap-8">
              {(
                [
                  ['Build cost', money(t.cost), 'text-[var(--ink)]'],
                  ['Added value', signed(t.value), 'text-[var(--ink)]'],
                  ['Net gain', signed(t.net), 'text-[var(--green)]'],
                ] as [string, string, string][]
              ).map(([label, v, tone]) => (
                <span key={label} className="flex flex-col gap-0.5">
                  <span className={cn('text-[22px] font-light tabular-nums', tone)}>{v}</span>
                  <span className="text-[13px] text-[#5b5f6e]">{label}</span>
                </span>
              ))}
            </span>
            <a href="#equity" className="group flex items-center gap-1.5 text-[15px] font-medium text-[var(--blue)]">
              See your finances <ArrowDown className="size-4 transition-transform group-hover:translate-y-0.5" />
            </a>
          </div>
        </>
      )}
    </div>
  )
}
