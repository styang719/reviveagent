import { ArrowDown, Check, ChevronDown, Minus, Plus, X } from 'lucide-react'
import { type ReactNode, useContext, useEffect, useRef, useState } from 'react'
import { ExpansionPlan, KINDS, NOW_FT, ROOMS, ROOM_LEFT, estimate, kindOf, roomsText, totals, type Choice, type Finish, type Kind, type RoomKey } from '@/data/expansion'
import { cn } from '@/lib/utils'

// The expand page's calculator: pick a way to add space, shape it, read what it costs and adds, and add it to the
// plan. Three ways of laying it out while we compare (VITE_EXP_LOOK):
//   1 a sentence to complete, each choice an underlined word, and the result written out as a sum
//   2 a quiet list of the three ways, rooms counted with steppers, and the estimate as an itemised statement
//   3 text tabs, a bar of the floor area the zoning allows, compact selects, and the result as three large figures
const LOOK = Number(import.meta.env.VITE_EXP_LOOK ?? 1)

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

/** a floating menu under its trigger that closes on a click outside or Escape */
function usePop() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', down)
      document.removeEventListener('keydown', key)
    }
  }, [open])
  return { open, setOpen, ref }
}
const POP = 'absolute left-0 top-full z-40 mt-2 min-w-[260px] rounded-[16px] border border-[#e3e7ef] bg-white p-1.5 text-left text-[15px] font-normal leading-6 tracking-normal text-[var(--ink)] shadow-[0_12px_32px_rgba(16,24,40,0.12)]'

/** one line in a menu: a check when chosen, the label, and a quiet note on the right */
function Opt({ on, onClick, label, note }: { on: boolean; onClick: () => void; label: ReactNode; note?: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={cn('flex w-full items-center gap-3 whitespace-nowrap rounded-[10px] px-3 py-2.5 text-left transition-colors hover:bg-[#f3f5f9]', on && 'bg-[#f0f3fa]')}>
      <span className="grid size-4 shrink-0 place-items-center">{on && <Check className="size-4 text-[#1b2a52]" strokeWidth={2.5} />}</span>
      <span className={cn('flex-1', on && 'font-medium text-[#1b2a52]')}>{label}</span>
      {note && <span className="pl-4 text-[13px] tabular-nums text-[#8f94a1]">{note}</span>}
    </button>
  )
}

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

/* ------------------------------------------------------------------ 1: a sentence to complete */

/** an underlined word in the sentence that opens its choices */
function Word({ label, children }: { label: string; children: (close: () => void) => ReactNode }) {
  const p = usePop()
  return (
    <span ref={p.ref} className="relative inline-block">
      <button
        type="button"
        aria-expanded={p.open}
        onClick={() => p.setOpen(!p.open)}
        className={cn('inline-flex items-baseline gap-1 border-b-2 text-[#3e62b6] transition-colors', p.open ? 'border-[#3e62b6]' : 'border-[#3e62b6]/30 hover:border-[#3e62b6]')}
      >
        {label}
        <ChevronDown className={cn('size-4 self-center transition-transform', p.open && 'rotate-180')} strokeWidth={2.25} />
      </button>
      {p.open && <div className={POP}>{children(() => p.setOpen(false))}</div>}
    </span>
  )
}

function Sentence({ b }: { b: B }) {
  const { c, info } = b
  const sub = info.subs.find((s) => s.k === c.sub)!
  const rooms = roomsText(c.rooms, true) || 'living space'
  const words = {
    rooms: (
      <Word label={rooms}>
        {() => info.rooms.map((r) => <Opt key={r} on={c.rooms.includes(r)} onClick={() => b.toggleRoom(r)} label={ROOMS[r].label} note={`~${ft(ROOMS[r].ft)}`} />)}
      </Word>
    ),
    sub: (
      <Word label={sub.phrase}>
        {(close) =>
          info.subs.map((s) => (
            <Opt
              key={s.k}
              on={c.sub === s.k}
              onClick={() => {
                b.setSub(s.k)
                close()
              }}
              label={s.label}
              note={s.note}
            />
          ))
        }
      </Word>
    ),
    size: (
      <Word label={ft(b.size)}>
        {() => (
          <div className="flex w-[300px] flex-col gap-3 p-3">
            <span className="text-[14px] text-[#5b5f6e]">{info.addsArea ? `${ft(Math.max(0, ROOM_LEFT - b.used))} left under zoning` : 'Inside the home, no extra floor area'}</span>
            <SizeSlider b={b} />
          </div>
        )}
      </Word>
    ),
    finish: (
      <Word label={FINISH[c.finish].label.toLowerCase()}>
        {(close) =>
          (['standard', 'premium'] as Finish[]).map((f) => (
            <Opt
              key={f}
              on={c.finish === f}
              onClick={() => {
                b.set({ finish: f })
                close()
              }}
              label={FINISH[f].label}
              note={FINISH[f].note}
            />
          ))
        }
      </Word>
    ),
  }
  return (
    <p className="max-w-[820px] text-[26px] font-light leading-[48px] tracking-[-0.01em] text-[var(--ink)] @min-[720px]:text-[30px] @min-[720px]:leading-[56px]">
      {info.k === 'convert' ? (
        <>
          Turn {words.sub} into a {words.rooms}, about {words.size}, with {words.finish} finishes.
        </>
      ) : (
        <>
          Add a {words.rooms} {words.sub}, about {words.size}, with {words.finish} finishes.
        </>
      )}
    </p>
  )
}

