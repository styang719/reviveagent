import { ArrowLeft, ArrowRight, Check, Clock, Columns2, HousePlus, PaintRoller, RotateCcw, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { ScheduleCallDialog } from '@/components/report/ScheduleCall'
import { ADU_SIZES } from '@/data/lotPlan'
import { HOME_FACTS } from '@/data/reportHome'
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

/* ---------- goals ---------- */

function Choice<T extends string | number>({ label, options, value, set }: { label: string; options: { v: T; label: string }[]; value: T; set: (v: T) => void }) {
  return (
    <div className="flex flex-col gap-2.5 @min-[720px]:flex-row @min-[720px]:items-center @min-[720px]:gap-6">
      <span className="text-[15px] text-[#5b5f6e] @min-[720px]:w-[230px] @min-[720px]:shrink-0">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = o.v === value
          return (
            <button
              key={o.v}
              role="radio"
              aria-checked={on}
              onClick={() => set(o.v)}
              className={cn('h-11 rounded-full px-5 text-[15px] font-medium transition-colors', on ? 'bg-[#1b2a52] text-white' : 'bg-white text-[#3d4256] ring-1 ring-inset ring-[#d5dae3] hover:ring-[#b9c1d0]')}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ---------- why this plan ---------- */

function reasons(mix: Mix, goal: Goal, when: When, s: Score) {
  const out: { text: string; where?: Where }[] = []
  if (mix.rooms.length) out.push({ text: `Your ${mix.rooms.length === 3 ? 'kitchen, baths and interiors are dated. They’re rated Fair to Good' : 'kitchen and baths are dated. They’re rated Fair'}, while the homes that sold best nearby are rated Great.`, where: 'condition' })
  if (mix.split === 'sell') out.push({ text: `Your ${HOME_FACTS.lot} ft² lot can be split under SB 9. The new lot could sell for about ${short(split('sell').value)} as land.`, where: 'land' })
  if (mix.split === 'build') out.push({ text: `Your lot can be split under SB 9, and a new ${split('build').homeFt.toLocaleString('en-US')} ft² home on the back lot could sell for about ${short(split('build').value)}.`, where: 'land' })
  if (mix.adu) {
    const a = ADU_SIZES.find((x) => x.key === mix.adu)!
    out.push({ text: `Your backyard fits a ${a.name.toLowerCase()} ADU of ${a.ft.toLocaleString('en-US')} ft². ${goal === 'live' ? 'It can house family or' : 'It could'} bring in about ${money(adu(mix.adu).rent)} a month.`, where: 'land' })
  }
  if (goal === 'sell') out.push({ text: `It has the best return of any mix that fits your timeline: about ×${times(s.roi)} on ${short(s.cost)}, done in ${span(s.months!)}.` })
  if (goal === 'rent') out.push({ text: `Rented out, the home${mix.adu ? ' and the ADU' : ''} could bring in about ${money(s.rent)} a month, ready in ${span(s.months!)}.` })
  if (goal === 'live') out.push({ text: `It updates the rooms you use most${mix.adu ? ' and adds a second home on your land' : ''}, done in ${span(s.months!)}.` })
  const also =
    goal === 'sell' && when === 6
      ? `Splitting the lot would add about ${short(split('sell').gain)} more, but it takes ${span(splitSpan('sell'))}, longer than your timeline.`
      : goal === 'sell'
        ? `Building a home on the new lot would earn more overall, but it takes ${span(splitSpan('build'))} and returns less for each dollar you put in.`
        : when === 6
          ? `An ADU would add rent, but it takes ${span(aduSpan('two'))} to build, longer than your timeline.`
          : null
  return { out, also }
}

function Why({ mix, goal, when, s, toReport }: { mix: Mix; goal: Goal; when: When; s: Score; toReport: (w: Where) => void }) {
  const { out, also } = reasons(mix, goal, when, s)
  return (
    <section className="flex flex-col gap-5">
      <h2 className="text-[22px] font-medium leading-8">Why we recommend it</h2>
      <ul className="flex flex-col">
        {out.map((r, i) => (
          <li key={i} className="flex gap-4 border-t border-[#e3e7ef] py-4 first:border-t-0 first:pt-0">
            <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-[#dff1ed] text-[#0b6b5f]">
              <Check className="size-3.5" strokeWidth={2.5} />
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-[16px] leading-[26px] text-[var(--ink)]">{r.text}</span>
              {r.where && (
                <button onClick={() => toReport(r.where!)} className="group flex items-center gap-1 self-start text-[14px] font-medium text-[var(--blue)] hover:underline">
                  See in your report <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {also && <p className="rounded-2xl bg-[#f6f8fc] px-5 py-4 text-[14px] leading-[22px] text-[#5b5f6e]">{also}</p>}
    </section>
  )
}

/* ---------- the projects ---------- */

function Switch({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => set(!on)} className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors', on ? 'bg-[#1b2a52]' : 'bg-[#d5dae3] hover:bg-[#c5ccd8]')}>
      <span className={cn('absolute top-1 size-5 rounded-full bg-white shadow-[0_1px_3px_rgba(16,24,40,0.2)] transition-[left]', on ? 'left-6' : 'left-1')} />
    </button>
  )
}

function Project({
  icon: Icon,
  title,
  text,
  on,
  set,
  rec,
  cost,
  value,
  time,
  late,
  note,
  children,
}: {
  icon: typeof PaintRoller
  title: string
  text: string
  on: boolean
  set: (v: boolean) => void
  rec: boolean
  cost: number
  value: number
  time: string
  late: boolean
  note?: string
  children?: React.ReactNode
}) {
  return (
    <div className={cn('flex flex-col rounded-[20px] border bg-white transition-colors', on ? 'border-[#c9d0dc]' : 'border-[#e3e7ef]')}>
      <div className="flex items-start gap-4 p-5 @min-[560px]:p-6">
        <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl transition-colors', on ? 'bg-[#1b2a52] text-white' : 'bg-[#f3f5f9] text-[#5b5f6e]')}>
          <Icon className="size-5" strokeWidth={1.75} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="text-[17px] font-medium leading-7">{title}</span>
            {rec && <RecTag />}
          </span>
          <span className="text-[14px] leading-[22px] text-[#5b5f6e]">{text}</span>
          <span className={cn('mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[14px] tabular-nums', !on && 'opacity-60')}>
            <span>
              <span className="text-[#8f94a1]">Cost </span>
              <span className="font-medium text-[#1b2a52]">{money(cost)}</span>
            </span>
            <span>
              <span className="text-[#8f94a1]">Adds </span>
              <span className="font-medium text-[var(--green)]">+{money(value)}</span>
            </span>
            <span className="flex items-center gap-1.5 text-[#5b5f6e]">
              <Clock className="size-3.5" /> {time}
            </span>
          </span>
          {late && on && <span className="mt-1 text-[13px] font-medium text-[#8a4f0e]">Takes longer than your timeline</span>}
          {note && !on && <span className="mt-1 text-[13px] text-[#8f94a1]">{note}</span>}
        </div>
        <Switch on={on} set={set} label={title} />
      </div>
      {on && children && <div className="border-t border-[#eef0f4] px-5 pb-5 pt-4 @min-[560px]:px-6 @min-[560px]:pb-6 @min-[560px]:pl-[84px]">{children}</div>}
    </div>
  )
}

/** A small choice card inside a project: a size, or what to do with the new lot. */
function Pick({ on, onClick, title, sub, rec }: { on: boolean; onClick: () => void; title: string; sub: string; rec?: boolean }) {
  return (
    <button
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn('flex flex-col items-start gap-0.5 rounded-2xl px-4 py-3 text-left transition-colors', on ? 'bg-[#f3f5f9] ring-[1.5px] ring-inset ring-[#1b2a52]' : 'ring-1 ring-inset ring-[#e3e7ef] hover:ring-[#c9d0dc]')}
    >
      <span className="flex items-center gap-1.5 text-[15px] font-medium leading-6">
        {title}
        {rec && <AiIcon className="size-3.5" />}
      </span>
      <span className="text-[13px] leading-5 text-[#5b5f6e]">{sub}</span>
    </button>
  )
}

function Projects({ mix, setMix, rec, when }: { mix: Mix; setMix: (m: Mix) => void; rec: Mix; when: When }) {
  const rooms = ROOMS.filter((r) => mix.rooms.includes(r.name))
  const shownRooms = rooms.length ? rooms : ROOMS
  const aduKey: AduKey = mix.adu ?? rec.adu ?? 'two'
  const splitUse = mix.split ?? rec.split ?? 'sell'
  const a = adu(aduKey)
  const sp = split(splitUse)
  const toggleRoom = (r: Room) => {
    const next = mix.rooms.includes(r) ? mix.rooms.filter((x) => x !== r) : [...mix.rooms, r]
    setMix({ ...mix, rooms: next })
  }
  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-[22px] font-medium leading-8">Customize your plan</h2>
        <p className="text-[15px] leading-6 text-[#5b5f6e]">Turn projects on or off and adjust them. The summary compares your plan with ours.</p>
      </div>
      <div className="flex flex-col gap-4">
        <Project
          icon={PaintRoller}
          title="Renovate the home"
          text="Bring the rooms up to the homes that sold best nearby."
          on={mix.rooms.length > 0}
          set={(v) => setMix({ ...mix, rooms: v ? (rec.rooms.length ? rec.rooms : ['Kitchen', 'Bathrooms', 'Interiors']) : [] })}
          rec={rec.rooms.length > 0}
          cost={shownRooms.reduce((t, r) => t + r.cost, 0)}
          value={shownRooms.reduce((t, r) => t + r.value, 0)}
          time={span(roomsSpan(mix.rooms.length ? mix.rooms : ['Kitchen']))}
          late={roomsSpan(mix.rooms)[1] > when}
        >
          <div className="flex flex-col">
            {ROOMS.map((r) => {
              const on = mix.rooms.includes(r.name)
              return (
                <label key={r.name} className="flex cursor-pointer items-center gap-3.5 border-t border-[#eef0f4] py-3 first:border-t-0 first:pt-0">
                  <input type="checkbox" checked={on} onChange={() => toggleRoom(r.name)} className="peer sr-only" />
                  <span className={cn('grid size-5 shrink-0 place-items-center rounded-md transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--blue)]', on ? 'bg-[#1b2a52] text-white' : 'ring-[1.5px] ring-inset ring-[#b9c1d0]')}>{on && <Check className="size-3.5" strokeWidth={3} />}</span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-center gap-1.5 text-[15px] font-medium leading-6">
                      {r.name}
                      {rec.rooms.includes(r.name) && <AiIcon className="size-3.5" />}
                    </span>
                    <span className="text-[13px] leading-5 text-[#5b5f6e]">{r.work}</span>
                  </span>
                  <span className="flex flex-col items-end text-[14px] leading-5 tabular-nums">
                    <span className="text-[#1b2a52]">{short(r.cost)}</span>
                    <span className="text-[var(--green)]">+{short(r.value)}</span>
                  </span>
                </label>
              )
            })}
          </div>
        </Project>

        <Project
          icon={HousePlus}
          title="Build an ADU"
          text="A detached home in your backyard, to rent out or house family."
          on={!!mix.adu}
          set={(v) => setMix({ ...mix, adu: v ? aduKey : null, split: v ? null : mix.split })}
          rec={!!rec.adu}
          cost={a.cost}
          value={a.value}
          time={span(aduSpan(aduKey))}
          late={aduSpan(aduKey)[1] > when}
          note={mix.split ? 'Uses the same backyard as the lot split, so turning it on replaces the split.' : undefined}
        >
          <div className="flex flex-col gap-3">
            <div role="radiogroup" aria-label="ADU size" className="grid grid-cols-2 gap-2 @min-[640px]:grid-cols-3 @min-[960px]:grid-cols-5">
              {ADU_SIZES.map((s) => (
                <Pick key={s.key} on={aduKey === s.key} onClick={() => setMix({ ...mix, adu: s.key })} title={`${s.ft.toLocaleString('en-US')} ft²`} sub={s.name} rec={rec.adu === s.key} />
              ))}
            </div>
            <span className="text-[14px] text-[#5b5f6e]">
              Rents for about <span className="font-medium text-[var(--ink)]">{money(a.rent)} a month</span>
            </span>
          </div>
        </Project>

        <Project
          icon={Columns2}
          title="Split the lot"
          text="Divide your lot in two under SB 9, then sell the new lot or build on it."
          on={!!mix.split}
          set={(v) => setMix({ ...mix, split: v ? splitUse : null, adu: v ? null : mix.adu })}
          rec={!!rec.split}
          cost={sp.cost}
          value={sp.value}
          time={span(splitSpan(splitUse))}
          late={splitSpan(splitUse)[1] > when}
          note={mix.adu ? 'Uses the same backyard as the ADU, so turning it on replaces the ADU.' : undefined}
        >
          <div role="radiogroup" aria-label="What to do with the new lot" className="grid grid-cols-1 gap-2 @min-[640px]:grid-cols-2">
            <Pick on={splitUse === 'sell'} onClick={() => setMix({ ...mix, split: 'sell' })} title="Sell the new lot" sub={`About ${short(split('sell').value)} as land, ${span(splitSpan('sell'))}`} rec={rec.split === 'sell'} />
            <Pick on={splitUse === 'build'} onClick={() => setMix({ ...mix, split: 'build' })} title="Build a home and sell it" sub={`About ${short(split('build').value)} when sold, ${span(splitSpan('build'))}`} rec={rec.split === 'build'} />
          </div>
        </Project>
      </div>
    </section>
  )
}

/* ---------- the summary: your plan next to ours ---------- */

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
            <span className="text-[48px] tracking-[-0.02em]">{empty ? '0.00' : times(mine.roi)}</span>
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
        <div className="@container flex min-w-0 flex-col gap-14">
          {/* what we recommend, and for what */}
          <header className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <span className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-[0.1em] text-[#5b5f6e]">
                <AiIcon className="size-4" /> Your recommended plan
              </span>
              <h1 className="text-[32px] font-medium leading-10 tracking-[-0.01em]">{planName(rec)}</h1>
              <p className="max-w-[640px] text-[16px] leading-[26px] text-[#5b5f6e]">The mix of projects with the best return for your goals, built from your property report. Change anything below to compare.</p>
            </div>
            <div className="flex flex-col gap-4 rounded-[20px] bg-[#f6f8fc] p-5 @min-[560px]:p-6">
              <span className="text-[13px] font-medium uppercase tracking-[0.1em] text-[#8f94a1]">Your goals</span>
              <Choice label="What do you plan to do?" options={GOALS.map((g) => ({ v: g.k, label: g.label }))} value={goal} set={pickGoal} />
              <Choice label={GOALS.find((g) => g.k === goal)!.when} options={WHENS} value={when} set={pickWhen} />
            </div>
          </header>

          <Why mix={rec} goal={goal} when={when} s={ours} toReport={toReport} />
          <Projects mix={mix} setMix={setMix} rec={rec} when={when} />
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
