import { ArrowLeft, ArrowRight, Check, ChevronDown, Plus, RotateCcw, Sparkles, Target } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import aduAfter from '@/assets/report/adu-after.webp'
import lotAfter from '@/assets/report/lot-after.webp'
import { PLAN } from '@/data/improvePlan'
import { ScheduleCallDialog } from '@/components/report/ScheduleCall'
import { ADU_SIZES } from '@/data/lotPlan'
import { GOALS, ROOMS, WHENS, adu, aduSpan, planName, recommend, roomsSpan, same, score, span, split, splitSpan, type AduKey, type Goal, type Mix, type PlanState, type Room, type Score, type When } from '@/data/recommendedPlan'
import { cn } from '@/lib/utils'

// The recommended plan: a page of its own, opened from the report. The report is the record of the home; this is
// what to do about it. It opens on our pick for the owner's goal and timeline, says why (pointing back to the
// report for the evidence), and lets them change any project while a summary compares their plan with ours.

const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US')
const short = (n: number) => (Math.abs(n) >= 1e6 ? `$${+(Math.abs(n) / 1e6).toFixed(2)}M` : `$${Math.round(Math.abs(n) / 1e3)}K`)
const signed = (n: number) => (n < 0 ? '−' : '+') + short(n)
const times = (r: number) => r.toFixed(2)

type Where = 'condition' | 'land'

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

