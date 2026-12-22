import { ArrowRight, Banknote, Check, Gauge, HardHat, LandPlot, PencilRuler, Ruler, Tag } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CompsMap, type MapComp } from '@/components/property/MapPhotos'
import { ConditionBadge } from '@/components/report/ConditionAnalysis'
import { LotPreview } from '@/components/report/LandMap'
import { ScheduleCallDialog } from '@/components/report/ScheduleCall'
import { ADU_COMPS, ADU_MAX, EXTRA, LIVING, OPP_NAV, PER_LOT, SPLIT_COMPS, type OppKey } from '@/data/overview'
import { ADDED, ARV, AS_IS, COST } from '@/data/renovation'
import { BIG_COMPS, COMPS, HOME, HOME_FACTS } from '@/data/reportHome'
import { ALLOWED } from '@/data/scores'
import { cn } from '@/lib/utils'

// Page 0 of the report: the neighbourhood's sales, the property today, and the four things it could become, each
// given the same weight. Nothing here is added up or recommended; the plan lives on its own page.

const fmt = (n: number) => n.toLocaleString('en-US')
const usd = (n: number) => `$${fmt(n)}`

/* ---------- the comps map, with a toggle for which sales it shows ---------- */

type CompSet = 'asis' | 'arv' | 'expand' | 'adu' | 'split'
const tone = (list: MapComp[], t: MapComp['tone']) => list.map((c) => ({ ...c, kind: undefined, tone: t }))
const SETS: { k: CompSet; label: string; list: MapComp[]; to: string; color: string; sample?: boolean }[] = [
  { k: 'asis', label: 'As-is comps', list: COMPS.filter((c) => c.kind !== 'arv'), to: '/report/comps?tab=asis', color: '#8f94a1' },
  { k: 'arv', label: 'ARV comps', list: COMPS.filter((c) => c.kind === 'arv'), to: '/report/comps?tab=arv', color: '#058071' },
  { k: 'expand', label: 'With an expansion', list: tone(BIG_COMPS, 'expand'), to: '/report/comps?size=expanded', color: '#3e62b6' },
  { k: 'adu', label: 'With an ADU', list: tone(ADU_COMPS, 'adu'), to: '/report/comps', color: '#7b5bd6', sample: true },
  { k: 'split', label: 'With a lot split', list: tone(SPLIT_COMPS, 'split'), to: '/report/comps', color: '#b86e12', sample: true },
]