function LookSentence({ b }: { b: B }) {
  const { shown } = b
  return (
    <div className="flex flex-col gap-10 rounded-[20px] border border-[#e3e7ef] bg-white p-6 @min-[720px]:p-10">
      {/* the three ways, as one quiet segmented control */}
      <div role="radiogroup" aria-label="Ways to expand" className="grid grid-cols-3 gap-1 rounded-[14px] bg-[#f3f5f9] p-1">
        {KINDS.map((k) => {
          const on = b.c.kind === k.k
          return (
            <button
              key={k.k}
              role="radio"
              aria-checked={on}
              onClick={() => b.pick(k.k)}
              className={cn('flex flex-col items-center gap-0.5 rounded-[10px] px-3 py-2.5 text-center transition-[background-color,box-shadow] @min-[720px]:py-3', on ? 'bg-white shadow-[0_1px_3px_rgba(16,24,40,0.1)]' : 'hover:bg-white/60')}
            >
              <span className={cn('text-[15px] font-medium', on ? 'text-[#1b2a52]' : 'text-[#5b5f6e]')}>{k.title}</span>
              <span className="hidden text-[13px] text-[#8f94a1] @min-[720px]:block">{k.line}</span>
            </button>
          )
        })}
      </div>

      <Sentence b={b} />

      {b.full && !b.added ? (
        <p className="text-[15px] leading-6 text-[#5b5f6e]">{fullNote}</p>
      ) : (
        // the result as a sum: what it adds, less what it costs, and what that leaves
        <div className="flex flex-wrap items-end justify-between gap-8 border-t border-[#e3e7ef] pt-8">
          <div className="flex flex-wrap items-end gap-x-8 gap-y-5">
            {(
              [
                ['Est. added value', signed(shown.e.value)],
                ['Est. build cost', `−${money(shown.e.cost)}`],
              ] as [string, string][]
            ).map(([label, v]) => (
              <span key={label} className="flex flex-col gap-1">
                <span className="text-[32px] font-light leading-9 tracking-[-0.01em] tabular-nums text-[var(--ink)]">{v}</span>
                <span className="text-[14px] text-[#5b5f6e]">{label}</span>
              </span>
            ))}
            <span className="pb-7 text-[28px] font-light leading-none text-[#a3a8b4]">=</span>
            <span className="flex flex-col gap-1">
              <span className="text-[32px] font-medium leading-9 tracking-[-0.01em] tabular-nums text-[var(--green)]">{signed(shown.e.net)}</span>
              <span className="text-[14px] text-[#5b5f6e]">Est. net value gain</span>
            </span>
          </div>
          <div className="flex flex-col items-end gap-2">
            <AddButton b={b} />
            <span className="text-[13px] tabular-nums text-[#8f94a1]">Home grows to {ft(shown.from + shown.size)}</span>
          </div>
        </div>
      )}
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

function LookStatement({ b }: { b: B }) {
  const { c, info, shown } = b
  const count = (r: RoomKey) => c.rooms.filter((x) => x === r).length
  // each room's share of the build, in proportion to its size
  const lines = [...new Set(c.rooms)].map((r) => {
    const share = (ROOMS[r].ft * count(r)) / Math.max(1, sumFt(c.rooms))
    const size = Math.round(b.size * share)
    return { r, n: count(r), ft: size, cost: estimate({ ...c, rooms: [r], ft: size }).cost }
  })
  const row = 'flex items-baseline justify-between gap-4'
  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-[20px] border border-[#e3e7ef] bg-white @min-[880px]:grid-cols-[250px_minmax(0,1fr)_320px]">
      {/* the three ways as a quiet list */}
      <div role="radiogroup" aria-label="Ways to expand" className="flex flex-col gap-1 border-b border-[#e3e7ef] p-3 @min-[880px]:border-b-0 @min-[880px]:border-r">
        {KINDS.map((k) => {
          const on = c.kind === k.k
          return (
            <button key={k.k} role="radio" aria-checked={on} onClick={() => b.pick(k.k)} className={cn('flex items-start gap-3 rounded-[14px] px-4 py-4 text-left transition-colors', on ? 'bg-[#f0f3fa]' : 'hover:bg-[#f6f8fc]')}>
              <span aria-hidden className={cn('mt-1 grid size-4 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors', on ? 'border-[#1b2a52] bg-[#1b2a52]' : 'border-[#b9c1d0] bg-white')}>
                <span className={cn('size-1.5 rounded-full bg-white', on ? 'opacity-100' : 'opacity-0')} />
              </span>
              <span className="flex flex-col gap-0.5">
                <span className={cn('text-[15px] leading-6', on ? 'font-semibold text-[#1b2a52]' : 'font-medium text-[#3d4256]')}>{k.title}</span>
                <span className="text-[13px] leading-5 text-[#5b5f6e]">{k.line}</span>
                <span className="pt-1 text-[13px] tabular-nums text-[#8f94a1]">From ${(k.subs[0].cost ?? k.cost).standard}/ft²</span>
              </span>
            </button>
          )
        })}
      </div>

      {/* what goes in it */}
      <div className="flex flex-col gap-8 p-6 @min-[720px]:p-8">
        <div className="flex flex-col gap-3">
          <span className="text-[15px] font-semibold text-[#1b2a52]">{info.ask}</span>
          <Seg value={c.sub} options={info.subs.map((s) => ({ k: s.k, label: s.label }))} onChange={b.setSub} />
          <span className="text-[13px] text-[#8f94a1]">{info.subs.find((s) => s.k === c.sub)!.note}</span>
        </div>
        <div className="flex flex-col">
          <span className="pb-1 text-[15px] font-semibold text-[#1b2a52]">Rooms</span>
          {info.rooms.map((r) => (
            <div key={r} className="flex items-center justify-between gap-4 border-b border-[#eef1f6] py-3 last:border-b-0">
              <span className="flex flex-col">
                <span className="text-[15px] text-[var(--ink)]">{ROOMS[r].label}</span>
                <span className="text-[13px] tabular-nums text-[#8f94a1]">About {ft(ROOMS[r].ft)}</span>
              </span>
              <Stepper n={count(r)} label={ROOMS[r].label.toLowerCase()} onMinus={() => b.step(r, -1)} onPlus={() => b.step(r, 1)} />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-3">
          <span className="flex items-baseline justify-between gap-3">
            <span className="text-[15px] font-semibold text-[#1b2a52]">Total size</span>
            <span className="text-[15px] font-medium tabular-nums text-[#1b2a52]">{ft(b.size)}</span>
          </span>
          <SizeSlider b={b} />
        </div>
        <div className="flex flex-col gap-3">
          <span className="text-[15px] font-semibold text-[#1b2a52]">Finish</span>
          <Seg value={c.finish} options={(['standard', 'premium'] as Finish[]).map((f) => ({ k: f, label: FINISH[f].label }))} onChange={(f) => b.set({ finish: f })} />
        </div>
      </div>

      {/* the estimate, read like a statement */}
      <div className="flex flex-col gap-4 border-t border-[#e3e7ef] bg-[#f6f8fc] p-6 @min-[720px]:p-8 @min-[880px]:border-l @min-[880px]:border-t-0">
        <span className="text-[15px] font-semibold text-[#1b2a52]">Your estimate</span>
        {b.full && !b.added ? (
          <p className="text-[15px] leading-6 text-[#5b5f6e]">{fullNote}</p>
        ) : (
          <>
            <div className="flex flex-col gap-2.5 text-[14px]">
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
            <div className="mt-2 flex flex-col gap-1 rounded-[14px] bg-white px-5 py-4">
              <span className="text-[14px] text-[#5b5f6e]">Est. net value gain</span>
              <span className="text-[32px] font-semibold leading-10 tabular-nums text-[var(--green)]">{signed(shown.e.net)}</span>
              <span className="text-[13px] tabular-nums text-[#8f94a1]">
                {ft(shown.from)} → {ft(shown.from + shown.size)}
              </span>
            </div>
          </>
        )}
        <AddButton b={b} className="mt-auto" />
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ 3: tabs, the floor-area bar and large figures */

/** a labelled select that opens a menu, for the compact row of choices */
function Select({ label, value, children, wide }: { label: string; value: string; children: (close: () => void) => ReactNode; wide?: boolean }) {
  const p = usePop()
  return (
    <span ref={p.ref} className="relative flex min-w-0 flex-col">
      <button
        type="button"
        aria-expanded={p.open}
        onClick={() => p.setOpen(!p.open)}
        className={cn('flex h-full min-w-0 items-center justify-between gap-3 rounded-[12px] border bg-white px-4 py-2.5 text-left transition-colors', p.open ? 'border-[#1b2a52]' : 'border-[#d5dae3] hover:border-[#1b2a52]')}
      >
        <span className="flex min-w-0 flex-col">
          <span className="text-[12px] text-[#8f94a1]">{label}</span>
          <span className="truncate text-[15px] font-medium text-[#1b2a52]">{value}</span>
        </span>
        <ChevronDown className={cn('size-4 shrink-0 text-[#8f94a1] transition-transform', p.open && 'rotate-180')} />
      </button>
      {p.open && <div className={cn(POP, wide && 'w-[320px]')}>{children(() => p.setOpen(false))}</div>}
    </span>
  )
}

/** the floor area the zoning allows, as one bar: the home today, what is planned, this idea, and what is left */
function AreaBar({ b }: { b: B }) {
  const mine = b.info.addsArea && !(b.full && !b.added) ? b.shown.size : 0
  const before = b.added ? b.used - mine : b.used
  const parts = [
    { k: 'home', label: 'Your home', v: NOW_FT, cls: 'bg-[#c9d0dc]' },
    { k: 'plan', label: 'In your plan', v: before, cls: 'bg-[#8fa6d8]' },
    { k: 'this', label: 'This addition', v: mine, cls: 'bg-[#1b2a52]' },
    { k: 'left', label: 'Room left', v: Math.max(0, ROOM_LEFT - before - mine), cls: 'bg-[#e9edf4]' },
  ].filter((p) => p.v > 0)
  return (
    <div className="flex flex-col gap-3">
      <span className="flex items-baseline justify-between gap-3 text-[14px]">
        <span className="font-medium text-[#1b2a52]">Floor area the zoning allows</span>
        <span className="tabular-nums text-[#5b5f6e]">{ft(NOW_FT + ROOM_LEFT)}</span>
      </span>
      <span className="flex h-3 gap-[3px]">
        {parts.map((p) => (
          <span key={p.k} className={cn('h-full transition-[flex-grow] duration-500 first:rounded-l-full last:rounded-r-full', p.cls)} style={{ flexGrow: p.v, flexBasis: 0 }} />
        ))}
      </span>
      <span className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-[#5b5f6e]">
        {parts.map((p) => (
          <span key={p.k} className="flex items-center gap-1.5">
            <span className={cn('size-2.5 rounded-full', p.cls)} />
            {p.label} <span className="tabular-nums text-[#8f94a1]">{ft(p.v)}</span>
          </span>
        ))}
        {!b.info.addsArea && <span className="text-[#8f94a1]">A conversion stays inside the home, so it uses none of this.</span>}
      </span>
    </div>
  )
}

function LookFigures({ b }: { b: B }) {
  const { c, info, shown } = b
  const sub = info.subs.find((s) => s.k === c.sub)!
  return (
    <div className="flex flex-col rounded-[20px] border border-[#e3e7ef] bg-white">
      {/* the three ways as text tabs */}
      <div role="tablist" aria-label="Ways to expand" className="flex gap-10 overflow-x-auto border-b border-[#e3e7ef] px-6 @min-[720px]:px-10">
        {KINDS.map((k) => {
          const on = c.kind === k.k
          return (
            <button
              key={k.k}
              role="tab"
              aria-selected={on}
              onClick={() => b.pick(k.k)}
              className={cn('-mb-px flex flex-col gap-0.5 whitespace-nowrap border-b-2 pb-4 pt-6 text-left transition-colors', on ? 'border-[#1b2a52]' : 'border-transparent hover:border-[#c9d0dc]')}
            >
              <span className={cn('text-[16px] font-medium', on ? 'text-[#1b2a52]' : 'text-[#5b5f6e]')}>{k.title}</span>
              <span className="text-[13px] text-[#8f94a1]">{k.line}</span>
            </button>
          )
        })}
      </div>

      <div className="flex flex-col gap-8 p-6 @min-[720px]:p-10">
        <AreaBar b={b} />

        {/* the choices in one compact row */}
        <div className="grid grid-cols-1 gap-3 @min-[560px]:grid-cols-2 @min-[960px]:grid-cols-[1.25fr_1.4fr_0.9fr_0.9fr]">
          <Select label={info.k === 'convert' ? 'Space' : info.k === 'up' ? 'How much' : 'Where'} value={sub.label}>
            {(close) =>
              info.subs.map((s) => (
                <Opt
                  key={s.k}
                  on={c.sub === s.k}
                  onClick={() => {
                    b.setSub(s.k)
                    close()
                  }}
                  label={s.label}
                  note={info.k === 'convert' ? ft(s.max) : undefined}
                />
              ))
            }
          </Select>
          <Select label="Rooms" value={(roomsText(c.rooms, true) || 'Choose rooms').replace(/^./, (x) => x.toUpperCase())}>
            {() => info.rooms.map((r) => <Opt key={r} on={c.rooms.includes(r)} onClick={() => b.toggleRoom(r)} label={ROOMS[r].label} note={`~${ft(ROOMS[r].ft)}`} />)}
          </Select>
          <Select label="Size" value={ft(b.size)} wide>
            {() => (
              <div className="flex flex-col gap-3 p-3">
                <span className="text-[14px] text-[#5b5f6e]">{info.addsArea ? `${ft(Math.max(0, ROOM_LEFT - b.used))} left under zoning` : 'Inside the home, no extra floor area'}</span>
                <SizeSlider b={b} />
              </div>
            )}
          </Select>
          <Select label="Finish" value={FINISH[c.finish].label}>
            {(close) =>
              (['standard', 'premium'] as Finish[]).map((f) => (
                <Opt
                  key={f}
                  on={c.finish === f}
                  onClick={() => {
                    b.set({ finish: f })
                    close()
                  }}
                  label={FINISH[f].label}
                  note={FINISH[f].note}
                />
              ))
            }
          </Select>
        </div>

        {/* the result as three large figures, the report's own way of showing numbers */}
        {b.full && !b.added ? (
          <p className="text-[15px] leading-6 text-[#5b5f6e]">{fullNote}</p>
        ) : (
          <div className="grid grid-cols-1 gap-6 border-t border-[#e3e7ef] pt-8 @min-[720px]:grid-cols-[repeat(3,minmax(0,1fr))_auto] @min-[720px]:items-end @min-[720px]:gap-0">
            {(
              [
                ['Est. build cost', money(shown.e.cost), `$${Math.round(shown.e.cost / shown.size).toLocaleString('en-US')} per ft²`, 'text-[var(--ink)]'],
                ['Est. added value', signed(shown.e.value), `${(shown.e.value / Math.max(1, shown.e.cost)).toFixed(2)}× the cost`, 'text-[var(--ink)]'],
                ['Est. net value gain', signed(shown.e.net), `Home grows to ${ft(shown.from + shown.size)}`, 'text-[var(--green)]'],
              ] as [string, string, string, string][]
            ).map(([label, v, note, tone], i) => (
              <span key={label} className={cn('flex flex-col @min-[720px]:pr-8', i > 0 && '@min-[720px]:border-l @min-[720px]:border-[#e3e7ef] @min-[720px]:pl-8')}>
                <span className={cn('text-[32px] font-light leading-9 tracking-[-0.01em] tabular-nums', tone)}>{v}</span>
                <span className="mt-3 text-[16px] font-semibold">{label}</span>
                <span className="mt-0.5 text-[14px] text-[#5b5f6e]">{note}</span>
              </span>
            ))}
            <AddButton b={b} />
          </div>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ the plan */

export function ExpansionPlanner({ aside }: { aside?: ReactNode }) {
  const b = useBuilder()
  return (
    <div className="flex flex-col gap-4">
      {LOOK === 2 ? <LookStatement b={b} /> : LOOK === 3 ? <LookFigures b={b} /> : <LookSentence b={b} />}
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