function RecTag() {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[linear-gradient(135deg,#f3eeff_0%,#eaf1ff_100%)] px-2.5 py-0.5 text-[12px] font-medium leading-5 text-[#33307a]">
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

/* ---------- goals: a button that opens a small panel ---------- */

function Choice<T extends string | number>({ label, options, value, set }: { label: string; options: { v: T; label: string }[]; value: T; set: (v: T) => void }) {
  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-[14px] text-[#5b5f6e]">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = o.v === value
          return (
            <button
              key={o.v}
              role="radio"
              aria-checked={on}
              onClick={() => set(o.v)}
              className={cn('h-10 rounded-full px-4 text-[14px] font-medium transition-colors', on ? 'bg-[#1b2a52] text-white' : 'bg-white text-[#3d4256] ring-1 ring-inset ring-[#d5dae3] hover:ring-[#b9c1d0]')}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function GoalsButton({ goal, when, pickGoal, pickWhen }: { goal: Goal; when: When; pickGoal: (g: Goal) => void; pickWhen: (w: When) => void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', out)
    window.addEventListener('keydown', esc)
    return () => (window.removeEventListener('pointerdown', out), window.removeEventListener('keydown', esc))
  }, [open])
  const g = GOALS.find((x) => x.k === goal)!
  const w = WHENS.find((x) => x.v === when)!
  return (
    <div ref={box} className="relative shrink-0">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex h-11 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full bg-white pl-4 pr-3.5 text-[15px] ring-1 ring-inset ring-[#d5dae3] transition-colors hover:ring-[#b9c1d0]"
      >
        <Target className="size-4 text-[#5b5f6e]" />
        <span className="text-[#5b5f6e]">Goal</span>
        <span className="font-medium text-[#1b2a52]">
          {g.label} · {w.label.toLowerCase()}
        </span>
        <ChevronDown className={cn('size-4 text-[#5b5f6e] transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="absolute left-0 top-[calc(100%+8px)] z-30 flex w-[min(360px,calc(100vw-32px))] flex-col gap-5 rounded-[20px] bg-white p-5 shadow-[0_16px_40px_rgba(16,24,40,0.16)] ring-1 ring-[#e3e7ef] @min-[720px]:left-auto @min-[720px]:right-0">
          <Choice label="What do you plan to do?" options={GOALS.map((x) => ({ v: x.k, label: x.label }))} value={goal} set={pickGoal} />
          <Choice label={g.when} options={WHENS} value={when} set={pickWhen} />
          <span className="flex items-center gap-2 border-t border-[#eef0f4] pt-4 text-[13px] text-[#5b5f6e]">
            <AiIcon className="size-3.5" /> Our recommendation updates as you change these.
          </span>
        </div>
      )}
    </div>
  )
}

/* ---------- the projects, as cards you pick ---------- */

/** The round mark in a card's corner: a navy check when it's in the plan, a plus when it isn't. */
function Tick({ on }: { on: boolean }) {
  return (
    <span className={cn('grid size-8 place-items-center rounded-full shadow-[0_2px_8px_rgba(16,24,40,0.18)] transition-colors', on ? 'bg-[#1b2a52] text-white' : 'bg-white text-[#1b2a52]')}>
      {on ? <Check className="size-4" strokeWidth={2.75} /> : <Plus className="size-4" strokeWidth={2.5} />}
    </span>
  )
}

/** A project card: its picture (an AI preview of the result once it's picked), what it costs and adds. Tap to add or remove. */
function Card({
  on,
  toggle,
  title,
  sub,
  photo,
  after,
  rec,
  cost,
  value,
  late,
  wide,
  children,
}: {
  on: boolean
  toggle: () => void
  title: string
  sub: string
  photo: string
  after?: string
  rec: boolean
  cost: number
  value: number
  late?: boolean
  wide?: boolean
  children?: React.ReactNode
}) {
  return (
    <div className={cn('flex flex-col overflow-hidden rounded-[20px] bg-white transition-shadow', on ? 'shadow-[0_0_0_2px_#1b2a52]' : 'shadow-[0_0_0_1px_#e3e7ef] hover:shadow-[0_0_0_1px_#c9d0dc]')}>
      <button role="checkbox" aria-checked={on} onClick={toggle} className="group flex flex-col text-left">
        <div className={cn('relative w-full overflow-hidden bg-[#f3f5f9]', wide ? 'aspect-[16/9]' : 'aspect-[16/9] @min-[520px]:aspect-[4/3]')}>
          <img src={photo} alt="" className={cn('absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-[1.03]', !on && 'saturate-[.55]')} />
          {after && <img src={after} alt="" className={cn('absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-[1.03]', on ? 'opacity-100' : 'opacity-0')} />}
          {rec && (
            <span className="absolute left-3 top-3">
              <RecTag />
            </span>
          )}
          {after && (
            <span className={cn('absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-[#1b2a52]/80 px-2.5 py-0.5 text-[12px] font-medium leading-5 text-white backdrop-blur-sm transition-opacity duration-500', on ? 'opacity-100' : 'opacity-0')}>
              <Sparkles className="size-3" /> AI preview
            </span>
          )}
          <span className="absolute right-3 top-3">
            <Tick on={on} />
          </span>
        </div>
        <div className="flex flex-col gap-1 px-4 pb-4 pt-3.5">
          <span className="text-[16px] font-medium leading-6">{title}</span>
          <span className="text-[13px] leading-5 text-[#5b5f6e]">{sub}</span>
          <span className={cn('mt-1.5 flex items-baseline justify-between gap-3 text-[14px] tabular-nums transition-opacity', !on && 'opacity-60')}>
            <span className="text-[#1b2a52]">{short(cost)}</span>
            <span className="font-medium text-[var(--green)]">+{short(value)}</span>
          </span>
          {late && on && <span className="text-[12px] font-medium text-[#8a4f0e]">Past your timeline</span>}
        </div>
      </button>
      {on && children && <div className="border-t border-[#eef0f4] px-4 pb-4 pt-3">{children}</div>}
    </div>
  )
}

/** Small round choices inside a picked card: an ADU size, or what to do with the new lot. */
function Pills<T extends string>({ value, set, options, rec, label }: { value: T; set: (v: T) => void; options: { v: T; label: string }[]; rec: T | null; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = o.v === value
        return (
          <button
            key={o.v}
            role="radio"
            aria-checked={on}
            onClick={() => set(o.v)}
            className={cn('flex h-9 items-center gap-1 rounded-full px-3.5 text-[13px] font-medium transition-colors', on ? 'bg-[#1b2a52] text-white' : 'bg-[#f3f5f9] text-[#3d4256] hover:bg-[#e8ecf5]')}
          >
            {o.label}
            {rec === o.v && !on && <AiIcon className="size-3" />}
          </button>
        )
      })}
    </div>
  )
}

function GroupHead({ title, note, onReport }: { title: string; note: string; onReport: () => void }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-[20px] font-medium leading-7">{title}</h2>
        <span className="text-[14px] text-[#5b5f6e]">{note}</span>
      </div>
      <button onClick={onReport} className="group flex items-center gap-1 text-[14px] font-medium text-[var(--blue)] hover:underline">
        See in your report <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
      </button>
    </div>
  )
}

const AFTER: Record<Room, string | undefined> = {
  Kitchen: PLAN.find((r) => r.key === 'kitchen')?.neighborPhoto,
  Bathrooms: PLAN.find((r) => r.key === 'bath')?.neighborPhoto,
  Interiors: PLAN.find((r) => r.key === 'interior')?.neighborPhoto,
}

function Board({ mix, setMix, rec, when, toReport }: { mix: Mix; setMix: (m: Mix) => void; rec: Mix; when: When; toReport: (w: Where) => void }) {
  const aduKey: AduKey = mix.adu ?? rec.adu ?? 'two'
  const splitUse = mix.split ?? rec.split ?? 'sell'
  const a = adu(aduKey)
  const sp = split(splitUse)
  const toggleRoom = (r: Room) => setMix({ ...mix, rooms: mix.rooms.includes(r) ? mix.rooms.filter((x) => x !== r) : [...mix.rooms, r] })
  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col gap-4">
        <GroupHead title="Improve the home" note="Rooms rated Fair to Good. Homes that sold best nearby are Great." onReport={() => toReport('condition')} />
        <div className="grid grid-cols-1 gap-4 @min-[520px]:grid-cols-2 @min-[760px]:grid-cols-3">
          {ROOMS.map((r) => (
            <Card
              key={r.name}
              on={mix.rooms.includes(r.name)}
              toggle={() => toggleRoom(r.name)}
              title={r.name}
              sub={r.work}
              photo={r.photo}
              after={AFTER[r.name]}
              rec={rec.rooms.includes(r.name)}
              cost={r.cost}
              value={r.value}
              late={roomsSpan([r.name])[1] > when}
            />
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <GroupHead title="Build on your land" note="Pick one. Both use your backyard." onReport={() => toReport('land')} />
        <div className="grid grid-cols-1 gap-4 @min-[640px]:grid-cols-2">
          <Card
            wide
            on={!!mix.adu}
            toggle={() => setMix({ ...mix, adu: mix.adu ? null : aduKey, split: null })}
            title="Build an ADU"
            sub={`Rents for ${money(a.rent)} a month · ${span(aduSpan(aduKey))}`}
            photo={aduAfter}
            rec={!!rec.adu}
            cost={a.cost}
            value={a.value}
            late={aduSpan(aduKey)[1] > when}
          >
            <Pills label="ADU size" value={aduKey} set={(k) => setMix({ ...mix, adu: k })} rec={rec.adu} options={ADU_SIZES.map((s) => ({ v: s.key, label: `${s.ft.toLocaleString('en-US')} ft²` }))} />
          </Card>
          <Card
            wide
            on={!!mix.split}
            toggle={() => setMix({ ...mix, split: mix.split ? null : splitUse, adu: null })}
            title="Split the lot"
            sub={`${splitUse === 'sell' ? 'New lot sold as land' : 'New home built and sold'} · ${span(splitSpan(splitUse))}`}
            photo={lotAfter}
            rec={!!rec.split}
            cost={sp.cost}
            value={sp.value}
            late={splitSpan(splitUse)[1] > when}
          >
            <Pills
              label="What to do with the new lot"
              value={splitUse}
              set={(u) => setMix({ ...mix, split: u })}
              rec={rec.split}
              options={[
                { v: 'sell', label: 'Sell the lot' },
                { v: 'build', label: 'Build and sell a home' },
              ]}
            />
          </Card>
        </div>
      </section>
    </div>
  )
}

/* ---------- the summary: your plan next to ours ---------- */

/** Eases a number to its new value, so the return visibly moves as projects are picked. */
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


function Row({ label, mine, ours, delta, tone, custom }: { label: string; mine: string; ours: string; delta?: string; tone?: 'up' | 'down' | 'flat' | 'warn'; custom: boolean }) {
  return (
    <div className={cn('grid items-baseline gap-x-4 border-t border-[#eef0f4] py-3 first:border-t-0', custom ? 'grid-cols-[minmax(0,1fr)_auto_auto]' : 'grid-cols-[minmax(0,1fr)_auto]')}>
      <dt className="text-[15px] text-[#5b5f6e]">{label}</dt>
      <dd className="flex flex-col items-end text-right">
        <span className="text-[16px] font-medium tabular-nums text-[#1b2a52]">{mine}</span>
        {(custom || tone === 'warn') && delta && <span className={cn('text-[12px] font-medium tabular-nums', tone === 'up' ? 'text-[var(--green)]' : tone === 'down' ? 'text-[#b42318]' : tone === 'warn' ? 'text-[#8a4f0e]' : 'text-[#8f94a1]')}>{delta}</span>}
      </dd>
      {custom && <dd className="w-[92px] text-right text-[15px] tabular-nums text-[#8f94a1]">{ours}</dd>}
    </div>
  )
}

function Summary({ mix, mine, ours, goal, when, custom, reset, id }: { mix: Mix; mine: Score; ours: Score; goal: Goal; when: When; custom: boolean; reset: () => void; id?: string }) {
  const [call, setCall] = useState(false)
  const d = (a: number, b: number) => (Math.round(a - b) === 0 ? undefined : signed(a - b))
  const tone = (a: number, b: number) => (a > b ? 'up' : a < b ? 'down' : 'flat') as 'up' | 'down' | 'flat'
  const empty = !mine.months
  const roi = useTween(empty ? 0 : mine.roi)
  return (
    <div id={id} className="flex flex-col overflow-hidden rounded-[24px] border border-[#e3e7ef] bg-white">
      <div className="flex flex-col gap-1 px-6 pt-6">
        <span className="flex items-center justify-between gap-3">
          <span className="text-[13px] font-medium uppercase tracking-[0.1em] text-[#8f94a1]">{custom ? 'Your plan' : 'Recommended plan'}</span>
          {custom ? (
            <button onClick={reset} className="flex items-center gap-1.5 text-[14px] font-medium text-[var(--blue)] hover:underline">
              <RotateCcw className="size-3.5" /> Use ours
            </button>
          ) : (
            <RecTag />
          )}
        </span>
        <span className="text-[18px] font-medium leading-7">{planName(mix)}</span>
      </div>

      {/* the return, the report's headline figure, for both plans */}
      <div className={cn('grid gap-4 px-6 pb-5 pt-4', custom && 'grid-cols-2')}>
        <div className="flex flex-col">
          <span className="flex items-baseline font-medium tabular-nums leading-none text-[var(--green)]">
            <span className="text-[30px]">×</span>
            <span className="text-[48px] tracking-[-0.02em]">{times(roi)}</span>
          </span>
          <span className="mt-2 text-[14px] text-[#5b5f6e]">{custom ? 'Your return' : 'Return on investment'}</span>
        </div>
        {custom && (
          <div className="flex flex-col border-l border-[#e3e7ef] pl-4">
            <span className="flex items-baseline font-medium tabular-nums leading-none text-[#8f94a1]">
              <span className="text-[30px]">×</span>
              <span className="text-[48px] tracking-[-0.02em]">{times(ours.roi)}</span>
            </span>
            <span className="mt-2 flex items-center gap-1 text-[14px] text-[#5b5f6e]">
              <AiIcon className="size-3.5" /> Recommended
            </span>
          </div>
        )}
      </div>

      <dl className="mx-6 flex flex-col border-t border-[#e3e7ef] pt-2">
        {custom && (
          <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-4 pb-1 pt-2 text-[12px] font-medium uppercase tracking-[0.08em] text-[#8f94a1]">
            <span />
            <span className="text-right">Yours</span>
            <span className="w-[92px] text-right">Ours</span>
          </div>
        )}
        <Row custom={custom} label="Investment" mine={money(mine.cost)} ours={short(ours.cost)} delta={d(mine.cost, ours.cost)} tone="flat" />
        <Row custom={custom} label="Value added" mine={'+' + money(mine.value)} ours={short(ours.value)} delta={d(mine.value, ours.value)} tone={tone(mine.value, ours.value)} />
        <Row custom={custom} label="Net gain" mine={(mine.gain < 0 ? '−' : '+') + money(Math.abs(mine.gain))} ours={short(ours.gain)} delta={d(mine.gain, ours.gain)} tone={tone(mine.gain, ours.gain)} />
        {goal !== 'sell' && (mine.rent > 0 || ours.rent > 0) && <Row custom={custom} label="Rent a month" mine={money(mine.rent)} ours={money(ours.rent)} delta={d(mine.rent, ours.rent)} tone={tone(mine.rent, ours.rent)} />}
        <Row custom={custom} label="Timeline" mine={mine.months ? span(mine.months) : '—'} ours={ours.months ? `${ours.months[0]}–${ours.months[1]} mo` : '—'} delta={mine.months && mine.months[1] > when ? 'Longer than your timeline' : undefined} tone="warn" />
      </dl>

      <div className="mt-4 flex flex-col gap-3 bg-[#f6f8fc] px-6 py-5">
        <p className="text-[14px] leading-[22px] text-[#5b5f6e]">{goal === 'sell' ? 'Revive manages design, permits and building, and can cover the cost until you sell.' : 'Revive manages design, permits and building with vetted local teams.'}</p>
        <button onClick={() => setCall(true)} className="group flex h-12 items-center justify-center gap-2 rounded-xl bg-[#1b2a52] text-[16px] font-medium text-white transition-colors hover:bg-[#24366a]">
          Discuss this plan <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </button>
        <span className="text-center text-[12px] text-[#8f94a1]">Sample estimates. Final figures follow a site visit.</span>
      </div>
      {call && <ScheduleCallDialog onClose={() => setCall(false)} />}
    </div>
  )
}

/* ---------- the page ---------- */

/** The plan's state lives with the report, so the report can mark what's in it and it survives going back and forth. */
export function RecommendedPlan({ state, setState, onBack, toReport }: { state: PlanState; setState: (s: PlanState) => void; onBack: () => void; toReport: (w: Where) => void }) {
  const { goal, when, mix } = state
  const rec = recommend(goal, when)
  const setMix = (m: Mix) => setState({ ...state, mix: m })
  const custom = !same(mix, rec)
  const mine = score(mix, goal)
  const ours = score(rec, goal)
  // a new goal or timeline brings a new recommendation, and the plan starts again from it
  const pickGoal = (g: Goal) => setState({ goal: g, when, mix: recommend(g, when) })
  const pickWhen = (w: When) => setState({ goal, when: w, mix: recommend(goal, w) })

  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 pb-32 pt-6 sm:px-10 lg:pb-20 lg:pt-8">
      <AiDefs />
      <button
        onClick={onBack}
        className="group inline-flex h-11 items-center gap-2.5 rounded-full bg-[#f3f5f9] pl-1.5 pr-5 text-[15px] font-medium text-[#1b2a52] ring-1 ring-inset ring-[#e3e7ef] transition-colors hover:bg-[#e8ecf5]"
      >
        <span className="grid size-8 place-items-center rounded-full bg-white shadow-[0_1px_3px_rgba(16,24,40,0.12)]">
          <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
        </span>
        Back to your report
      </button>

      <div className="mt-8 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start xl:gap-16">
        <div className="@container flex min-w-0 flex-col gap-10">
          {/* the plan's name follows what's picked; the goal sits beside it as a button */}
          <header className="flex flex-col gap-5 @min-[720px]:flex-row @min-[720px]:items-end @min-[720px]:justify-between">
            <div className="flex flex-col gap-2">
              <span className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-[0.1em] text-[#5b5f6e]">
                <AiIcon className="size-4" /> {custom ? 'Your plan' : 'Your recommended plan'}
              </span>
              <h1 className="text-[28px] font-medium leading-9 tracking-[-0.01em] @min-[560px]:text-[32px] @min-[560px]:leading-10">{planName(mix)}</h1>
              <span className="text-[15px] text-[#5b5f6e]">
                {custom ? (
                  <button onClick={() => setMix(rec)} className="flex items-center gap-1.5 font-medium text-[var(--blue)] hover:underline">
                    <RotateCcw className="size-3.5" /> Back to our recommendation
                  </button>
                ) : (
                  'Tap a project to add or remove it.'
                )}
              </span>
            </div>
            <GoalsButton goal={goal} when={when} pickGoal={pickGoal} pickWhen={pickWhen} />
          </header>
          <Board mix={mix} setMix={setMix} rec={rec} when={when} toReport={toReport} />
        </div>

        <aside className="lg:sticky lg:top-[108px]">
          <Summary id="plan-summary" mix={mix} mine={mine} ours={ours} goal={goal} when={when} custom={custom} reset={() => setMix(rec)} />
        </aside>
      </div>

      {/* on phones the summary sits after the projects; this bar keeps the headline figures in view */}
      <div className="fixed inset-x-0 bottom-0 z-[900] flex items-center justify-between gap-4 border-t border-[#e3e7ef] bg-white/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <span className="flex flex-col">
          <span className="text-[13px] text-[#5b5f6e]">{custom ? 'Your plan' : 'Recommended plan'}</span>
          <span className="text-[16px] font-medium tabular-nums">
            <span className="text-[var(--green)]">×{mine.months ? times(mine.roi) : '0.00'}</span> · {short(mine.cost)}
          </span>
        </span>
        <button onClick={() => document.getElementById('plan-summary')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className="h-11 rounded-xl bg-[#1b2a52] px-5 text-[15px] font-medium text-white">
          See summary
        </button>
      </div>
    </div>
  )
}