/** The map's key, inside the map: one row per kind of sale, each with its colour, its count and a checkbox to show or hide it. */
function SalesKey({ on, flip }: { on: Set<CompSet>; flip: (k: CompSet) => void }) {
  return (
    <div className="absolute bottom-3 left-3 z-[500] flex flex-col gap-0.5 rounded-2xl bg-white/95 p-2 shadow-[0_2px_12px_rgba(16,24,40,0.14)] backdrop-blur-sm">
      <span className="flex items-center gap-2 px-2 pb-1 pt-0.5 text-[12px] leading-4 text-[#5b5f6e]">
        <span className="size-2.5 rounded-full bg-[var(--blue)] ring-2 ring-white" /> This home
      </span>
      {SETS.map((x) => {
        const checked = on.has(x.k)
        return (
          <button
            key={x.k}
            role="checkbox"
            aria-checked={checked}
            onClick={() => flip(x.k)}
            className="flex items-center gap-2 rounded-lg px-2 py-1 text-left text-[13px] leading-5 transition-colors hover:bg-[#f3f5f9]"
          >
            <span
              className={cn('grid size-4 shrink-0 place-items-center rounded-[4px] border-[1.5px] transition-colors', checked ? 'text-white' : 'border-[#c9cdd6] bg-white')}
              style={checked ? { background: x.color, borderColor: x.color } : undefined}
            >
              {checked && <Check className="size-3" strokeWidth={3} />}
            </span>
            <span className={cn('whitespace-nowrap', checked ? 'text-[var(--ink)]' : 'text-[#8f94a1]')}>{x.label}</span>
            <span className="ml-auto pl-2 text-[12px] tabular-nums text-[#8f94a1]">
              {x.list.length}
              {x.sample && '*'}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function CompsOverview() {
  const [on, setOn] = useState<Set<CompSet>>(() => new Set<CompSet>(['asis', 'arv']))
  const navigate = useNavigate()
  const shown = SETS.filter((x) => on.has(x.k))
  const comps = shown.flatMap((x) => x.list)
  const flip = (k: CompSet) =>
    setOn((s) => {
      const n = new Set(s)
      if (n.has(k)) n.delete(k)
      else n.add(k)
      return n
    })
  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <CompsMap
          key={shown.map((x) => x.k).join()}
          home={HOME}
          comps={comps}
          onOpen={comps.length ? () => navigate(shown.length === 1 ? shown[0].to : '/report/comps') : undefined}
          legend={null}
          className="h-[380px]"
        />
        <SalesKey on={on} flip={flip} />
      </div>
      <p className="text-[12px] leading-[18px] text-[#8f94a1]">* ADU and lot split sales are illustrative until local records are added. Nearby sales don’t confirm what your lot allows.</p>
    </div>
  )
}

/* ---------- the property at a glance ---------- */

/** The top stats in three looks, each on its own link:
 *  1 open row: no card; the as-is value set larger as the anchor, the rest beside it between hairlines
 *  2 soft tiles: four borderless tinted tiles, the as-is value filled navy
 *  3 icon cards: four white cards with an icon chip, built like the tiles in the side panel */
const STATS = Number(import.meta.env.VITE_STATS ?? 1)
const GLANCE: { k: string; label: string; source: string; icon: typeof Tag }[] = [
  { k: 'value', label: 'Estimated as-is value', source: 'Revive estimate from recent sales', icon: Tag },
  { k: 'cond', label: 'Home condition', source: 'Rated from photos and nearby sales', icon: Gauge },
  { k: 'lot', label: 'Lot size', source: 'County record', icon: LandPlot },
  { k: 'floor', label: 'Est. maximum floor area', source: 'Zoning estimate, not confirmed', icon: Ruler },
]
function glanceValue(k: string) {
  if (k === 'value') return usd(AS_IS)
  if (k === 'cond') return <ConditionBadge level={2} tone="navy" who="Your home" bare />
  if (k === 'lot') return `${HOME_FACTS.lot} ft²`
  return `${fmt(ALLOWED)} ft²`
}

function Glance() {
  if (STATS === 2)
    return (
      <div className="grid grid-cols-2 gap-3 @min-[760px]:grid-cols-4">
        {GLANCE.map((g) => {
          const dark = g.k === 'value'
          return (
            <div key={g.k} className={cn('flex min-h-[136px] flex-col justify-between gap-4 rounded-2xl p-5', dark ? 'bg-[#1b2a52] text-white' : 'bg-[#f4f6f9]')}>
              <span className={cn('text-[14px] leading-5', dark ? 'text-[#aebbdc]' : 'text-[#5b5f6e]')}>{g.label}</span>
              <span className="flex flex-col gap-1">
                <span className={cn('flex min-h-9 items-center text-[28px] font-medium leading-9 tracking-[-0.015em] tabular-nums', dark ? 'text-white' : 'text-[#1b2a52]')}>{glanceValue(g.k)}</span>
                <span className={cn('text-[12px] leading-4', dark ? 'text-[#aebbdc]' : 'text-[#8f94a1]')}>{g.source}</span>
              </span>
            </div>
          )
        })}
      </div>
    )
  if (STATS === 3)
    return (
      <div className="grid grid-cols-2 gap-3 @min-[760px]:grid-cols-4">
        {GLANCE.map((g) => {
          const Icon = g.icon
          return (
            <div key={g.k} className="flex flex-col rounded-2xl border border-[#e3e7ef] bg-white p-5">
              <span className="grid size-9 place-items-center rounded-xl bg-[#eef1f7] text-[#1b2a52]">
                <Icon className="size-[18px]" strokeWidth={1.75} />
              </span>
              <span className="mt-4 text-[14px] leading-5 text-[#5b5f6e]">{g.label}</span>
              <span className="mt-1 flex min-h-9 items-center text-[24px] font-medium leading-8 tracking-[-0.01em] tabular-nums text-[#1b2a52]">{glanceValue(g.k)}</span>
              <span className="mt-1 text-[12px] leading-4 text-[#8f94a1]">{g.source}</span>
            </div>
          )
        })}
      </div>
    )
  return (
    // no card: hairlines above and below, the as-is value larger on the left, each source behind a dotted underline
    <div className="grid grid-cols-2 border-y border-[#e3e7ef] @min-[760px]:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
      {GLANCE.map((g, i) => (
        <div key={g.k} className={cn('flex min-w-0 flex-col justify-center gap-1.5 py-6', i > 0 && '@min-[760px]:border-l @min-[760px]:border-[#e3e7ef] @min-[760px]:pl-7', i % 2 === 1 && 'border-l border-[#e3e7ef] pl-5', i >= 2 && 'border-t border-[#e3e7ef] @min-[760px]:border-t-0', i === 2 && '@min-[760px]:pl-7')}>
          <span className="text-[14px] leading-5 text-[#5b5f6e]">
            <span title={g.source} className="cursor-help underline decoration-[#c9cfdb] decoration-dotted underline-offset-4">
              {g.label}
            </span>
          </span>
          <span className={cn('flex items-center font-medium tabular-nums text-[#1b2a52]', i === 0 ? 'min-h-11 text-[36px] leading-[44px] tracking-[-0.02em]' : 'min-h-9 text-[22px] leading-8 tracking-[-0.01em]')}>{glanceValue(g.k)}</span>
        </div>
      ))}
    </div>
  )
}

/* ---------- how Revive helps, for whichever opportunity they choose ---------- */

const HELP = [
  { icon: PencilRuler, title: 'Design', text: 'Plans for updates, an addition, an ADU or a lot split, chosen for what sells nearby.' },
  { icon: HardHat, title: 'Permits and build', text: 'Licensed contractors handle permits, approvals and the work.' },
  { icon: Banknote, title: 'Flexible funding', text: 'Cash out upfront, or defer costs until the work is done or the home sells.' },
]

function ReviveHelp() {
  const [call, setCall] = useState(false)
  return (
    <section className="grid grid-cols-1 gap-8 rounded-[20px] bg-[#f3f5f9] p-6 @min-[860px]:grid-cols-[minmax(0,0.9fr)_minmax(0,2fr)] @min-[860px]:gap-12 @min-[860px]:p-8">
      <div className="flex flex-col items-start gap-5">
        <div className="flex flex-col gap-1.5">
          <h2 className="text-[22px] font-medium leading-8 text-[#1b2a52]">One team takes it from plan to finish</h2>
          <p className="text-[15px] leading-6 text-[#5b5f6e]">Whichever opportunity you choose, Revive handles the work and the funding.</p>
        </div>
        <button onClick={() => setCall(true)} className="flex h-11 items-center gap-2 rounded-xl bg-[#1b2a52] px-5 text-[15px] font-medium text-white transition-colors hover:bg-[#24386b]">
          Schedule a call
        </button>
      </div>
      <ul className="grid grid-cols-1 gap-6 @min-[640px]:grid-cols-3">
        {HELP.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex flex-col gap-3">
            <span className="grid size-10 place-items-center rounded-full bg-white text-[#1b2a52]">
              <Icon className="size-[18px]" strokeWidth={1.75} />
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-[16px] font-semibold text-[#1b2a52]">{title}</span>
              <span className="text-[14px] leading-[22px] text-[#5b5f6e]">{text}</span>
            </span>
          </li>
        ))}
      </ul>
      {call && <ScheduleCallDialog onClose={() => setCall(false)} />}
    </section>
  )
}

/* ---------- the four opportunities ---------- */

function Row({ k, v, sample }: { k: string; v: React.ReactNode; sample?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5 border-t border-[#eef0f4] py-2">
      <dt className="text-[13px] leading-5 text-[#5b5f6e]">{k}</dt>
      <dd className="flex flex-wrap items-center gap-x-2 text-[15px] font-medium leading-6 tabular-nums text-[var(--ink)]">
        {v}
        {sample && <span className="rounded-full bg-[#f0f2f7] px-1.5 py-px text-[11px] font-medium leading-4 text-[#5b5f6e]">Illustrative</span>}
      </dd>
    </div>
  )
}

const CARDS: Record<OppKey, { art: React.ReactNode; chip: string; metric: string; label: string; rows: React.ReactNode; note: string }> = {
  improve: {
    art: <img src={HOME.photos[1].src} alt="" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />,
    chip: 'Your kitchen today',
    metric: `+${usd(ADDED)}`,
    label: 'Potential added value',
    rows: (
      <>
        <Row k="Condition vs. higher-value sales" v={<>Fair <ArrowRight className="size-3.5 text-[#8f94a1]" /> Great</>} />
        <Row k="Value after improvements" v={usd(ARV)} />
      </>
    ),
    note: `Estimated cost ${usd(COST)}, if space allows.`,
  },
  expand: {
    art: <img src={BIG_COMPS[0].photo} alt="" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />,
    chip: 'Larger home sold nearby',
    metric: `${fmt(EXTRA)} ft²`,
    label: 'Est. additional floor area',
    rows: (
      <>
        <Row k="Your living area" v={`${fmt(LIVING)} ft²`} />
        <Row k="Similar homes nearby" v="4,800–5,200 ft²" sample />
      </>
    ),
    note: 'Subject to zoning review and design.',
  },
  adu: {
    art: <LotPreview kind="adu" satellite className="!h-full" />,
    chip: 'A possible ADU spot',
    metric: `Up to ${fmt(ADU_MAX)} ft²`,
    label: 'Potential ADU size',
    rows: (
      <>
        <Row k="Permitted ADUs nearby" v="6 within ½ mile" sample />
        <Row k="Your lot" v={`${HOME_FACTS.lot} ft²`} />
      </>
    ),
    note: 'Extra living space for family, or a rental.',
  },
  split: {
    art: <LotPreview kind="split" satellite className="!h-full" />,
    chip: 'A possible split line',
    metric: '2 lots',
    label: 'Potential configuration',
    rows: (
      <>
        <Row k="SB 9 lot splits nearby" v="3 within 1 mile" sample />
        <Row k="Each new lot" v={`About ${fmt(PER_LOT)} ft²`} />
      </>
    ),
    note: 'Subject to feasibility and a survey.',
  },
}

/** A picture, the name and one number at a glance; hovering or focusing the card turns it to the details behind the number. */
function OppCard({ k, open }: { k: OppKey; open: () => void }) {
  const n = OPP_NAV.find((o) => o.k === k)!
  const c = CARDS[k]
  const cta = (
    <span className="flex items-center gap-1.5 whitespace-nowrap text-[14px] font-medium text-[var(--blue)]">
      {n.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
    </span>
  )
  return (
    <button
      onClick={open}
      className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#e3e7ef] bg-white text-left transition-[border-color,box-shadow] duration-200 hover:border-[#c9d0dc] hover:shadow-[0_10px_28px_rgba(27,42,82,0.09)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue)]/40"
    >
      <span className="relative block aspect-[3/2] w-full overflow-hidden bg-[#f3f5f9]">
        {c.art}
        <span className="absolute bottom-3 left-3 z-[500] rounded-full bg-[#25262c8c] px-2.5 py-1 text-[12px] font-medium text-white backdrop-blur-md">{c.chip}</span>
      </span>
      <span className="flex flex-1 flex-col px-5 pb-4 pt-4">
        <span className="text-[16px] font-medium leading-6 text-[#1b2a52]">{n.title}</span>
        <span className="mt-2 text-[24px] font-medium leading-8 tracking-[-0.01em] tabular-nums text-[#1b2a52]">{c.metric}</span>
        <span className="text-[14px] leading-5 text-[#5b5f6e]">{c.label}</span>
        <span className="mt-auto pt-4">{cta}</span>
      </span>
      {/* the details, over the whole card while it is hovered or focused */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[600] flex translate-y-2 flex-col bg-white px-5 pb-4 pt-4 opacity-0 transition-[opacity,transform] duration-300 ease-out group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100"
      >
        <span className="text-[16px] font-medium leading-6 text-[#1b2a52]">{n.title}</span>
        <span className="mt-1 text-[20px] font-medium leading-7 tracking-[-0.01em] tabular-nums text-[#1b2a52]">{c.metric}</span>
        <dl className="mt-2.5 flex flex-col">{c.rows}</dl>
        <span className="border-t border-[#eef0f4] pt-2 text-[13px] leading-5 text-[#8f94a1]">{c.note}</span>
        <span className="mt-auto pt-4">{cta}</span>
      </span>
    </button>
  )
}

/* ---------- the page ---------- */

export function PropertyOverview({ open }: { open: (k: OppKey) => void }) {
  // the property in one line of facts, then the opportunities front and centre, then the sales behind them
  return (
    <div className="@container flex flex-col gap-12 pb-24">
      <div className="flex flex-col gap-4">
        <h2 className="text-[26px] font-medium leading-9 text-[#1b2a52]">Property overview</h2>
        <Glance />
      </div>

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[22px] font-medium leading-8 text-[#1b2a52]">Explore property opportunities</h2>
          <p className="text-[15px] leading-6 text-[#5b5f6e]">Discover what’s possible based on your property and neighborhood.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 @min-[560px]:grid-cols-2 @min-[960px]:grid-cols-4">
          {OPP_NAV.map((o) => (
            <OppCard key={o.k} k={o.k} open={() => open(o.k)} />
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[22px] font-medium leading-8 text-[#1b2a52]">Nearby sales</h2>
          <p className="text-[15px] leading-6 text-[#5b5f6e]">The neighborhood evidence behind each opportunity. Choose which sales to show.</p>
        </div>
        <CompsOverview />
      </section>

      <ReviveHelp />
    </div>
  )
}
