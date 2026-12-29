import { ArrowLeft, ArrowRight, Check, ChevronDown, Clock, Columns2, HousePlus, MapPin, PaintRoller, Plus, RotateCcw, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import kitchen from '@/assets/report/kitchen.jpg'
import { LotPreview } from '@/components/report/LandMap'
import { ScheduleCallDialog } from '@/components/report/ScheduleCall'
import { ADU_SIZES } from '@/data/lotPlan'
import { SCALE } from '@/data/renovation'
import { GOALS, ROOMS, WHENS, adu, aduSpan, planName, recommend, roomsSpan, same, score, span, split, splitSpan, type AduKey, type Goal, type Mix, type PlanState, type Room, type Score, type SplitUse, type When } from '@/data/recommendedPlan'
import { cn } from '@/lib/utils'

// The recommended plan, a page of its own laid out like a room's plan: the left side stays put (the way back, then
// the plan sheet with the goal, what's in the plan, its totals and the next step); the right side scrolls. It leads
// with our recommended combination of the three big moves (renovate, build an ADU, split the lot), the ones we left
// out greyed, and then lets the owner open each move to customize it. The report stays the record of the home.

const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US')
const short = (n: number) => (Math.abs(n) >= 1e6 ? `$${+(Math.abs(n) / 1e6).toFixed(2)}M` : `$${Math.round(Math.abs(n) / 1e3)}K`)
const times = (r: number) => r.toFixed(2)

type Where = 'condition' | 'land'
type Move = 'reno' | 'adu' | 'split'

export { AiDefs, AiIcon }

/** The gradient used for every "recommended" mark, so our picks read as one family with the report's plan card. */
function AiDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <defs>
        <linearGradient id="rp-ai" x1="0" y1="0" x2="1" y2="1">
          <stop offset="14%" stopColor="#ba99f7" />
          <stop offset="85%" stopColor="#1369eb" />
        </linearGradient>
      </defs>
    </svg>
  )
}
const AiIcon = ({ className }: { className?: string }) => <Sparkles className={cn('shrink-0', className)} stroke="url(#rp-ai)" strokeWidth={1.75} />

function RecTag({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[linear-gradient(135deg,#f3eeff_0%,#eaf1ff_100%)] px-2.5 py-0.5 text-[12px] font-medium leading-5 text-[#33307a]', className)}>
      <AiIcon className="size-3.5" /> Recommended
    </span>
  )
}

/** The report's mark for something in the owner's plan: a white pill with the AI sparkle. */
export function PlanMark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-white px-2.5 py-1 text-[12px] font-medium leading-4 text-[#33307a] shadow-sm ring-1 ring-inset ring-[#ddd3fb]', className)}>
      <AiIcon className="size-3.5" /> In your plan
    </span>
  )
}

/** Eases a number to its new value, so the return visibly moves as the plan changes. */
function useTween(to: number, ms = 450) {
  const [v, setV] = useState(to)
  const from = useRef(to)
  useEffect(() => {
    const start = performance.now()
    const a = from.current
    let raf = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / ms)
      const next = a + (to - a) * (1 - Math.pow(1 - p, 3))
      from.current = next
      setV(next)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [to, ms])
  return v
}

/* ---------- the three moves, and how the plan turns each on or off ---------- */

const MOVES: { k: Move; title: string; icon: typeof PaintRoller; art?: string; where: Where }[] = [
  { k: 'reno', title: 'Renovate', icon: PaintRoller, art: kitchen, where: 'condition' },
  { k: 'adu', title: 'Build an ADU', icon: HousePlus, where: 'land' },
  { k: 'split', title: 'Split the lot', icon: Columns2, where: 'land' },
]

const has = (m: Mix, k: Move) => (k === 'reno' ? m.rooms.length > 0 : k === 'adu' ? !!m.adu : !!m.split)

/** What each move would be if added now: the owner's own settings, else ours, else a sensible default. */
function settings(mix: Mix, rec: Mix) {
  return {
    rooms: mix.rooms.length ? mix.rooms : rec.rooms.length ? rec.rooms : (['Kitchen', 'Bathrooms', 'Interiors'] as Room[]),
    adu: (mix.adu ?? rec.adu ?? 'two') as AduKey,
    split: (mix.split ?? rec.split ?? 'sell') as SplitUse,
  }
}

function toggle(mix: Mix, rec: Mix, k: Move): Mix {
  const s = settings(mix, rec)
  if (k === 'reno') return { ...mix, rooms: mix.rooms.length ? [] : s.rooms }
  // an ADU and a lot split both use the backyard, so adding one takes the other out
  if (k === 'adu') return mix.adu ? { ...mix, adu: null } : { ...mix, adu: s.adu, split: null }
  return mix.split ? { ...mix, split: null } : { ...mix, split: s.split, adu: null }
}

/** A move's figures at its current settings. */
function figures(mix: Mix, rec: Mix, k: Move) {
  const s = settings(mix, rec)
  if (k === 'reno') {
    const r = ROOMS.filter((i) => s.rooms.includes(i.name))
    return { cost: r.reduce((t, i) => t + i.cost, 0), value: r.reduce((t, i) => t + i.value, 0), time: span(roomsSpan(s.rooms)), months: roomsSpan(s.rooms)[1] }
  }
  if (k === 'adu') {
    const a = adu(s.adu)
    return { cost: a.cost, value: a.value, time: span(aduSpan(s.adu)), months: aduSpan(s.adu)[1] }
  }
  const p = split(s.split)
  return { cost: p.cost, value: p.value, time: span(splitSpan(s.split)), months: splitSpan(s.split)[1] }
}

/** Why a move is out of the plan, in a few words. */
function whyOut(mix: Mix, rec: Mix, k: Move, when: When) {
  if (k === 'adu' && mix.split) return 'Shares the backyard with the lot split'
  if (k === 'split' && mix.adu) return 'Shares the backyard with the ADU'
  if (figures(mix, rec, k).months > when) return 'Takes longer than your timeline'
  return 'Lower return for your goal'
}

/* ---------- the recommended combination ---------- */

function ComboCard({ k, mix, rec, when, set }: { k: Move; mix: Mix; rec: Mix; when: When; set: (m: Mix) => void }) {
  const m = MOVES.find((x) => x.k === k)!
  const on = has(mix, k)
  const f = figures(mix, rec, k)
  return (
    <button
      role="checkbox"
      aria-checked={on}
      aria-label={m.title}
      onClick={() => set(toggle(mix, rec, k))}
      className={cn(
        'group relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-[20px] bg-white text-left transition-[box-shadow,opacity] duration-300',
        on ? 'shadow-[0_0_0_2px_#1b2a52]' : 'shadow-[0_0_0_1px_#e3e7ef] hover:shadow-[0_0_0_1px_#c9d0dc]',
      )}
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#f3f5f9]">
        <div className={cn('size-full transition duration-500 group-hover:scale-[1.03]', !on && 'opacity-50 grayscale')}>
          {m.art ? <img src={m.art} alt="" className="size-full object-cover" /> : <LotPreview kind={k === 'adu' ? 'adu' : 'split'} satellite className="!h-full" />}
        </div>
        {has(rec, k) && <RecTag className="absolute left-3 top-3" />}
        <span className={cn('absolute right-3 top-3 grid size-8 place-items-center rounded-full shadow-[0_2px_8px_rgba(16,24,40,0.18)] transition-colors', on ? 'bg-[#1b2a52] text-white' : 'bg-white text-[#1b2a52]')}>
          {on ? <Check className="size-4" strokeWidth={2.75} /> : <Plus className="size-4" strokeWidth={2.5} />}
        </span>
      </div>
      <div className={cn('flex flex-1 flex-col gap-1 px-5 pb-5 pt-4 transition-opacity', !on && 'opacity-70')}>
        <span className="text-[17px] font-medium leading-7">{m.title}</span>
        <span className={cn('text-[24px] font-medium leading-8 tabular-nums', on ? 'text-[var(--green)]' : 'text-[#8f94a1]')}>+{short(f.value)}</span>
        <span className="flex flex-wrap items-center gap-x-3 text-[13px] tabular-nums text-[#5b5f6e]">
          <span>{short(f.cost)} cost</span>
          <span className="flex items-center gap-1">
            <Clock className="size-3.5" /> {f.time}
          </span>
        </span>
        <span className={cn('mt-2 text-[13px] font-medium', on ? 'text-[#1b2a52]' : 'text-[#8a4f0e]')}>{on ? 'In your plan' : whyOut(mix, rec, k, when)}</span>
      </div>
    </button>
  )
}

/** A plus between the picked cards, so the row reads as one combination. */
function Joiner() {
  return (
    <span aria-hidden className="z-10 -my-2 grid size-8 shrink-0 place-items-center self-center rounded-full bg-white text-[#1b2a52] ring-1 ring-[#d5dae3] @min-[760px]:-mx-2 @min-[760px]:my-0">
      <Plus className="size-4" strokeWidth={2} />
    </span>
  )
}

/* ---------- customizing one move ---------- */

function Tabs({ tab, setTab, mix }: { tab: Move; setTab: (t: Move) => void; mix: Mix }) {
  return (
    <div role="tablist" aria-label="Customize a project" className="flex gap-1 overflow-x-auto rounded-full bg-[#f3f5f9] p-1 [scrollbar-width:none] @min-[560px]:self-start">
      {MOVES.map((m) => {
        const on = tab === m.k
        return (
          <button
            key={m.k}
            role="tab"
            aria-selected={on}
            onClick={() => setTab(m.k)}
            className={cn('flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-[15px] font-medium transition-colors', on ? 'bg-white text-[#1b2a52] shadow-[0_1px_3px_rgba(16,24,40,0.12)]' : 'text-[#5b5f6e] hover:text-[#1b2a52]')}
          >
            <m.icon className="size-4" strokeWidth={1.75} />
            {m.title}
            {has(mix, m.k) && (
              <span className="grid size-4 place-items-center rounded-full bg-[#1b2a52] text-white">
                <Check className="size-2.5" strokeWidth={3.5} />
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** A choice card inside a move: an ADU size, or what to do with the new lot. */
function Option({ on, onClick, title, sub, figure, rec }: { on: boolean; onClick: () => void; title: string; sub: string; figure: string; rec?: boolean }) {
  return (
    <button
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn('flex flex-col items-start gap-1 rounded-2xl px-4 py-3.5 text-left transition-colors', on ? 'bg-[#f6f8fc] ring-2 ring-inset ring-[#1b2a52]' : 'ring-1 ring-inset ring-[#e3e7ef] hover:ring-[#c9d0dc]')}
    >
      <span className="flex items-center gap-1.5 text-[16px] font-medium leading-6">
        {title}
        {rec && <AiIcon className="size-3.5" />}
      </span>
      <span className="text-[13px] leading-5 text-[#5b5f6e]">{sub}</span>
      <span className="mt-1 text-[14px] font-medium tabular-nums text-[var(--green)]">{figure}</span>
    </button>
  )
}

function Panel({ tab, mix, rec, set, toReport }: { tab: Move; mix: Mix; rec: Mix; set: (m: Mix) => void; toReport: (w: Where) => void }) {
  const [, setParams] = useSearchParams()
  const open = (key: 'room' | 'lot', v: string) => setParams((p) => (p.set(key, v), p))
  const on = has(mix, tab)
  const s = settings(mix, rec)
  const f = figures(mix, rec, tab)
  const m = MOVES.find((x) => x.k === tab)!

  return (
    <div role="tabpanel" className="flex flex-col gap-6 rounded-[24px] p-5 ring-1 ring-inset ring-[#e3e7ef] @min-[560px]:p-7">
      <div className="flex flex-col gap-4 @min-[560px]:flex-row @min-[560px]:items-start @min-[560px]:justify-between">
        <div className="flex flex-col gap-1">
          <span className="flex items-center gap-2.5">
            <span className="text-[20px] font-medium leading-7">{m.title}</span>
            {has(rec, tab) && <RecTag />}
          </span>
          <span className="text-[14px] tabular-nums text-[#5b5f6e]">
            {short(f.cost)} cost · <span className="font-medium text-[var(--green)]">+{short(f.value)}</span> value · {f.time}
          </span>
        </div>
        <button
          onClick={() => set(toggle(mix, rec, tab))}
          className={cn('flex h-10 shrink-0 items-center gap-2 self-start rounded-full px-4 text-[14px] font-medium transition-colors', on ? 'bg-[#eef1f6] text-[#1b2a52] hover:bg-[#e3e7ef]' : 'bg-[#1b2a52] text-white hover:bg-[#24366a]')}
        >
          {on ? <Check className="size-4" strokeWidth={2.5} /> : <Plus className="size-4" strokeWidth={2.5} />}
          {on ? 'In your plan' : 'Add to plan'}
        </button>
      </div>

      {tab === 'reno' && (
        <div className="flex flex-col">
          {ROOMS.map((r) => {
            const base = on ? mix.rooms : s.rooms
            const picked = base.includes(r.name)
            return (
              <label key={r.name} className="flex cursor-pointer items-center gap-4 border-t border-[#eef0f4] py-3.5 first:border-t-0 first:pt-0 last:pb-0">
                <input type="checkbox" checked={picked} onChange={() => set({ ...mix, rooms: picked ? base.filter((x) => x !== r.name) : [...base, r.name] })} className="peer sr-only" />
                <span className={cn('grid size-5 shrink-0 place-items-center rounded-md transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--blue)]', picked ? 'bg-[#1b2a52] text-white' : 'ring-[1.5px] ring-inset ring-[#b9c1d0]')}>{picked && <Check className="size-3.5" strokeWidth={3} />}</span>
                <img src={r.photo} alt="" className="size-12 shrink-0 rounded-xl object-cover" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-1.5 text-[16px] font-medium leading-6">
                    {r.name}
                    {rec.rooms.includes(r.name) && <AiIcon className="size-3.5" />}
                  </span>
                  <span className="text-[13px] leading-5 text-[#5b5f6e]">
                    {SCALE[r.from - 1]} → <span className="text-[var(--green)]">{SCALE[r.to - 1]}</span> · {r.work}
                  </span>
                </span>
                <span className="flex flex-col items-end text-[14px] leading-5 tabular-nums">
                  <span className="text-[#1b2a52]">{short(r.cost)}</span>
                  <span className="font-medium text-[var(--green)]">+{short(r.value)}</span>
                </span>
              </label>
            )
          })}
        </div>
      )}

      {tab === 'adu' && (
        <div role="radiogroup" aria-label="ADU size" className="grid grid-cols-2 gap-2.5 @min-[640px]:grid-cols-3 @min-[880px]:grid-cols-5">
          {ADU_SIZES.map((z) => (
            <Option key={z.key} on={(on ? mix.adu : s.adu) === z.key} onClick={() => set({ ...mix, adu: z.key, split: null })} title={`${z.ft.toLocaleString('en-US')} ft²`} sub={z.name} figure={`${money(adu(z.key).rent)}/mo`} rec={rec.adu === z.key} />
          ))}
        </div>
      )}

      {tab === 'split' && (
        <div role="radiogroup" aria-label="What to do with the new lot" className="grid grid-cols-1 gap-2.5 @min-[560px]:grid-cols-2">
          {(['sell', 'build'] as SplitUse[]).map((u) => (
            <Option
              key={u}
              on={(on ? mix.split : s.split) === u}
              onClick={() => set({ ...mix, split: u, adu: null })}
              title={u === 'sell' ? 'Sell the new lot' : 'Build a home and sell it'}
              sub={`${u === 'sell' ? 'Sold as land' : `A ${split('build').homeFt.toLocaleString('en-US')} ft² home on the back lot`} · ${span(splitSpan(u))}`}
              figure={`+${short(split(u).value)} for ${short(split(u).cost)}`}
              rec={rec.split === u}
            />
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-[#eef0f4] pt-4 text-[14px] font-medium">
        {tab === 'reno' ? (
          <button onClick={() => open('room', 'kitchen')} className="group flex items-center gap-1 text-[var(--blue)] hover:underline">
            See the room-by-room plan <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </button>
        ) : (
          <button onClick={() => open('lot', tab)} className="group flex items-center gap-1.5 text-[var(--blue)] hover:underline">
            <MapPin className="size-3.5" /> {tab === 'adu' ? 'Place it on your lot' : 'See the split on your lot'}
          </button>
        )}
        <button onClick={() => toReport(m.where)} className="group flex items-center gap-1 text-[var(--blue)] hover:underline">
          See in your report <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>
    </div>
  )
}

/* ---------- the plan sheet on the left: goal, what's in it, totals, next step ---------- */

function GoalPicker({ goal, when, pickGoal, pickWhen }: { goal: Goal; when: When; pickGoal: (g: Goal) => void; pickWhen: (w: When) => void }) {
  const [open, setOpen] = useState(false)
  const g = GOALS.find((x) => x.k === goal)!
  const group = <T extends string | number>(label: string, opts: { v: T; label: string }[], value: T, set: (v: T) => void) => (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] text-[#5b5f6e]">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
        {opts.map((o) => (
          <button
            key={o.v}
            role="radio"
            aria-checked={o.v === value}
            onClick={() => set(o.v)}
            className={cn('h-9 rounded-full px-3.5 text-[14px] font-medium transition-colors', o.v === value ? 'bg-[#1b2a52] text-white' : 'bg-white text-[#3d4256] ring-1 ring-inset ring-[#d5dae3] hover:ring-[#b9c1d0]')}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
  return (
    <div className="flex flex-col rounded-2xl bg-[#f6f8fc]">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex items-center justify-between gap-3 px-4 py-3 text-left">
        <span className="flex flex-col">
          <span className="text-[12px] text-[#8f94a1]">Your goal</span>
          <span className="text-[15px] font-medium text-[#1b2a52]">
            {g.label} · {WHENS.find((w) => w.v === when)!.label.toLowerCase()}
          </span>
        </span>
        <span className="flex items-center gap-1 text-[14px] font-medium text-[var(--blue)]">
          {open ? 'Done' : 'Change'} <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
        </span>
      </button>
      {open && (
        <div className="flex flex-col gap-4 border-t border-[#e3e7ef] px-4 pb-4 pt-3.5">
          {group('What do you plan to do?', GOALS.map((x) => ({ v: x.k, label: x.label })), goal, pickGoal)}
          {group(g.when, WHENS, when, pickWhen)}
          <span className="flex items-center gap-1.5 text-[12px] text-[#5b5f6e]">
            <AiIcon className="size-3.5" /> Our recommendation updates with your goal.
          </span>
        </div>
      )}
    </div>
  )
}

function Sheet({ state, mix, rec, mine, ours, custom, set, pickGoal, pickWhen }: { state: PlanState; mix: Mix; rec: Mix; mine: Score; ours: Score; custom: boolean; set: (m: Mix) => void; pickGoal: (g: Goal) => void; pickWhen: (w: When) => void }) {
  const [call, setCall] = useState(false)
  const empty = !mine.months
  const roi = useTween(empty ? 0 : mine.roi)
  const late = !!mine.months && mine.months[1] > state.when
  const row = (label: string, value: string, theirs: string, cls?: string) => (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-[#5b5f6e]">{label}</dt>
      <dd className="flex items-baseline gap-3 tabular-nums">
        {custom && <span className="text-[13px] text-[#8f94a1]">{theirs}</span>}
        <span className={cn('min-w-[84px] text-right font-medium text-[#1b2a52]', cls)}>{value}</span>
      </dd>
    </div>
  )
  return (
    <div className="flex flex-col rounded-3xl ring-1 ring-inset ring-[#e6e9f0]">
      <div className="flex flex-col gap-4 px-6 pt-6">
        <span className="flex items-center justify-between gap-3">
          <span className="text-[18px] font-medium">Your plan</span>
          {custom ? (
            <button onClick={() => set(rec)} className="flex items-center gap-1.5 text-[14px] font-medium text-[var(--blue)] hover:underline">
              <RotateCcw className="size-3.5" /> Use ours
            </button>
          ) : (
            <RecTag />
          )}
        </span>
        <GoalPicker goal={state.goal} when={state.when} pickGoal={pickGoal} pickWhen={pickWhen} />
      </div>

      {/* the return, as big as the report's, moving as the plan changes */}
      <div className="flex items-end justify-between gap-4 px-6 pb-2 pt-6">
        <div className="flex flex-col">
          <span className="flex items-baseline font-medium tabular-nums leading-none bg-[linear-gradient(170deg,#ba99f7_14%,#1369eb_85%)] bg-clip-text pb-1 text-transparent">
            <span className="text-[30px]">×</span>
            <span className="text-[52px] tracking-[-0.02em]">{times(roi)}</span>
          </span>
          <span className="mt-2 text-[14px] text-[#5b5f6e]">Return on investment</span>
        </div>
        {custom && (
          <span className="flex flex-col items-end pb-0.5 text-right">
            <span className="text-[20px] font-medium tabular-nums text-[#8f94a1]">×{times(ours.roi)}</span>
            <span className="flex items-center gap-1 text-[13px] text-[#5b5f6e]">
              <AiIcon className="size-3" /> Ours
            </span>
          </span>
        )}
      </div>

      <ul className="mx-6 mt-4 flex flex-col border-t border-[#eef0f4]">
        {MOVES.filter((m) => has(mix, m.k)).map((m) => {
          const f = figures(mix, rec, m.k)
          return (
            <li key={m.k} className="flex items-center gap-3 border-b border-[#eef0f4] py-3 text-[15px]">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#1b2a52] text-white">
                <m.icon className="size-4" strokeWidth={1.75} />
              </span>
              <span className="min-w-0 flex-1 truncate">{m.title}</span>
              <span className="text-[14px] tabular-nums text-[#5b5f6e]">{short(f.cost)}</span>
              <span className="w-[68px] text-right font-medium tabular-nums text-[var(--green)]">+{short(f.value)}</span>
            </li>
          )
        })}
        {empty && <li className="border-b border-[#eef0f4] py-3 text-[15px] text-[#8f94a1]">Nothing in your plan yet.</li>}
      </ul>

      <dl className="mx-6 flex flex-col gap-3 py-5 text-[15px] leading-6">
        {custom && (
          <div className="-mb-1 flex justify-end gap-3 text-[12px] font-medium uppercase tracking-[0.08em] text-[#8f94a1]">
            <span>Ours</span>
            <span className="w-[84px] text-right">Yours</span>
          </div>
        )}
        {row('Investment', money(mine.cost), short(ours.cost))}
        {row('Value added', '+' + money(mine.value), short(ours.value), 'text-[var(--green)]')}
        {row('Net gain', (mine.gain < 0 ? '−' : '+') + money(Math.abs(mine.gain)), short(ours.gain), 'text-[var(--green)]')}
        {state.goal !== 'sell' && row('Rent a month', money(mine.rent), money(ours.rent))}
        {row('Timeline', mine.months ? span(mine.months) : '—', ours.months ? `${ours.months[0]}–${ours.months[1]} mo` : '—', late ? 'text-[#8a4f0e]' : undefined)}
        {late && <span className="-mt-2 text-right text-[12px] font-medium text-[#8a4f0e]">Longer than your timeline</span>}
      </dl>

      <div className="flex flex-col gap-3 rounded-b-3xl bg-[#f6f8fc] px-6 py-6">
        <p className="text-[14px] leading-[22px] text-[#5b5f6e]">{state.goal === 'sell' ? 'Revive manages design, permits and building, and can cover the cost until you sell.' : 'Revive manages design, permits and building with vetted local teams.'}</p>
        <button onClick={() => setCall(true)} className="group flex h-12 items-center justify-center gap-2 rounded-[12px] bg-[#1b2a52] text-[16px] font-medium text-white transition-colors hover:bg-[#24366a]">
          Discuss this plan <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </button>
        <span className="text-center text-[12px] text-[#8f94a1]">Sample estimates. Final figures follow a site visit.</span>
      </div>
      {call && <ScheduleCallDialog onClose={() => setCall(false)} />}
    </div>
  )
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group inline-flex h-11 items-center gap-2.5 rounded-[12px] bg-[#f3f5f9] pl-1.5 pr-5 text-[15px] font-medium text-[#1b2a52] ring-1 ring-inset ring-[#e3e7ef] transition-colors hover:bg-[#e8ecf5]"
    >
      <span className="grid size-8 place-items-center rounded-full bg-white shadow-[0_1px_3px_rgba(16,24,40,0.12)]">
        <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
      </span>
      Back to your report
    </button>
  )
}

/* ---------- the page ---------- */

/** The plan's state lives with the report, so the report can mark what's in it and it survives going back and forth. */
export function RecommendedPlan({ state, setState, onBack, toReport }: { state: PlanState; setState: (s: PlanState) => void; onBack: () => void; toReport: (w: Where) => void }) {
  const { goal, when, mix } = state
  const rec = recommend(goal, when)
  const set = (m: Mix) => setState({ ...state, mix: m })
  const custom = !same(mix, rec)
  const mine = score(mix, goal)
  const ours = score(rec, goal)
  // a new goal or timeline brings a new recommendation, and the plan starts again from it
  const pickGoal = (g: Goal) => setState({ goal: g, when, mix: recommend(g, when) })
  const pickWhen = (w: When) => setState({ goal, when: w, mix: recommend(goal, w) })
  const [tab, setTab] = useState<Move>(MOVES.find((m) => has(rec, m.k))?.k ?? 'reno')
  const g = GOALS.find((x) => x.k === goal)!
  const sheet = <Sheet state={state} mix={mix} rec={rec} mine={mine} ours={ours} custom={custom} set={set} pickGoal={pickGoal} pickWhen={pickWhen} />
  // our picks first, the rest after; the order holds while the owner toggles, so cards never jump
  const order = [...MOVES.filter((m) => has(rec, m.k)), ...MOVES.filter((m) => !has(rec, m.k))]

  return (
    <div className="h-dvh overflow-y-auto bg-white font-sans text-[var(--ink)] lg:grid lg:grid-cols-[432px_minmax(0,1fr)] lg:overflow-hidden">
      <AiDefs />
      {/* left: stays in place, with the way back on top */}
      <aside className="hidden lg:flex lg:h-dvh lg:flex-col lg:pl-10">
        <div className="flex h-[104px] shrink-0 items-center">
          <BackButton onClick={onBack} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto pb-8 [scrollbar-width:none]">{sheet}</div>
      </aside>

      {/* right: scrolls */}
      <div className="min-w-0 px-4 sm:px-10 lg:h-dvh lg:overflow-y-auto lg:pl-12 lg:pr-10 lg:pt-[104px]">
        <div className="sticky top-0 z-20 -mx-4 bg-white/95 px-4 py-3 backdrop-blur-md sm:-mx-10 sm:px-10 lg:hidden">
          <BackButton onClick={onBack} />
        </div>
        <div className="@container mx-auto flex max-w-[1120px] flex-col gap-14 pb-28 pt-4 lg:mx-0 lg:pb-24 lg:pt-0">
          <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <span className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-[0.1em] text-[#5b5f6e]">
                <AiIcon className="size-4" /> Recommended for you
              </span>
              <h1 className="text-[28px] font-medium leading-9 tracking-[-0.01em]">{planName(rec)}</h1>
              <p className="text-[15px] leading-6 text-[#5b5f6e]">
                Our best return for your goal: {g.label.toLowerCase()} {WHENS.find((w) => w.v === when)!.label.toLowerCase()}. Tap a project to add or remove it.
              </p>
            </div>
            <div className="flex flex-col items-stretch @min-[760px]:flex-row">
              {order.map((m, i) => (
                <div key={m.k} className="contents">
                  {i > 0 && (has(mix, m.k) && has(mix, order[i - 1].k) ? <Joiner /> : <span aria-hidden className="h-4 w-4 shrink-0" />)}
                  <ComboCard k={m.k} mix={mix} rec={rec} when={when} set={set} />
                </div>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <h2 className="text-[22px] font-medium leading-8">Customize each project</h2>
              <p className="text-[15px] leading-6 text-[#5b5f6e]">Choose the details. Your plan updates as you go.</p>
            </div>
            <Tabs tab={tab} setTab={setTab} mix={mix} />
            <Panel tab={tab} mix={mix} rec={rec} set={set} toReport={toReport} />
          </section>

          <div className="lg:hidden">{sheet}</div>
        </div>
      </div>

      {/* on phones the sheet sits after the projects; this bar keeps the headline figures in view */}
      <div className="fixed inset-x-0 bottom-0 z-[900] flex items-center justify-between gap-4 border-t border-[#e3e7ef] bg-white/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <span className="text-[13px] text-[#5b5f6e]">{custom ? 'Your plan' : 'Recommended plan'}</span>
        <span className="text-[16px] font-medium tabular-nums">
          <span className="text-[var(--green)]">×{mine.months ? times(mine.roi) : '0.00'}</span> return · {short(mine.cost)}
        </span>
      </div>
    </div>
  )
}
