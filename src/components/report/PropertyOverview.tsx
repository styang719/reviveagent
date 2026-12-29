import { ArrowRight, Banknote, Check, ChevronDown, ChevronRight, Columns2, Gauge, Info, HardHat, HousePlus, LandPlot, PencilRuler, Ruler, Scaling, Sparkles, Tag, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CompsMap, type MapComp } from '@/components/property/MapPhotos'
import gridLines from '@/assets/help/grid-lines.svg'
import topo from '@/assets/patterns/topo.svg'
import parcels from '@/assets/patterns/parcels.svg'
import { LotPreview } from '@/components/report/LandMap'
import { ScheduleCallDialog } from '@/components/report/ScheduleCall'
import { Dots } from '@/components/report/ConditionAnalysis'
import { OnlineSourcesLink } from '@/components/report/ValueBreakdown'
import { ADU_COMPS, ADU_MAX, EXTRA, LIVING, OPP_NAV, PER_LOT, SPLIT_COMPS, type OppKey } from '@/data/overview'
import { ADDED, ARV, AS_IS } from '@/data/renovation'
import { BIG_COMPS, COMPS, HOME, HOME_FACTS } from '@/data/reportHome'
import { ALLOWED } from '@/data/scores'
import { ADU_FACTS, ADU_FT, AREA, SPLIT_FACTS, SPLIT_YEAR, DOM, MID_COMPS, MIN_GROUP, RECORDS, SALE_TO_LIST } from '@/data/neighborhood'
import { recommend, score, type Goal } from '@/data/recommendedPlan'
import { cn } from '@/lib/utils'

// Page 0 of the report: the neighbourhood's sales, the property today, and the four things it could become, each
// given the same weight. Nothing here is added up or recommended; the plan lives on its own page.

const fmt = (n: number) => n.toLocaleString('en-US')
const usd = (n: number) => `$${fmt(n)}`

/* ---------- the property at a glance ---------- */

/** One column of the open row: label, the figure, one line that gives it context, and where it comes from. */
const LINK = 'flex w-fit items-center gap-1 text-[14px] font-medium leading-5 text-[var(--blue)] hover:underline'

/** The property at a glance, in two groups: what it's worth (as-is, and in the condition that sells best nearby), and
 *  how much more the lot allows. No card: hairlines above and below, a hairline between the groups. */
/* ---------- price per ft² by condition, for the value boxes ---------- */

const area = (v: string | number) => Number(String(v).replace(/,/g, ''))
const perFtOf = (list: readonly { price: string; sqft: string }[]) => list.reduce((t, c) => t + (parseFloat(c.price.replace(/[$M]/g, '')) * 1e6) / area(c.sqft), 0) / list.length
const FAIR_FT = AS_IS / area(HOME_FACTS.sqft)
const GREAT_FT = perFtOf(COMPS.filter((c) => c.kind === 'arv'))
// what homes in each condition sold for per ft² nearby. Fair is the home's own as-is value, Great the updated homes that
// sold nearby (as on the comps page); the rest follow the pattern of the sales: a small step from Fair to Good, a big
// jump from Good to Great, and little more for Excellent (illustrative where no sale sits in that grade)
const BY_CONDITION = [
  { word: 'Poor', ft: FAIR_FT * 0.86, means: 'Needs major repairs' },
  { word: 'Fair', ft: FAIR_FT, means: 'Livable, dated finishes' },
  { word: 'Good', ft: FAIR_FT * 1.09, means: 'Well kept, few updates' },
  { word: 'Great', ft: GREAT_FT, means: 'Updated, move-in ready' },
  { word: 'Excellent', ft: GREAT_FT * 1.04, means: 'Like new, top finishes' },
] as const
const ftText = (n: number) => `$${Math.round(n).toLocaleString('en-US')}/ft²`

/* ---------- your neighborhood at a glance: four insights above one map ---------- */

/* Every nearby sale appears once on the map, however many insights it fits (a Great home can also have an ADU).
 * With no insight chosen, the map shows them all in one neutral look around this home. Choosing an insight turns the
 * sales that support it teal, still tagged with their price, and dims the rest; it never removes them or leaves the page.
 * The insights only describe the neighborhood. Which sales feed an estimate is stricter and lives on each
 * opportunity's own page. */

type Feature = 'adu' | 'split'
type Sale = MapComp & { features: Feature[]; land: boolean; sample: boolean; ft: number; dom?: number }
type Insight = 'condition' | 'size' | 'adu' | 'split'

const FEATURE_WORD: Record<Feature, string> = { adu: 'ADU', split: 'Lot split' }
const HOME_FT = area(HOME_FACTS.sqft)

// one list, each address once: the report's comps and larger homes, the mid-size sales, and the ADU and lot split examples
const SALES: Sale[] = (() => {
  const all: Sale[] = [
    ...[...COMPS, ...BIG_COMPS].map((c) => ({ ...c, features: [] as Feature[], land: false, sample: false, ft: area(c.sqft) })),
    ...MID_COMPS.map((c) => ({ ...c, features: [] as Feature[], land: false, sample: true, ft: area(c.sqft) })),
    ...ADU_COMPS.map((c) => ({ ...c, features: ['adu'] as Feature[], land: false, sample: true, ft: area(c.sqft) })),
    ...SPLIT_COMPS.map((c) => ({ ...c, features: ['split'] as Feature[], land: true, sample: true, ft: area(c.sqft) })),
  ]
  const seen = new Map<string, Sale>()
  for (const s of all) {
    const had = seen.get(s.address)
    if (had) had.features = [...new Set([...had.features, ...s.features])]
    else seen.set(s.address, { ...s, dom: DOM[s.address] })
  }
  return [...seen.values()]
})()

/** Similar to this home in size (within 20%) and configuration (a main home only, no ADU, not land). */
const similar = (s: Sale) => !s.land && s.features.length === 0 && Math.abs(s.ft - HOME_FT) <= HOME_FT * 0.2

/** The fastest-selling size: sales grouped in 500 ft² bands, only bands with enough sales, lowest median days on
 *  market wins. Bigger is not assumed to be faster; if no band has enough sales there is no answer. */
const median = (xs: number[]) => {
  const v = [...xs].sort((a, b) => a - b)
  const m = Math.floor(v.length / 2)
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2
}
const FASTEST = (() => {
  const bands = new Map<number, number[]>()
  for (const s of SALES) {
    if (s.land || s.dom === undefined) continue
    const lo = Math.floor(s.ft / 500) * 500
    bands.set(lo, [...(bands.get(lo) ?? []), s.dom])
  }
  const ok = [...bands].filter(([, d]) => d.length >= MIN_GROUP).map(([lo, d]) => ({ lo, hi: lo + 500, days: median(d) }))
  return ok.length ? ok.reduce((a, b) => (b.days < a.days ? b : a)) : null
})()

/** The market in four figures, for the first finding: medians over every sale within the area. */
const price = (s: Sale) => parseFloat(s.price.replace(/[$,M]/g, '')) * (s.price.includes('M') ? 1e6 : 1)
const MARKET = (() => {
  const homes = SALES.filter((s) => !s.land)
  return [
    { v: `${Math.round(median(SALES.flatMap((s) => (s.dom === undefined ? [] : [s.dom]))))} days`, l: 'Median time to sell' },
    { v: `$${(median(SALES.map(price)) / 1e6).toFixed(2)}M`, l: 'Median sale price' },
    { v: `${Math.round(SALE_TO_LIST * 100)}%`, l: 'Sale-to-list ratio' },
    { v: `$${fmt(Math.round(median(homes.map((s) => price(s) / s.ft))))}/ft²`, l: 'Median price per ft²' },
  ]
})()

/** Your home against the best-selling condition, for the second finding. */
const VS_BEST: { v: React.ReactNode; l: string }[] = [
  {
    v: (
      <span className="flex items-center gap-2.5">
        Fair <Dots level={2} tone="navy" size={8} />
        <ConditionTip mark={1} />
      </span>
    ),
    l: 'Your home today',
  },
  {
    v: (
      <span className="flex items-center gap-2.5">
        Great <Dots level={4} tone="teal" size={8} />
        <ConditionTip mark={3} />
      </span>
    ),
    l: 'Sells best nearby',
  },
  { v: ftText(FAIR_FT), l: 'Your home’s value' },
  { v: ftText(GREAT_FT), l: 'Great condition' },
]

/** Your home's size against the fastest-selling size, for the third finding. */
const DOMS = SALES.flatMap((s) => (s.dom === undefined || s.land ? [] : [s.dom]))
const FT = <span className="ml-1 text-[14px] font-normal text-[#5b5f6e]">ft²</span>
const VS_SIZE: { v: React.ReactNode; l: string }[] = [
  { v: <span className="whitespace-nowrap">{fmt(LIVING)}{FT}</span>, l: 'Your home' },
  { v: FASTEST ? <span className="whitespace-nowrap">{fmt(FASTEST.lo)}–{fmt(FASTEST.hi)}{FT}</span> : '', l: 'Sells fastest' },
  { v: `${FASTEST?.days ?? ''} days`, l: 'Avg. for this size' },
  { v: `${Math.round(DOMS.reduce((a, b) => a + b, 0) / DOMS.length)} days`, l: 'Avg. for all homes' },
]

/** The homes with an ADU, for the fourth finding. */
const ADU_FIGS: { v: React.ReactNode; l: string }[] = [
  { v: <span className="whitespace-nowrap">{fmt(median(Object.values(ADU_FT)))}{FT}</span>, l: 'Median ADU size' },
  { v: ADU_FACTS.type, l: 'Most common ADU type' },
  { v: <span className="whitespace-nowrap">{fmt(ADU_FACTS.lotFt)}{FT}</span>, l: 'Median lot size' },
  { v: <span className="whitespace-nowrap">${fmt(ADU_FACTS.rent)}<span className="ml-0.5 text-[14px] font-normal text-[#5b5f6e]">/mo</span></span>, l: 'Median ADU rent' },
]

/** The recorded lot splits, for the fifth finding: the lots they made and what those sold for. */
const SPLIT_FIGS: { v: React.ReactNode; l: string }[] = (() => {
  const lots = SALES.filter((s) => s.features.includes('split'))
  return [
    { v: <span className="whitespace-nowrap">{fmt(median(lots.map((s) => s.ft)))}{FT}</span>, l: 'Median new lot size' },
    { v: `$${(median(lots.map(price)) / 1e6).toFixed(2)}M`, l: 'Median new lot price' },
    { v: `${SPLIT_FACTS.lots} lots`, l: 'Most common split' },
    { v: `${SPLIT_FACTS.months} months`, l: 'Time to approve' },
  ]
})()

type Card = {
  k: Insight
  label: string
  metric: string | null // null: no reliable records, so no figure
  support: string
  sample?: boolean
  match: (s: Sale) => boolean
  why: (s: Sale) => string // the sale card's line on why it is highlighted
  shown: string // the map's label while this insight is chosen
}

function insights(): Card[] {
  const pref = (s: Sale) => similar(s) && s.condition === 'Great'
  const inBand = (s: Sale) => !!FASTEST && !s.land && s.ft >= FASTEST.lo && s.ft < FASTEST.hi
  const count = (f: (s: Sale) => boolean) => SALES.filter(f).length
  const has = (k: Feature) => (s: Sale) => s.features.includes(k)
  return [
    {
      k: 'condition',
      label: 'Best-selling condition',
      metric: 'Great condition',
      support: ftText(GREAT_FT),
      match: pref,
      why: (s) => `${s.condition} condition, similar size to yours`,
      shown: `Great condition homes (${count(pref)})`,
    },
    {
      k: 'size',
      label: 'In-demand home size',
      metric: FASTEST ? `${fmt(FASTEST.lo)}–${fmt(FASTEST.hi)} ft²` : null,
      support: FASTEST ? `Avg. ${FASTEST.days} days on market` : 'Not enough recent sales to compare sizes',
      sample: true,
      match: inBand,
      why: () => 'In the fastest-selling size range',
      shown: FASTEST ? `${fmt(FASTEST.lo)}–${fmt(FASTEST.hi)} ft² homes (${count(inBand)})` : '',
    },
    {
      k: 'adu',
      label: 'ADU activity',
      metric: RECORDS.adus ? `${count(has('adu'))} homes` : null,
      support: RECORDS.adus ? 'Documented, nearby' : 'No reliable ADU records for this area yet',
      sample: true,
      match: has('adu'),
      why: () => 'Documented ADU',
      shown: `Homes with a documented ADU (${count(has('adu'))})`,
    },
    {
      k: 'split',
      label: 'Lot split activity',
      metric: RECORDS.splits ? `${count(has('split'))} splits` : null,
      support: RECORDS.splits ? 'Completed, nearby' : 'No reliable subdivision records yet',
      sample: true,
      match: has('split'),
      why: () => 'Recorded lot split',
      shown: `Recorded lot splits (${count(has('split'))})`,
    },
  ]
}

/** How a sale looks on the map: neutral, teal when it fits the chosen insight, a quiet dot when it does not. */
function asMapComp(s: Sale, card: Card | undefined): MapComp {
  const on = card?.match(s)
  return {
    ...s,
    kind: undefined,
    tone: !card ? 'near' : on ? 'match' : 'dim',
    // on the ADU finding the highlighted homes are labelled with their ADU, not their price
    tag:
      card?.k === 'adu' && on && ADU_FT[s.address] ? `${fmt(ADU_FT[s.address])} ft² ADU`
      : card?.k === 'size' && s.dom !== undefined ? `${s.dom} days`
      : card?.k === 'split' && on && SPLIT_YEAR[s.address] ? `Split in ${SPLIT_YEAR[s.address]}`
      : undefined,
    facts: { features: s.features.map((f) => FEATURE_WORD[f]), land: s.land, sample: s.sample, ppsf: !s.land && !s.features.includes('adu'), dom: s.dom, match: card && on ? card.why(s) : undefined },
  }
}

/** The condition scale behind "Best-selling condition": each grade with what it means and what homes in it sold for per
 *  ft² nearby, your home's grade marked, the best-selling one in teal. Opens on hover or keyboard focus of the info
 *  icon; clicking the icon doesn't choose the insight. */
/** `mark` picks the grade to highlight in the list (your home's, unless another is given). */
function ConditionTip({ mark = 1 }: { mark?: number }) {
  const you = 1
  const best = 3
  return (
    <span className="group/tip relative inline-flex" onClick={(e) => e.stopPropagation()}>
      <span tabIndex={0} role="img" aria-label="About the condition scale" className={cn('grid size-4 place-items-center rounded-full outline-none', 'text-[#8f94a1] hover:text-[#1b2a52]', 'focus-visible:ring-2 focus-visible:ring-[var(--blue)]/40')}>
        <Info className="size-3.5" />
      </span>
      <span
        role="tooltip"
        className="pointer-events-none invisible absolute left-1/2 top-full z-30 mt-2 w-[272px] font-normal normal-case tracking-normal -translate-x-1/2 rounded-xl bg-white p-3 text-left opacity-0 shadow-[0_8px_24px_rgba(16,24,40,0.14),0_0_0_1px_rgba(16,24,40,0.06)] transition-opacity group-hover/tip:visible group-hover/tip:opacity-100 group-focus-within/tip:visible group-focus-within/tip:opacity-100"
      >
        {BY_CONDITION.map((b, i) => (
          <span key={b.word} className={cn('flex items-center gap-2 rounded-lg px-2 py-1.5', i === mark && 'bg-[#eef1f7]')}>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className={cn('flex items-center gap-1.5 text-[13px] font-medium leading-5', i === best ? 'text-[#058071]' : 'text-[#1b2a52]')}>
                {b.word}
                {i === you && <span className="rounded-full bg-[#1b2a52] px-1.5 text-[10px] font-medium leading-4 text-white">Your home</span>}
                {i === best && <span className="text-[11px] font-normal leading-4">Sells best</span>}
              </span>
              <span className="text-[11.5px] leading-4 text-[#8f94a1]">{b.means}</span>
            </span>
            <span className={cn('shrink-0 text-[13px] font-medium tabular-nums leading-5', i === best ? 'text-[#058071]' : 'text-[#1b2a52]')}>{ftText(b.ft)}</span>
          </span>
        ))}
      </span>
    </span>
  )
}

/** The faint pattern behind the neighborhood finding, picked at build time while we compare: 1 topographic contour
 *  lines, 2 a fine dot grid, 3 a parcel map of blocks and lots. Each fades out before it reaches the figures. */
const NB_PAT = Number(import.meta.env.VITE_NB_PAT ?? 2)
/** 4 swaps the corner grid lines for a corner patch of fine dots, on the same white panel. */
const NB_GRID = Number(import.meta.env.VITE_NB_GRID ?? 4)
function NbPattern() {
  const fade = '[mask-image:radial-gradient(110%_75%_at_100%_0%,black_0%,transparent_75%)]'
  // grid lines like the closing block's, in one of three treatments (NB_GRID): 1 a white panel with a faint edge and
  // a small patch of grid in the top right corner and a smaller one in the bottom left; 2 a pale blue panel with white grid lines over all of it,
  // fading toward the bottom; 3 a pale blue panel with the closing block's own uneven grid, fading from the top right
  if (NB_PAT === 2) {
    if (NB_GRID === 3)
      return (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] [mask-position:right_top] [mask-repeat:no-repeat] [mask-size:880px_754px]"
          style={{ backgroundImage: 'radial-gradient(100% 85% at 100% 0%, rgba(62,98,182,0.35) 0%, rgba(62,98,182,0) 100%)', maskImage: `url("${gridLines}")`, WebkitMaskImage: `url("${gridLines}")` }}
        />
      )
    return (
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-0 -z-10 rounded-[inherit] bg-[size:32px_32px] bg-[position:-1px_-1px]',
          NB_GRID === 4
            ? 'bg-[size:14px_14px] bg-[position:0_0] [background-image:radial-gradient(circle,rgba(62,98,182,0.32)_1.2px,transparent_1.7px)] [mask-image:radial-gradient(55%_40%_at_100%_0%,black_0%,transparent_100%)]'
            : NB_GRID === 2
            ? '[background-image:linear-gradient(to_right,#fff_1px,transparent_1px),linear-gradient(to_bottom,#fff_1px,transparent_1px)] [mask-image:linear-gradient(to_bottom,black_0%,black_35%,transparent_90%)]'
            : '[background-image:linear-gradient(to_right,rgba(62,98,182,0.18)_1px,transparent_1px),linear-gradient(to_bottom,rgba(62,98,182,0.18)_1px,transparent_1px)] [mask-image:radial-gradient(60%_45%_at_100%_0%,black_0%,transparent_100%),radial-gradient(45%_30%_at_0%_100%,black_0%,transparent_100%)]',
        )}
      />
    )
  }
  return (
    <div
      aria-hidden
      className={cn('pointer-events-none absolute inset-0 -z-10 bg-no-repeat', NB_PAT === 3 ? 'opacity-[0.16]' : 'opacity-[0.24]', NB_PAT === 3 ? 'bg-[position:right_-60px_top_-40px]' : 'bg-[position:right_-90px_top_-40px]', fade)}
      style={{ backgroundImage: `url("${NB_PAT === 3 ? parcels : topo}")` }}
    />
  )
}

/** How the neighborhood tabs look, picked at build time while we compare: 1 underlined label and figure, 2 underlined
 *  labels with the figure read out below, 3 label pills with the figure read out below. */
const NB_LOOK = Number(import.meta.env.VITE_NB_LOOK ?? 7)
/** The finding beside the map with no panel behind it (a look under review). */
const NB_BARE = import.meta.env.VITE_NB_BARE === '1'

function Neighborhood() {
  const [pick, setPick] = useState<Insight | null>(null)
  const navigate = useNavigate()
  const cards = insights()
  const card = cards.find((c) => c.k === pick)
  // on the ADU and lot split findings only the homes they count stay on the map
  // (and on the size finding, land sales, which have no days on market, are left off)
  const comps = (card?.k === 'adu' || card?.k === 'split' ? SALES.filter(card.match) : card?.k === 'size' ? SALES.filter((s) => s.dom !== undefined) : SALES).map((s) => asMapComp(s, card))
  const legend = (
    <>
      <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[#1b2a52]" /> This home</span>
      {card ? (
        <>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[#058071]" /> {card.shown}</span>
        </>
      ) : (
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[#8f94a1]" /> Nearby sales ({SALES.length})</span>
      )}
    </>
  )
  // "All sales" comes first, so one tab is always chosen and the row reads as tabs
  const tabs: { k: Insight | null; label: string; short: string; metric: string; support: string }[] = [
    { k: null, label: 'All nearby sales', short: 'All sales', metric: `${SALES.length} homes`, support: `Over the past ${AREA.salesMonths} months` },
    ...cards.map((c) => ({ k: c.k as Insight | null, label: c.label, short: SHORT_TAB[c.k], metric: c.metric ?? 'Not available', support: c.support })),
  ]
  const now = tabs.find((t) => t.k === pick) ?? tabs[0]
  const map = (cls: string) => (
    <CompsMap
      home={HOME}
      comps={comps}
      lots
      outline={card?.k === 'split' ? comps.map(() => true) : undefined}
      onOpen={() => navigate('/report/comps')}
      openLabel="Explore comparable homes"
      legend={legend}
      className={cn('isolate h-[380px] rounded-2xl border-[#e3e7ef] @min-[860px]/sales:h-[480px]', cls)}
    />
  )
  const head = (
    <div className="flex flex-col gap-0.5">
      <h2 className="text-[22px] font-medium leading-8 text-[#1b2a52]">Your neighborhood at a glance</h2>
      <p className="text-[15px] leading-6 text-[#5b5f6e]">See how your home compares and explore what’s happening nearby.</p>
    </div>
  )
  // the one-finding-at-a-time look goes without the footnote
  const note = NB_LOOK === 7 ? null : (
    <p className="text-[12px] leading-[18px] text-[#8f94a1]">
      Everything within {AREA.miles} mile of your home. Condition and size: comparable sales over the past {AREA.salesMonths} months. ADUs: added over the
      past {AREA.aduYears} years. Lot splits: completed over the past {AREA.splitYears} years. Lots that could have an ADU or split are not counted.
    </p>
  )
  /** the chosen tab's figure, said once in one line */
  const readout = (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span className="relative z-20 flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-[0.06em] text-[#5b5f6e]">
        {now.label}
        {now.k === 'condition' && <ConditionTip />}
      </span>
      <span className="text-[24px] font-medium leading-8 tracking-[-0.015em] text-[#1b2a52]">{now.metric}</span>
      <span className="text-[15px] leading-6 text-[#5b5f6e]">{now.support}</span>
    </div>
  )

  const step = (d: number) => {
    const i = tabs.findIndex((t) => t.k === pick)
    setPick(tabs[(i + d + tabs.length) % tabs.length].k)
  }
  const headline = (t: (typeof tabs)[number]) =>
    t.k === null ? `${t.metric} sold within ${AREA.miles === 1 ? 'a mile' : `${AREA.miles} miles`} over the last ${AREA.salesMonths === 12 ? 'year' : `${AREA.salesMonths} months`}`
    : t.k === 'condition' ? `${t.metric} homes sold for more`
    : t.k === 'size' ? `Homes between ${t.metric} sell fastest`
    : t.k === 'adu' ? `${t.metric} nearby added ADUs in ${AREA.aduYears} years`
    : `${t.metric.replace('splits', 'lots')} nearby were split in the past ${AREA.splitYears} years`

  // 5: a navy frame. The figures run across the top as large numbers between hairlines; the chosen one lights up
  // with a teal rule, the map sits inside the frame beneath them
  if (NB_LOOK === 5)
    return (
      <div className="@container/sales flex flex-col gap-4">
        {head}
        <div className="flex flex-col gap-3 rounded-[28px] bg-[#1b2a52] p-3">
          <div className="grid grid-cols-2 @min-[620px]/sales:grid-cols-3 @min-[860px]/sales:grid-cols-[minmax(0,0.85fr)_minmax(0,1.2fr)_minmax(0,1.05fr)_minmax(0,1fr)_minmax(0,1.05fr)]">
            {tabs.map((t, i) => {
              const on = pick === t.k
              return (
                <button
                  key={t.label}
                  aria-pressed={on}
                  onClick={() => setPick(t.k)}
                  className={cn('group relative flex min-w-0 flex-col px-5 pb-5 pt-6 text-left', i > 0 && '@min-[860px]/sales:border-l @min-[860px]/sales:border-white/10', t.k === 'condition' && 'z-20')}
                >
                  <span className={cn('absolute left-5 right-5 top-0 h-[3px] rounded-b-full transition-colors', on ? 'bg-[#3fb8a6]' : 'bg-transparent group-hover:bg-white/20')} aria-hidden />
                  <span className={cn('flex items-center gap-1.5 text-[11.5px] font-medium uppercase leading-5 tracking-[0.06em] transition-colors [&_[role=img]]:text-white/50 [&_[role=img]:hover]:text-white', on ? 'text-[#7fd3c6]' : 'text-white/50 group-hover:text-white/75')}>
                    <span>{t.label}</span>
                    {t.k === 'condition' && <ConditionTip />}
                  </span>
                  <span className={cn('mt-2 truncate text-[22px] font-medium leading-8 tracking-[-0.02em] transition-colors', on ? 'text-white' : 'text-white/70 group-hover:text-white')}>{t.metric}</span>
                  <span className={cn('mt-0.5 text-[13.5px] leading-5 transition-colors', on ? 'text-white/70' : 'text-white/45')}>{t.support}</span>
                </button>
              )
            })}
          </div>
          {map('rounded-[20px] border-0')}
        </div>
        {note}
      </div>
    )

  // 6: the map is the section. A frosted bar docked along its foot holds the figures; the chosen one carries a teal rule
  if (NB_LOOK === 6)
    return (
      <div className="@container/sales flex flex-col gap-4">
        {head}
        <div className="relative">
          <CompsMap
            home={HOME}
            comps={comps}
            lots
            outline={card?.k === 'split' ? comps.map(() => true) : undefined}
            onOpen={() => navigate('/report/comps')}
            openLabel="Explore comparable homes"
            legend={null}
            className="isolate h-[420px] rounded-[24px] border-[#e3e7ef] @min-[860px]/sales:h-[600px]"
          />
          <div className="relative z-10 mt-3 grid grid-cols-2 overflow-visible rounded-[20px] border border-white/60 bg-white/85 p-1.5 shadow-[0_12px_40px_rgba(16,24,40,0.16)] backdrop-blur-md @min-[620px]/sales:grid-cols-3 @min-[860px]/sales:absolute @min-[860px]/sales:inset-x-4 @min-[860px]/sales:bottom-4 @min-[860px]/sales:right-[68px] @min-[860px]/sales:mt-0 @min-[860px]/sales:grid-cols-5">
            {tabs.map((t) => {
              const on = pick === t.k
              return (
                <button
                  key={t.label}
                  aria-pressed={on}
                  onClick={() => setPick(t.k)}
                  className={cn('group relative flex min-w-0 flex-col rounded-[14px] px-4 py-3 text-left transition-colors', t.k === 'condition' && 'z-20', on ? 'bg-white shadow-[0_1px_3px_rgba(16,24,40,0.08)]' : 'hover:bg-white/70')}
                >
                  <span className={cn('flex items-center gap-1.5 text-[11px] font-medium uppercase leading-5 tracking-[0.06em]', on ? 'text-[#058071]' : 'text-[#5b5f6e]')}>
                    {on && <span className="size-1.5 rounded-full bg-[#058071]" aria-hidden />}
                    <span className="truncate">{t.short}</span>
                    {t.k === 'condition' && <ConditionTip />}
                  </span>
                  <span className="truncate text-[19px] font-medium leading-7 tracking-[-0.01em] text-[#1b2a52]">{t.metric}</span>
                  <span className="truncate text-[12.5px] leading-[18px] text-[#5b5f6e]">{t.support}</span>
                </button>
              )
            })}
          </div>
        </div>
        {note}
      </div>
    )

  // 7: one finding at a time, told large beside the map, stepped through like a story
  if (NB_LOOK === 7) {
    const i = Math.max(0, tabs.findIndex((t) => t.k === pick))
    return (
      <div className="@container/sales flex flex-col gap-6">
        {head}
        <div className="grid grid-cols-1 gap-3 @min-[860px]/sales:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
          <div className={cn('relative isolate z-10 flex flex-col gap-9', NB_BARE ? 'py-6 pr-8' : cn('rounded-[24px] p-8', NB_PAT === 2 && (NB_GRID === 2 || NB_GRID === 3) ? 'bg-[var(--brand-primary-subtle)]' : 'border border-[#e3e7ef] bg-white'))}>
            {!NB_BARE && <NbPattern />}
            <div className="flex flex-col gap-5">
              <span className="relative z-20 flex items-center gap-2.5 text-[12px] font-medium uppercase tracking-[0.06em] text-[#5b5f6e]">
                <span className="tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                {now.label}
              </span>
              <p key={now.label} className="rv-fade text-[26px] font-medium leading-[34px] tracking-[-0.02em] text-[#1b2a52]">{headline(now)}.</p>
            </div>
            {/* the figures sit at the foot of the panel, just above the steppers */}
            {(now.k !== 'size' || FASTEST) && (
                <dl key={`${now.label} figures`} className="rv-fade relative z-20 mt-auto grid grid-cols-[auto_auto] justify-start gap-x-20 gap-y-5">
                  {(now.k === null ? MARKET : now.k === 'condition' ? VS_BEST : now.k === 'adu' ? ADU_FIGS : now.k === 'split' ? SPLIT_FIGS : VS_SIZE).map((m) => (
                    <div key={m.l} className="flex flex-col gap-1">
                      <dd className="text-[20px] font-medium leading-7 tracking-[-0.01em] tabular-nums text-[#1b2a52]">{m.v}</dd>
                      <dt className="text-[13.5px] leading-5 text-[#5b5f6e]">{m.l}</dt>
                    </div>
                  ))}
                </dl>
            )}
            <div className="flex items-center justify-between gap-4">
              <div className="flex gap-1.5">
                {tabs.map((t) => (
                  <button
                    key={t.label}
                    aria-label={t.label}
                    aria-pressed={pick === t.k}
                    onClick={() => setPick(t.k)}
                    className={cn('h-1.5 rounded-full transition-all', pick === t.k ? 'w-8 bg-[#1b2a52]' : 'w-3 bg-[#c9d0dc] hover:bg-[#8f94a1]')}
                  />
                ))}
              </div>
              <div className="flex gap-2">
                <button onClick={() => step(-1)} aria-label="Previous" className="grid size-11 place-items-center rounded-full border border-[#d5dae4] bg-white text-[#1b2a52] transition-colors hover:border-[#1b2a52]">
                  <ArrowRight className="size-4 rotate-180" />
                </button>
                <button onClick={() => step(1)} aria-label="Next" className="grid size-11 place-items-center rounded-full bg-[#1b2a52] text-white transition-colors hover:bg-[#24386b]">
                  <ArrowRight className="size-4" />
                </button>
              </div>
            </div>
          </div>
          {map('rounded-[24px] @min-[860px]/sales:h-auto @min-[860px]/sales:min-h-[500px]')}
        </div>
        {note}
      </div>
    )
  }

  // 4: underlined tabs with the label, the figure and one line under it (the one kept)
  if (NB_LOOK === 4)
    return (
      <div className="@container/sales flex flex-col gap-4">
        {head}
        <div role="tablist" aria-label="Neighborhood insights" className="grid grid-cols-2 border-b border-[#e3e7ef] @min-[620px]/sales:grid-cols-3 @min-[860px]/sales:grid-cols-[minmax(0,0.85fr)_minmax(0,1.2fr)_minmax(0,1.05fr)_minmax(0,1fr)_minmax(0,1.05fr)]">
          {tabs.map((t) => {
            const on = pick === t.k
            return (
              <button
                key={t.label}
                role="tab"
                aria-selected={on}
                onClick={() => setPick(t.k)}
                className={cn('group relative -mb-px flex min-w-0 flex-col border-b-[3px] px-1 pb-4 pr-4 pt-1 text-left transition-colors', t.k === 'condition' && 'z-20', on ? 'border-[#1b2a52]' : 'border-transparent hover:border-[#c9d0dc]')}
              >
                <span className={cn('flex items-center gap-1.5 text-[11.5px] font-medium uppercase leading-5 tracking-[0.05em]', on ? 'text-[#1b2a52]' : 'text-[#8f94a1] group-hover:text-[#5b5f6e]')}>
                  <span>{t.label}</span>
                  {t.k === 'condition' && <ConditionTip />}
                </span>
                <span className={cn('mt-1 truncate text-[20px] font-medium leading-7 tracking-[-0.01em] transition-colors', on ? 'text-[#1b2a52]' : 'text-[#5b5f6e] group-hover:text-[#1b2a52]')}>{t.metric}</span>
                <span className="text-[13px] leading-5 text-[#8f94a1]">{t.support}</span>
              </button>
            )
          })}
        </div>
        {map('')}
        {note}
      </div>
    )

  // 1: underlined tabs holding only the label and the figure; what the figure means goes in the map's legend
  if (NB_LOOK === 1)
    return (
      <div className="@container/sales flex flex-col gap-4">
        {head}
        <div role="tablist" aria-label="Neighborhood insights" className="flex gap-8 overflow-x-auto border-b border-[#e3e7ef]">
          {tabs.map((t) => {
            const on = pick === t.k
            return (
              <button
                key={t.label}
                role="tab"
                aria-selected={on}
                onClick={() => setPick(t.k)}
                className={cn('group relative -mb-px flex shrink-0 flex-col border-b-[3px] pb-3 text-left transition-colors', t.k === 'condition' && 'z-20', on ? 'border-[#1b2a52]' : 'border-transparent hover:border-[#c9d0dc]')}
              >
                <span className={cn('flex items-center gap-1.5 text-[13px] leading-5 transition-colors', on ? 'text-[#1b2a52]' : 'text-[#8f94a1] group-hover:text-[#5b5f6e]')}>
                  {t.short}
                  {t.k === 'condition' && <ConditionTip />}
                </span>
                <span className={cn('text-[20px] font-medium leading-7 tracking-[-0.01em] transition-colors', on ? 'text-[#1b2a52]' : 'text-[#5b5f6e] group-hover:text-[#1b2a52]')}>{t.metric}</span>
              </button>
            )
          })}
        </div>
        {map('')}
        {note}
      </div>
    )

  // 2: short label tabs, underlined, and the chosen figure read out once below them
  if (NB_LOOK === 2)
    return (
      <div className="@container/sales flex flex-col gap-4">
        {head}
        <div role="tablist" aria-label="Neighborhood insights" className="flex gap-7 overflow-x-auto border-b border-[#e3e7ef]">
          {tabs.map((t) => {
            const on = pick === t.k
            return (
              <button
                key={t.label}
                role="tab"
                aria-selected={on}
                onClick={() => setPick(t.k)}
                className={cn('-mb-px shrink-0 border-b-[3px] pb-3 pt-1 text-[16px] font-medium transition-colors', on ? 'border-[#1b2a52] text-[#1b2a52]' : 'border-transparent text-[#8f94a1] hover:border-[#c9d0dc] hover:text-[#1b2a52]')}
              >
                {t.short}
              </button>
            )
          })}
        </div>
        {readout}
        {map('')}
        {note}
      </div>
    )

  // 3: short labels as pills, the chosen one navy, and the chosen figure read out once below them
  return (
    <div className="@container/sales flex flex-col gap-4">
      {head}
      <div role="tablist" aria-label="Neighborhood insights" className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const on = pick === t.k
          return (
            <button
              key={t.label}
              role="tab"
              aria-selected={on}
              onClick={() => setPick(t.k)}
              className={cn('h-10 rounded-full border px-4 text-[15px] font-medium transition-colors', on ? 'border-[#1b2a52] bg-[#1b2a52] text-white' : 'border-[#e3e7ef] bg-white text-[#1b2a52] hover:border-[#c9d0dc]')}
            >
              {t.short}
            </button>
          )
        })}
      </div>
      {readout}
      {map('')}
      {note}
    </div>
  )
}

const SHORT_TAB: Record<Insight, string> = { condition: 'Condition', size: 'Home size', adu: 'ADUs', split: 'Lot splits' }

/** Every graph in the boxes takes this space, so the three line up; each box centres it vertically. */
const GRAPH = 'h-[164px] w-[34%] min-w-[112px] shrink-0'

/** Bars for the five condition grades, their height from what homes in each grade sold for per ft² nearby (measured
 *  from a floor, so the gaps read). The home's grade is filled and tagged "You"; the grade that sells best is tagged
 *  "Sells best" in teal; a caption under the bars says what they measure. Hovering or focusing a bar names it and its
 *  price in a tooltip. */
/** True once the element has come into view (on landing, or when scrolled to), so a graph can draw itself in once. */
function useSeen<T extends Element>() {
  const ref = useRef<T>(null)
  // with reduced motion asked for, the graphs simply start drawn
  const [seen, setSeen] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true)
          io.disconnect()
        }
      },
      { threshold: 0.4 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [seen])
  return [ref, seen] as const
}

/** How the two marked bars are named: 1 a key under the bars, 2 plain words above them, 3 plain words plus a dashed
 *  line at your home's level running across, so the gap up to the bar that sells best reads at a glance. */
const BAR_LOOK = Number(import.meta.env.VITE_BAR_LOOK ?? 1)

function ConditionBars({ mark }: { mark?: 'best' }) {
  const [hover, setHover] = useState<number | null>(null)
  const [ref, seen] = useSeen<HTMLDivElement>()
  const floor = BY_CONDITION[0].ft * 0.75
  const top = Math.max(...BY_CONDITION.map((b) => b.ft))
  const you = 1
  const best = mark === 'best' ? 3 : -1
  const heightOf = (b: (typeof BY_CONDITION)[number]) => Math.round(((b.ft - floor) / (top - floor)) * 85)
  return (
    <div ref={ref} className={cn(GRAPH, 'flex flex-col')}>
      <div className="relative flex flex-1 items-end gap-1.5" onMouseLeave={() => setHover(null)}>
        {BAR_LOOK === 3 && (
          <span
            className="pointer-events-none absolute right-0 left-[20%] z-[1] border-t border-dashed border-[#1b2a52]/45"
            style={{ bottom: `${Math.round(((BY_CONDITION[you].ft - floor) / (top - floor)) * 85)}%` }}
          />
        )}
        {BY_CONDITION.map((b, i) => {
          const h = heightOf(b)
          return (
            <span
              key={b.word}
              tabIndex={0}
              role="img"
              aria-label={`${b.word} condition: ${ftText(b.ft)}${i === you ? ', your home' : ''}${i === best ? ', sells best nearby' : ''}`}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              className="relative flex h-full flex-1 items-end outline-none"
            >
              <span
                className={cn(
                  'w-full rounded-[5px] transition-[height,background-color] duration-[1300ms,200ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
                  i === you ? 'bg-[#1b2a52]' : i === best ? (i === hover ? 'bg-[#86cabe]' : 'bg-[#a6dad1]') : i === hover ? 'bg-[#d5dae6]' : 'bg-[#eef0f5]',
                )}
                style={{ height: seen ? `${h}%` : '0%', transitionDelay: seen && hover === null ? `${150 + i * 130}ms, 0ms` : '0ms' }}
              />
              {BAR_LOOK !== 1 && (i === you || i === best) && i !== hover && (
                <span
                  className={cn(
                    'pointer-events-none absolute left-1/2 z-[2] -translate-x-1/2 text-center text-[11px] font-semibold leading-[13px] whitespace-nowrap',
                    i === best ? 'text-[var(--green)]' : 'text-[#1b2a52]',
                  )}
                  style={{ bottom: `calc(${h}% + 4px)` }}
                >
                  {i === best ? <>Sells<br />best</> : 'You'}
                </span>
              )}
              {i === hover && (
                // centred over the hovered bar, free to run past the chart, with a pointer down to the bar
                <span
                  className="pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 rounded-lg bg-[#1b2a52] px-2.5 py-1.5 text-center whitespace-nowrap text-white shadow-[0_6px_16px_rgba(27,42,82,0.22)]"
                  style={{ bottom: `calc(${h}% + 9px)` }}
                >
                  <span className="block text-[13px] font-semibold leading-4 tabular-nums">
                    {b.word} · {ftText(b.ft)}
                  </span>
                  <span className="block text-[12px] leading-4 text-white/75">{b.means}</span>
                  <span className="absolute top-full left-1/2 h-1.5 w-3 -translate-x-1/2 bg-[#1b2a52] [clip-path:polygon(0_0,100%_0,50%_100%)]" />
                </span>
              )}
            </span>
          )
        })}
      </div>
      {BAR_LOOK === 1 && (
        <span className="mt-2 flex justify-center gap-3 text-[11px] font-medium leading-4 whitespace-nowrap text-[#3d4357]">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px] bg-[#1b2a52]" />You</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px] bg-[#a6dad1]" />Sells best</span>
        </span>
      )}
      <span className={cn('text-center text-[11px] leading-4 whitespace-nowrap text-[#8f94a1]', BAR_LOOK === 1 ? 'mt-0.5' : 'mt-1.5')}>$/ft² by condition</span>
    </div>
  )
}

// the home's estimated value each year, and the years it sold (illustrative history ending at today's as-is value)
const HISTORY = [
  { year: 2016, value: 2_550_000 },
  { year: 2017, value: 2_700_000 },
  { year: 2018, value: 2_860_000, sold: true },
  { year: 2019, value: 2_830_000 },
  { year: 2020, value: 3_050_000 },
  { year: 2021, value: 3_260_000 },
  { year: 2022, value: 3_620_000, sold: true },
  { year: 2023, value: 3_410_000 },
  { year: 2024, value: 3_620_000 },
  { year: 2025, value: 3_780_000 },
  { year: 2026, value: AS_IS },
] as const

/** Which look the value chart takes: 1 a soft filled area, 2 a plain line over a light value scale, 3 a line with its
 *  start and today's value labelled. */
const LINE_LOOK = Number(import.meta.env.VITE_LINE_LOOK ?? 2)

/** A smooth path through the points that never overshoots them (monotone cubic), so the curve reads calm. */
function monotone(pts: readonly (readonly [number, number])[]) {
  const n = pts.length
  const d = pts.slice(1).map(([x1, y1], i) => (y1 - pts[i][1]) / (x1 - pts[i][0]))
  const m = pts.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2))
  let path = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i]
    const [x1, y1] = pts[i + 1]
    const h = (x1 - x0) / 3
    path += ` C${(x0 + h).toFixed(1)},${(y0 + m[i] * h).toFixed(1)} ${(x1 - h).toFixed(1)},${(y1 - m[i + 1] * h).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`
  }
  return path
}

/** Ten years of the home's value as a smooth line ending at today. Moving across it shows a guide, the year's dot and
 *  its value (and whether it sold) in a tooltip; the arrow keys step through the years. */
function ValueHistory() {
  const [on, setOn] = useState<number | null>(null)
  const [ref, seen] = useSeen<HTMLDivElement>()
  const W = 104
  const H = 104
  const padX = 4
  const padTop = LINE_LOOK === 3 ? 20 : 8
  const padRight = LINE_LOOK === 2 ? 24 : padX
  const lo = LINE_LOOK === 2 ? 2_000_000 : Math.min(...HISTORY.map((h) => h.value)) * 0.92
  const hi = LINE_LOOK === 2 ? 4_000_000 : Math.max(...HISTORY.map((h) => h.value))
  const last = HISTORY.length - 1
  const x = (i: number) => padX + (i / last) * (W - padX - padRight)
  const y = (v: number) => padTop + (1 - (v - lo) / (hi - lo)) * (H - padTop - 4)
  const pts = HISTORY.map((h, i) => [x(i), y(h.value)] as const)
  const line = monotone(pts)
  const pick = (clientX: number, el: Element) => {
    const r = el.getBoundingClientRect()
    const rel = ((clientX - r.left) / r.width) * W
    setOn(Math.max(0, Math.min(last, Math.round((rel - padX) / ((W - padX - padRight) / last)))))
  }
  const pctX = (i: number) => `${(x(i) / W) * 100}%`
  const pctY = (v: number) => `${(y(v) / H) * 100}%`
  const h = on === null ? null : HISTORY[on]
  const end = HISTORY[last]
  return (
    <div ref={ref} className={cn(GRAPH, 'flex flex-col')}>
      <div
        className="relative flex-1 outline-none"
        tabIndex={0}
        role="img"
        aria-label={`Value history: ${HISTORY.map((p) => `${p.year} ${m2(p.value)}${'sold' in p ? ' (sold)' : ''}`).join(', ')}`}
        onMouseMove={(e) => pick(e.clientX, e.currentTarget)}
        onMouseLeave={() => setOn(null)}
        onFocus={() => setOn(last)}
        onBlur={() => setOn(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setOn((i) => Math.max(0, (i ?? last) - 1))
          if (e.key === 'ArrowRight') setOn((i) => Math.min(last, (i ?? last) + 1))
        }}
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="absolute inset-0 size-full overflow-visible transition-[clip-path] delay-150 duration-[1900ms] ease-[cubic-bezier(0.45,0,0.2,1)]"
          style={{ clipPath: seen ? 'inset(-10px -10px -10px -10px)' : 'inset(-10px 100% -10px -10px)' }}
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="value-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#058071" stopOpacity={LINE_LOOK === 1 ? 0.24 : 0.08} />
              <stop offset="100%" stopColor="#058071" stopOpacity="0" />
            </linearGradient>
          </defs>
          {LINE_LOOK === 1 &&
            [0.25, 0.5, 0.75].map((f) => (
              <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} stroke="#eef0f5" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
            ))}
          {LINE_LOOK === 2 &&
            [2_000_000, 3_000_000, 4_000_000].map((v) => (
              <line key={v} x1={0} x2={W - padRight + 4} y1={y(v)} y2={y(v)} stroke="#eef0f5" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            ))}
          {LINE_LOOK !== 2 && <path d={`${line} L${x(last)},${H} L${x(0)},${H} Z`} fill="url(#value-fill)" />}
          <path
            d={line}
            fill="none"
            stroke="#058071"
            strokeWidth={LINE_LOOK === 1 ? 2.5 : 1.75}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          {on !== null && <line x1={x(on)} x2={x(on)} y1={0} y2={H} stroke="#c9cfdf" strokeWidth="1" strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />}
        </svg>
        {/* the value scale, outside the line on the right */}
        {LINE_LOOK === 2 &&
          [2, 3, 4].map((v) => (
            <span key={v} className="pointer-events-none absolute right-0 -translate-y-1/2 text-[10px] leading-3 tabular-nums text-[#8f94a1]" style={{ top: pctY(v * 1e6) }}>
              ${v}M
            </span>
          ))}
        {/* start and today labelled */}
        {LINE_LOOK === 3 && on === null && (
          <>
            <span className="pointer-events-none absolute pt-2 text-[10px] leading-3 tabular-nums text-[#8f94a1]" style={{ left: 0, top: pctY(HISTORY[0].value) }}>
              {m2(HISTORY[0].value)}
            </span>
            <span className="pointer-events-none absolute right-0 -translate-y-full pb-2 text-[11px] font-semibold leading-3 tabular-nums text-[var(--green)]" style={{ top: pctY(end.value) }}>
              {m2(end.value)}
            </span>
          </>
        )}
        {/* dots drawn in HTML so they stay round however the chart is stretched */}
        {LINE_LOOK === 3 && (
          <span className="pointer-events-none absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#8f94a1] ring-[1.5px] ring-white" style={{ left: pctX(0), top: pctY(HISTORY[0].value) }} />
        )}
        {on !== last && (
          <span
            className={cn(
              'pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full',
              LINE_LOOK === 1 && 'size-2 bg-[var(--green)] shadow-[0_0_0_4px_rgba(5,128,113,0.16)]',
              LINE_LOOK === 2 && 'size-2 border-2 border-[var(--green)] bg-white',
              LINE_LOOK === 3 && 'size-1.5 bg-[var(--green)] ring-[1.5px] ring-white',
            )}
            style={{ left: pctX(last), top: pctY(end.value), opacity: seen ? 1 : 0, transition: 'opacity 500ms ease-out 1900ms' }}
          />
        )}
        {h && on !== null && (
          <>
            <span
              className="pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--green)] ring-2 ring-white"
              style={{ left: pctX(on), top: pctY(h.value) }}
            />
            <span
              className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg bg-[#1b2a52] px-2.5 py-1.5 text-center whitespace-nowrap text-white shadow-[0_6px_16px_rgba(27,42,82,0.22)]"
              style={{ left: `${Math.min(Math.max((x(on) / W) * 100, 22), 78)}%`, bottom: `calc(${100 - (y(h.value) / H) * 100}% + 10px)` }}
            >
              <span className="block text-[12px] leading-4 text-white/75">
                {h.year}
                {'sold' in h ? ' · Sold' : on === last ? ' · Today' : ''}
              </span>
              <span className="block text-[13px] font-semibold leading-4 tabular-nums">{m2(h.value)}</span>
            </span>
          </>
        )}
      </div>
      <span className="mt-1.5 text-center text-[11px] leading-4 whitespace-nowrap text-[#8f94a1]">10-year value history</span>
    </div>
  )
}
const m2 = (n: number) => `$${(n / 1e6).toFixed(2)}M`

/** A thin ring: the built share in light grey, and the floor area still to add, the rest of the circle, in teal with
 *  its percent in the middle. */
function Ring({ share }: { share: number }) {
  const r = 53
  const len = 2 * Math.PI * r
  const left = 1 - share
  const [ref, seen] = useSeen<HTMLSpanElement>()
  return (
    <span ref={ref} className={cn(GRAPH, 'relative grid place-items-center')} role="img" aria-label={`${Math.round(left * 100)}% of the allowed floor area is still available to add`}>
      <svg viewBox="0 0 112 112" className="absolute inset-0 size-full -rotate-90">
        <circle cx="56" cy="56" r={r} fill="none" stroke="#eef0f5" strokeWidth="6" />
        <circle cx="56" cy="56" r={r} fill="none" stroke="#058071" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${seen ? len * left : 0} ${len}`} style={{ transition: 'stroke-dasharray 1900ms cubic-bezier(0.22,1,0.36,1) 150ms' }} strokeDashoffset={-len * share} />
      </svg>
      <span className="flex flex-col items-center leading-none">
        <span className="text-[20px] font-semibold tabular-nums text-[#0b4f47]">{Math.round(left * 100)}%</span>
        <span className="mt-1 text-[12px] text-[#8f94a1]">remaining</span>
      </span>
    </span>
  )
}

/** One stat box: the label, figure, a line of context and a link on the left, the graph on the right, centred
 *  vertically. Every box uses the same rows and the same graph space, so all three line up. Where the box is too
 *  narrow for both side by side, the graph drops below. */
function Stat({ label, value, line, link, graph }: { label: string; value: React.ReactNode; line: React.ReactNode; link: React.ReactNode; graph: React.ReactNode }) {
  return (
    <div className="@container/box flex min-w-0 flex-col justify-center rounded-[20px] border border-[#e3e7ef] bg-white px-4 py-7">
      <div className="flex flex-col gap-4 @min-[300px]/box:flex-row @min-[300px]/box:items-center @min-[300px]/box:justify-between @min-[300px]/box:gap-2">
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-[11.5px] font-medium uppercase leading-5 tracking-[0.04em] text-[#5b5f6e]">{label}</span>
          <span className="mt-2 text-[32px] font-medium leading-10 tracking-[-0.02em] whitespace-nowrap tabular-nums text-[#1b2a52]">{value}</span>
          <div className="mt-3 flex flex-col gap-2">
            {/* two lines tall in every box, so a line that wraps (the as-is basis) keeps the links level */}
            <span className="flex min-h-10 items-start gap-2 text-[14px] leading-5 text-[#3d4357]">{line}</span>
            {link}
          </div>
        </div>
        {graph}
      </div>
    </div>
  )
}

function Glance() {
  const navigate = useNavigate()
  const [, setParams] = useSearchParams()
  const m = (n: number) => `$${(n / 1e6).toFixed(2)}M`
  const living = area(HOME_FACTS.sqft)
  return (
    <div className="grid grid-cols-1 gap-3 @min-[760px]:grid-cols-3">
      <Stat
        label="Estimated as-is value"
        value={
          // price per ft² beside the value, on its baseline
          <span className="flex items-baseline gap-2">
            {m(AS_IS)}
            <span className="text-[13px] font-normal leading-5 tracking-normal text-[#5b5f6e]">
              <span className="font-medium text-[#1b2a52]">${Math.round(FAIR_FT).toLocaleString('en-US')}</span>/ft²
            </span>
          </span>
        }
        line={<span>Based on {HOME.photoCount} photos and nearby sales</span>}
        link={
          <span className="text-[14px] leading-5">
            <OnlineSourcesLink short />
          </span>
        }
        graph={<ValueHistory />}
      />
      <Stat
        label="Your home condition"
        value={
          <span className="flex items-center gap-3">
            Fair <Dots level={2} tone="navy" size={9} />
          </span>
        }
        line={<span>Livable, with dated finishes</span>}
        link={
          <button onClick={() => navigate('/report/comps?tab=arv')} className={cn(LINK, 'whitespace-nowrap')}>
            View best-selling comps <ChevronRight className="size-3.5 shrink-0" />
          </button>
        }
        graph={<ConditionBars mark="best" />}
      />
      <Stat
        label="Estimated max. floor area"
        value={`${fmt(ALLOWED)} ft²`}
        line={
          <span>
            <span className="font-medium tabular-nums text-[#1b2a52]">{fmt(ALLOWED - area(HOME_FACTS.sqft))} ft²</span> of additional capacity
          </span>
        }
        link={
          <button onClick={() => setParams((p) => (p.set('lot', 'rules'), p))} className={LINK}>
            View build guidelines <ChevronRight className="size-3.5 shrink-0" />
          </button>
        }
        graph={<Ring share={living / ALLOWED} />}
      />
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
        <button onClick={() => setCall(true)} className="flex h-11 items-center gap-2 rounded-full bg-[#1b2a52] px-5 text-[15px] font-medium text-white transition-colors hover:bg-[#24386b]">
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

const ART = 'size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]'
const CARDS: Record<OppKey, { art: React.ReactNode; chip: string; metric: string; label: string; detail: { k: string; v: React.ReactNode; sample?: boolean } }> = {
  improve: {
    art: <img src={HOME.photos[1].src} alt="" className={ART} />,
    chip: 'Your kitchen today',
    metric: `+${usd(ADDED)}`,
    label: 'Potential added value',
    detail: { k: 'Condition vs. top sales', v: <>Fair <ArrowRight className="size-3.5 opacity-70" /> Great</> },
  },
  expand: {
    art: <img src={BIG_COMPS[0].photo} alt="" className={ART} />,
    chip: 'Larger home sold nearby',
    metric: `${fmt(EXTRA)} ft²`,
    label: 'Est. additional floor area',
    detail: { k: 'Similar homes nearby', v: '4,800–5,200 ft²', sample: true },
  },
  adu: {
    art: <LotPreview kind="adu" satellite className="!h-full" />,
    chip: 'A possible ADU spot',
    metric: `Up to ${fmt(ADU_MAX)} ft²`,
    label: 'Potential ADU size',
    detail: { k: 'Permitted ADUs nearby', v: '6 within ½ mile', sample: true },
  },
  split: {
    art: <LotPreview kind="split" satellite className="!h-full" />,
    chip: 'A possible split line',
    metric: '2 lots',
    label: `About ${fmt(PER_LOT)} ft² each`,
    detail: { k: 'SB 9 lot splits nearby', v: '3 within 1 mile', sample: true },
  },
}

/** The four opportunities stacked, one row each, short enough that all four sit above the fold. Three looks, each on its own link:
 *  1 list: one card, rows on hairlines; a thumbnail, the name and one fact, the number on the right, an arrow button
 *  2 banners: each row its own picture strip, darkened from the left; the name over it, the number and fact in a frosted box, a white button
 *  3 split cards: separate white cards, the picture bleeding off the left edge, the number leading the text, the way in on the right */
const OPP_ROW = Number(import.meta.env.VITE_OPPROW ?? 10)

function Fact({ k }: { k: OppKey }) {
  const d = CARDS[k].detail
  return (
    <>
      {d.k}: <span className="inline-flex items-center gap-1 font-medium">{d.v}</span>
      {d.sample && <span className="ml-1.5 rounded-full bg-current/10 px-1.5 py-px align-[1px] text-[11px] font-medium leading-4">Illustrative</span>}
    </>
  )
}

function OppRow({ k, open }: { k: OppKey; open: () => void }) {
  const n = OPP_NAV.find((o) => o.k === k)!
  const c = CARDS[k]
  if (OPP_ROW === 2)
    return (
      <button onClick={open} className="group relative isolate flex min-h-[84px] w-full items-center gap-5 overflow-hidden rounded-2xl bg-[#1b2a52] px-5 hover:bg-[#24386b] py-2.5 lg:[@media(max-height:859px)]:min-h-[72px] text-left transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue)]/50">
        <span className="absolute inset-0 -z-10 [&_img]:object-[center_60%]">{c.art}</span>
        <span className="pointer-events-none absolute inset-0 z-[500] bg-[linear-gradient(90deg,rgba(12,17,33,0.9)_0%,rgba(12,17,33,0.62)_40%,rgba(12,17,33,0.18)_100%)]" />
        <span className="relative z-[510] flex min-w-0 flex-1 flex-col">
          <span className="text-[18px] font-medium leading-7 text-white">{n.title}</span>
          <span className="truncate text-[13px] leading-5 text-white/70">{c.chip}</span>
        </span>
        <span className="relative z-[510] hidden min-w-0 flex-col rounded-xl bg-white/12 px-4 py-2 ring-1 ring-inset ring-white/15 backdrop-blur-xl @min-[640px]:flex @min-[640px]:w-[370px]">
          <span className="flex items-baseline gap-2 text-white">
            <span className="text-[20px] font-medium leading-7 tabular-nums">{c.metric}</span>
            <span className="truncate text-[12px] text-white/75">{c.label}</span>
          </span>
          <span className="truncate text-[12px] leading-4 text-white/80"><Fact k={k} /></span>
        </span>
        <span className="relative z-[510] flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-white px-4 text-[14px] @min-[860px]:w-[206px] font-medium text-[#1b2a52] transition-colors group-hover:bg-[#f3f5f9]">
          <span className="hidden @min-[860px]:inline">{n.cta}</span>
          <span className="@min-[860px]:hidden">Explore</span>
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </button>
    )
  if (OPP_ROW === 3)
    return (
      <button onClick={open} className="group flex min-h-[84px] w-full items-stretch lg:[@media(max-height:859px)]:min-h-[72px] overflow-hidden rounded-2xl border border-[#e3e7ef] bg-white text-left transition-[border-color,box-shadow] hover:border-[#c9d0dc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue)]/40">
        <span className="relative w-[120px] shrink-0 overflow-hidden @min-[640px]:w-[200px]">
          <span className="absolute inset-0">{c.art}</span>
        </span>
        <span className="flex min-w-0 flex-1 items-center gap-6 px-5 py-2.5">
          <span className="flex w-[180px] shrink-0 flex-col">
            <span className="text-[24px] font-medium leading-8 tracking-[-0.01em] tabular-nums text-[#1b2a52]">{c.metric}</span>
            <span className="text-[13px] leading-5 text-[#5b5f6e]">{c.label}</span>
          </span>
          <span className="flex min-w-0 flex-1 flex-col border-l border-[#eef0f4] pl-6">
            <span className="text-[16px] font-medium leading-6 text-[#1b2a52]">{n.title}</span>
            <span className="truncate text-[13px] leading-5 text-[#5b5f6e]"><Fact k={k} /></span>
          </span>
          <span className="hidden shrink-0 items-center gap-1.5 text-[14px] font-medium text-[var(--blue)] @min-[760px]:flex">
            {n.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </span>
      </button>
    )
  return (
    <button onClick={open} className="group relative flex w-full items-center gap-5 px-4 py-2.5 text-left transition-colors hover:bg-[#f7faf9] focus-visible:bg-[#f7faf9] focus-visible:outline-none lg:[@media(max-height:859px)]:py-2">
      {/* a teal edge slides in on hover, so the row reads as a way in rather than a line item */}
      <span className="absolute inset-y-2 left-0 w-[3px] scale-y-0 rounded-full bg-[var(--green)] transition-transform duration-300 group-hover:scale-y-100" />
      <span className="relative h-[68px] w-[104px] shrink-0 overflow-hidden rounded-xl shadow-[0_1px_3px_rgba(27,42,82,0.12)]">
        <span className="absolute inset-0">{c.art}</span>
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[17px] font-medium leading-6 text-[#1b2a52]">{n.title}</span>
        <span className="truncate text-[13px] leading-5 text-[#5b5f6e]"><Fact k={k} /></span>
      </span>
      <span className="hidden w-[210px] shrink-0 @min-[900px]:block">
        <Viz k={k} />
      </span>
      <span className="hidden w-[168px] shrink-0 flex-col items-end @min-[640px]:flex">
        <span className="text-[24px] font-medium leading-8 tracking-[-0.01em] tabular-nums text-[var(--green)]">{c.metric}</span>
        <span className="text-[13px] leading-5 text-[#5b5f6e]">{c.label}</span>
      </span>
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#eef1f7] text-[#1b2a52] transition-colors duration-200 group-hover:bg-[#1b2a52] group-hover:text-white">
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </button>
  )
}

/** A small picture of each number: where the home is today in grey, what the opportunity adds in teal. */
function Viz({ k }: { k: OppKey }) {
  const bar = (today: number, add: number) => (
    <span className="flex h-2 w-full overflow-hidden rounded-full bg-[#eef0f4]">
      <span className="h-full bg-[#b6bcc8]" style={{ width: `${today}%` }} />
      <span className="ml-0.5 h-full rounded-r-full bg-[var(--green)]" style={{ width: `${add}%` }} />
    </span>
  )
  const ends = (a: string, b: string) => (
    <span className="mt-1.5 flex justify-between text-[12px] leading-4 tabular-nums text-[#8f94a1]">
      <span>{a}</span>
      <span className="font-medium text-[#1b2a52]">{b}</span>
    </span>
  )
  if (k === 'split')
    return (
      <span className="flex flex-col">
        <span className="flex h-2 gap-0.5">
          <span className="h-full flex-1 rounded-l-full bg-[#b6bcc8]" />
          <span className="h-full flex-1 rounded-r-full bg-[var(--green)]" />
        </span>
        {ends('Lot 1 · your home', 'Lot 2 · new')}
      </span>
    )
  if (k === 'improve') return <span className="flex flex-col">{bar((AS_IS / ARV) * 100, (ADDED / ARV) * 100)}{ends(`$${(AS_IS / 1e6).toFixed(2)}M today`, `$${(ARV / 1e6).toFixed(2)}M after`)}</span>
  if (k === 'expand') return <span className="flex flex-col">{bar((LIVING / ALLOWED) * 100, (EXTRA / ALLOWED) * 100)}{ends(`${fmt(LIVING)} ft² today`, `${fmt(ALLOWED)} ft² allowed`)}</span>
  const total = LIVING + ADU_MAX
  return <span className="flex flex-col">{bar((LIVING / total) * 100, (ADU_MAX / total) * 100)}{ends(`${fmt(LIVING)} ft² home`, `+${fmt(ADU_MAX)} ft² ADU`)}</span>
}

function OppList({ open, onPlan }: { open: (k: OppKey) => void; onPlan?: () => void }) {
  if (OPP_ROW === 11) return <OppGrid open={open} onPlan={onPlan} />
  if (OPP_ROW >= 8) return <TravelLayout open={open} />
  if (OPP_ROW === 7) return <div className="flex flex-col gap-3">{OPP_NAV.map((o) => <OppCardRow key={o.k} k={o.k} open={() => open(o.k)} />)}</div>
  if (OPP_ROW >= 4) return <OppStack open={open} />
  const rows = OPP_NAV.map((o) => <OppRow key={o.k} k={o.k} open={() => open(o.k)} />)
  if (OPP_ROW === 1)
    return (
      <div className="overflow-hidden rounded-2xl border border-[#e3e7ef] bg-white shadow-[0_1px_2px_rgba(27,42,82,0.04)]">
        <div className="flex items-center gap-2.5 border-b border-[#e6efed] bg-[linear-gradient(90deg,#eef7f5_0%,#f6faf9_60%,#ffffff_100%)] px-4 py-2.5 lg:[@media(max-height:859px)]:py-2">
          <Sparkles className="size-4 shrink-0 text-[var(--green)]" strokeWidth={1.75} />
          <span className="text-[14px] leading-5 text-[#1b2a52]">
            <span className="font-semibold">{OPP_NAV.length} opportunities</span> found for this property, from your photos, the lot and nearby sales
          </span>
        </div>
        <div className="flex flex-col divide-y divide-[#eef0f4]">{rows}</div>
      </div>
    )
  return <div className="flex flex-col gap-2 lg:[@media(max-height:859px)]:gap-1.5">{rows}</div>
}

/** 8–9: travel-card style. A white card with an inset photo, the name, a plain line, two facts with icons,
 *  a navy pill and a save button. Revive's help sits beside the cards.
 *  8: two cards per row, photo on top.   9: one per row, photo on the left. */
const META: Record<OppKey, { sub: string; m: [LucideIcon, React.ReactNode][] }> = {
  improve: { sub: 'Update finishes to match top sales', m: [[Tag, <><b className="font-semibold text-[#1b2a52]">+{usd(ADDED)}</b> value</>], [Gauge, <>Fair → <b className="font-semibold text-[#1b2a52]">Great</b></>]] },
  expand: { sub: 'Create more space for everyday living', m: [[Scaling, <><b className="font-semibold text-[#1b2a52]">+{fmt(EXTRA)} ft²</b></>], [Ruler, <><b className="font-semibold text-[#1b2a52]">{fmt(ALLOWED)} ft²</b> allowed</>]] },
  adu: { sub: 'Create space for family or rental income', m: [[HousePlus, <>up to <b className="font-semibold text-[#1b2a52]">{fmt(ADU_MAX)} ft²</b></>], [LandPlot, <><b className="font-semibold text-[#1b2a52]">{HOME_FACTS.lot} ft²</b> lot</>]] },
  split: { sub: 'Create a second lot to build or sell', m: [[Columns2, <><b className="font-semibold text-[#1b2a52]">2 lots</b></>], [Ruler, <><b className="font-semibold text-[#1b2a52]">{fmt(PER_LOT)} ft²</b> each</>]] },
}

const PAIR: Record<OppKey, [string, string][]> = {
  improve: [[`+$${(ADDED / 1e6).toFixed(2)}M`, 'Est. added value'], ['Fair → Great', 'Condition']],
  expand: [[`+${fmt(EXTRA)} ft²`, 'Extra space'], [`${fmt(ALLOWED)} ft²`, 'Est. max. floor area']],
  adu: [[`${fmt(ADU_MAX)} ft²`, 'Est. max. ADU size'], [`${HOME_FACTS.lot} ft²`, 'Your lot size']],
  split: [['2 lots', 'Possible split'], [`${fmt(PER_LOT)} ft²`, 'Per equal lot']],
}

function TravelCard({ k, open, wide, four }: { k: OppKey; open: () => void; wide?: boolean; four?: boolean }) {
  const n = OPP_NAV.find((o) => o.k === k)!
  const c = CARDS[k]
  const meta = META[k]
  return (
    <div className={cn('group flex rounded-[28px] bg-white p-2.5 h-full ring-1 ring-[#e9ecf2] hover:ring-[#c9d0dc] transition-shadow duration-300', wide ? 'flex-row items-stretch gap-2' : 'flex-col')}>
      <button onClick={open} aria-label={n.cta} className={cn('relative shrink-0 overflow-hidden rounded-[20px]', wide ? 'aspect-[4/3] w-[46%]' : 'aspect-[4/3] w-full')}>
        <span className="absolute inset-0">{c.art}</span>
        {/* lot-based options are marked eligible */}
        {k !== 'improve' && <span className="absolute left-2.5 top-2.5 z-[520] flex items-center gap-1 rounded-full bg-white/95 py-1 pl-1.5 pr-2.5 text-[12px] font-semibold leading-4 text-[#1b2a52] shadow-[0_1px_4px_rgba(12,17,33,0.18)]">
          <Check className="size-3.5 text-[var(--green)]" strokeWidth={2.5} />
          Eligible
        </span>}
      </button>
      <div className={cn('flex min-w-0 flex-1 flex-col', wide ? 'justify-center px-5 py-3' : four ? 'px-2 pb-1 pt-3.5' : 'px-3 pb-2 pt-5')}>
        {/* title and line kept together, the facts 16px below whatever height they take */}
        <span className="flex flex-col">
          <span className={cn('font-semibold tracking-[-0.01em] text-[#1b2a52]', four ? 'line-clamp-2 text-[18px] leading-6 tracking-[-0.015em]' : 'text-[22px] leading-7')}>{n.title}</span>
          <span className={cn('text-[#8f94a1]', four ? 'mt-1 text-[14px] leading-5' : 'mt-1 text-[15px] leading-6')}>{meta.sub}</span>
        </span>
        {four ? (
          // two facts side by side: the number on top, what it means underneath
          <span className="mt-4 grid grid-cols-2 divide-x divide-[#e9ecf2] rounded-xl bg-[#f6f7fa] py-2.5">
            {PAIR[k].map(([v, l]) => (
              <span key={l} className="flex min-w-0 flex-col px-2.5">
                <span className="truncate text-[14px] font-semibold leading-5 tabular-nums text-[#1b2a52]">{v}</span>
                <span className="text-[12px] leading-4 text-[#8f94a1]">{l}</span>
              </span>
            ))}
          </span>
        ) : (
          <span className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px] leading-6 text-[#5b5f6e]">
            {meta.m.map(([Icon, t], i) => (
              <span key={i} className="flex items-center gap-2 whitespace-nowrap">
                <Icon className="size-4 shrink-0 text-[#8f94a1]" strokeWidth={1.75} />
                <span>{t}</span>
              </span>
            ))}
          </span>
        )}
        <span className={cn('flex items-center gap-2', four ? 'mt-auto pt-3' : 'mt-5')}>
          <button onClick={open} className={cn('flex min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-[#1b2a52] font-medium whitespace-nowrap text-white transition-colors hover:bg-[#25386b]', four ? 'h-11 px-3 text-[14px]' : 'h-12 px-4 text-[15px]')}>
            {four ? <>{n.cta} <ArrowRight className="size-4" /></> : n.cta}
          </button>
        </span>
      </div>
    </div>
  )
}

/** Revive's help, beside the cards: what Revive does whichever opportunity is chosen. */
function ReviveAside() {
  const [call, setCall] = useState(false)
  return (
    <aside className="flex flex-col gap-6 self-start rounded-[28px] bg-[#f3f5f9] p-6 @min-[900px]:sticky @min-[900px]:top-28">
      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#8f94a1]">With Revive</span>
        <h3 className="text-[20px] font-medium leading-7 text-[#1b2a52]">One team takes it from plan to finish</h3>
        <p className="text-[14px] leading-[22px] text-[#5b5f6e]">Whichever opportunity you choose, Revive handles the work and the funding.</p>
      </div>
      <ul className="flex flex-col gap-5">
        {HELP.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-3.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-[#1b2a52]">
              <Icon className="size-[18px]" strokeWidth={1.75} />
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-[15px] font-semibold text-[#1b2a52]">{title}</span>
              <span className="text-[14px] leading-[22px] text-[#5b5f6e]">{text}</span>
            </span>
          </li>
        ))}
      </ul>
      <button onClick={() => setCall(true)} className="flex h-12 items-center justify-center rounded-full bg-[#1b2a52] text-[15px] font-medium text-white transition-colors hover:bg-[#25386b]">
        Schedule a call
      </button>
      {call && <ScheduleCallDialog onClose={() => setCall(false)} />}
    </aside>
  )
}

function TravelLayout({ open }: { open: (k: OppKey) => void }) {
  if (OPP_ROW === 10)
    return (
      <div className="grid grid-cols-1 gap-4 @min-[560px]:grid-cols-2 @min-[960px]:grid-cols-4">
        {OPP_NAV.map((o) => <TravelCard key={o.k} k={o.k} four open={() => open(o.k)} />)}
      </div>
    )
  const wide = OPP_ROW === 9
  return (
    <div className="grid grid-cols-1 gap-6 @min-[900px]:grid-cols-[minmax(0,1fr)_300px]">
      <div className={cn('grid gap-5', wide ? 'grid-cols-1' : 'grid-cols-1 @min-[560px]:grid-cols-2')}>
        {OPP_NAV.map((o) => <TravelCard key={o.k} k={o.k} wide={wide} open={() => open(o.k)} />)}
      </div>
      <ReviveAside />
    </div>
  )
}

/** 7: four equal cards stacked, each with a 4:3 photo, what it is, today vs after, and the number with the way in. */
function OppCardRow({ k, open }: { k: OppKey; open: () => void }) {
  const n = OPP_NAV.find((o) => o.k === k)!
  const c = CARDS[k]
  return (
    <div className="group flex items-stretch gap-6 rounded-[20px] border border-[#e3e7ef] bg-white p-3 transition-[border-color,box-shadow] duration-300 hover:border-[#c9d0dc]">
      <button onClick={open} aria-label={n.cta} className="relative aspect-[4/3] w-[176px] shrink-0 overflow-hidden rounded-[14px] @min-[860px]:w-[224px]">
        <span className="absolute inset-0">{c.art}</span>
        <span className="absolute bottom-2 left-2 z-[520] rounded-full bg-black/45 px-2.5 py-1 text-[12px] font-medium whitespace-nowrap text-white backdrop-blur">{c.chip}</span>
      </button>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 py-2">
        <span className="text-[20px] font-medium leading-7 text-[#1b2a52]">{n.title}</span>
        <span className="text-[14px] leading-5 text-[#5b5f6e]"><Fact k={k} /></span>
        <span className="mt-4 block max-w-[360px]"><Viz k={k} /></span>
      </div>
      <div className="flex w-[236px] shrink-0 flex-col justify-between rounded-[14px] bg-[#f1f7f6] p-4 @min-[860px]:w-[264px]">
        <span className="flex flex-col">
          <span className="text-[28px] font-medium leading-9 tracking-[-0.01em] tabular-nums text-[var(--green)]">{c.metric}</span>
          <span className="text-[13px] leading-5 text-[#5b5f6e]">{c.label}</span>
        </span>
        <button onClick={open} className="group/cta flex h-11 items-center justify-center gap-2 rounded-full bg-[#1b2a52] px-4 text-[14px] font-medium whitespace-nowrap text-white transition-colors hover:bg-[#25386b]">
          {n.cta} <ArrowRight className="size-4 transition-transform group-hover/cta:translate-x-0.5" />
        </button>
      </div>
    </div>
  )
}

/** 4–6: one opportunity open at a time with a big picture, the others stacked as slim bars; all four stay above the fold.
 *  The picture is always drawn at its open size and the bar is a window onto it, so maps never resize. */
function OppStack({ open }: { open: (k: OppKey) => void }) {
  const [on, setOn] = useState<OppKey>('improve')
  if (OPP_ROW === 5) return <OppPreview open={open} on={on} setOn={setOn} />
  const light = OPP_ROW === 6
  return (
    <div className="flex flex-col gap-2">
      {OPP_NAV.map(({ k, title, cta }) => {
        const c = CARDS[k]
        const isOn = k === on
        if (light)
          return (
            <div key={k} className={cn('relative isolate overflow-hidden rounded-2xl border bg-white transition-[height,border-color,box-shadow] duration-500 ease-out', isOn ? 'h-[214px] border-[#d5dae4] shadow-[0_12px_32px_rgba(27,42,82,0.10)] lg:[@media(max-height:859px)]:h-[186px]' : 'h-[52px] border-[#e3e7ef] lg:[@media(max-height:859px)]:h-[50px] hover:border-[#c9d0dc]')}>
              <span className="absolute inset-y-0 left-0 w-[46%] overflow-hidden">
                <span className="absolute inset-x-0 top-1/2 h-[252px] -translate-y-1/2">{c.art}</span>
              </span>
              {!isOn && (
                <button onClick={() => setOn(k)} className="absolute inset-0 z-[520] flex items-center gap-4 pl-[calc(46%+20px)] pr-5 text-left">
                  <span className="flex-1 text-[16px] font-medium text-[#1b2a52]">{title}</span>
                  <span className="text-[18px] font-medium tabular-nums text-[var(--green)]">{c.metric}</span>
                  <ChevronDown className="size-4 text-[#8f94a1]" />
                </button>
              )}
              <div className={cn('absolute inset-y-0 right-0 z-[520] flex w-[54%] flex-col justify-center gap-2.5 px-7 transition-opacity duration-300', isOn ? 'opacity-100 delay-200' : 'pointer-events-none opacity-0')}>
                <span className="text-[13px] font-medium uppercase tracking-[0.08em] text-[#8f94a1]">{c.chip}</span>
                <span className="text-[22px] font-medium leading-7 text-[#1b2a52]">{title}</span>
                <span className="flex items-baseline gap-2.5">
                  <span className="text-[30px] font-medium leading-9 tracking-[-0.01em] tabular-nums text-[var(--green)]">{c.metric}</span>
                  <span className="text-[14px] text-[#5b5f6e]">{c.label}</span>
                </span>
                <span className="hidden max-w-[320px] @min-[860px]:block"><Viz k={k} /></span>
                <button onClick={() => open(k)} className="group/cta mt-1 flex h-11 w-fit items-center gap-2 rounded-full bg-[#1b2a52] px-5 text-[14px] font-medium text-white transition-colors hover:bg-[#25386b]">
                  {cta} <ArrowRight className="size-4 transition-transform group-hover/cta:translate-x-0.5" />
                </button>
              </div>
            </div>
          )
        return (
          <div key={k} className={cn('relative isolate overflow-hidden rounded-2xl bg-[#1b2a52] transition-[height] duration-500 ease-out', isOn ? 'h-[214px] lg:[@media(max-height:859px)]:h-[186px]' : 'h-[52px] lg:[@media(max-height:859px)]:h-[50px]')}>
            <span className="absolute inset-x-0 top-1/2 -z-10 h-[252px] -translate-y-1/2">{c.art}</span>
            <span className={cn('pointer-events-none absolute inset-0 z-[500] transition-[background] duration-500', isOn ? 'bg-[linear-gradient(0deg,rgba(12,17,33,0.88)_0%,rgba(12,17,33,0.35)_55%,rgba(12,17,33,0.05)_100%)]' : 'bg-[linear-gradient(90deg,rgba(12,17,33,0.86)_0%,rgba(12,17,33,0.6)_60%,rgba(12,17,33,0.35)_100%)]')} />
            {!isOn && (
              <button onClick={() => setOn(k)} className="group absolute inset-0 z-[520] flex items-center gap-4 px-5 text-left">
                <span className="flex-1 text-[16px] font-medium text-white">{title}</span>
                <span className="text-[18px] font-medium tabular-nums text-white">{c.metric}</span>
                <ChevronDown className="size-4 text-white/70 transition-transform group-hover:translate-y-0.5" />
              </button>
            )}
            <div className={cn('absolute inset-0 z-[520] flex flex-col justify-between p-5 transition-opacity duration-300', isOn ? 'opacity-100 delay-200' : 'pointer-events-none opacity-0')}>
              <span className="w-fit rounded-full bg-black/35 px-2.5 py-1 text-[12px] font-medium text-white backdrop-blur">{c.chip}</span>
              <div className="flex items-end gap-4">
                <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                  <span className="text-[22px] font-medium leading-7 text-white">{title}</span>
                  <span className="flex w-fit max-w-full items-center gap-5 rounded-xl bg-white/12 px-4 py-2.5 ring-1 ring-inset ring-white/15 backdrop-blur-xl">
                    <span className="flex flex-col">
                      <span className="text-[24px] font-medium leading-8 tabular-nums text-white">{c.metric}</span>
                      <span className="text-[12px] text-white/75">{c.label}</span>
                    </span>
                    <span className="hidden min-w-0 border-l border-white/20 pl-5 text-[13px] leading-5 text-white/85 @min-[700px]:block"><Fact k={k} /></span>
                  </span>
                </div>
                <button onClick={() => open(k)} className="group/cta flex h-11 shrink-0 items-center gap-2 rounded-full bg-white px-5 text-[14px] font-medium text-[#1b2a52] transition-colors hover:bg-[#f3f5f9]">
                  {cta} <ArrowRight className="size-4 transition-transform group-hover/cta:translate-x-0.5" />
                </button>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** 5: the four stacked on the left as choices, the chosen one large on the right. */
function OppPreview({ open, on, setOn }: { open: (k: OppKey) => void; on: OppKey; setOn: (k: OppKey) => void }) {
  const n = OPP_NAV.find((o) => o.k === on)!
  const c = CARDS[on]
  return (
    <div className="grid h-[392px] grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-3 lg:[@media(max-height:859px)]:h-[352px]">
      <div className="grid grid-rows-4 gap-2">
        {OPP_NAV.map(({ k, title }) => {
          const isOn = k === on
          return (
            <button key={k} onMouseEnter={() => setOn(k)} onFocus={() => setOn(k)} onClick={() => open(k)} className={cn('group flex items-center gap-3 rounded-2xl border px-4 text-left transition-colors', isOn ? 'border-[#1b2a52] bg-[#1b2a52]' : 'border-[#e3e7ef] bg-white hover:border-[#c9d0dc]')}>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={cn('text-[15px] leading-5', isOn ? 'text-[#aebbdc]' : 'text-[#5b5f6e]')}>{title}</span>
                <span className={cn('text-[22px] font-medium leading-8 tabular-nums', isOn ? 'text-white' : 'text-[#1b2a52]')}>{CARDS[k].metric}</span>
              </span>
              <ArrowRight className={cn('size-4 shrink-0 transition-all', isOn ? 'translate-x-0 text-white opacity-100' : '-translate-x-1 text-[#8f94a1] opacity-0 group-hover:opacity-100')} />
            </button>
          )
        })}
      </div>
      <div className="relative isolate overflow-hidden rounded-[22px] bg-[#1b2a52]">
        {OPP_NAV.map(({ k }) => (
          <span key={k} className={cn('absolute inset-0 transition-opacity duration-500', k === on ? 'z-[1] opacity-100' : 'opacity-0')}>{CARDS[k].art}</span>
        ))}
        <span className="pointer-events-none absolute inset-0 z-[500] bg-[linear-gradient(0deg,rgba(12,17,33,0.88)_0%,rgba(12,17,33,0.3)_50%,rgba(12,17,33,0)_100%)]" />
        <span className="absolute left-4 top-4 z-[520] rounded-full bg-black/35 px-2.5 py-1 text-[12px] font-medium text-white backdrop-blur">{c.chip}</span>
        <div className="absolute inset-x-0 bottom-0 z-[520] flex flex-col gap-3 p-5">
          <span className="text-[22px] font-medium leading-7 text-white">{n.title}</span>
          <span className="flex flex-col gap-2 rounded-xl bg-white/12 px-4 py-3 ring-1 ring-inset ring-white/15 backdrop-blur-xl">
            <span className="flex items-baseline gap-2.5">
              <span className="text-[26px] font-medium leading-8 tabular-nums text-white">{c.metric}</span>
              <span className="text-[13px] text-white/75">{c.label}</span>
            </span>
            <span className="border-t border-white/15 pt-2 text-[13px] leading-5 text-white/85"><Fact k={on} /></span>
          </span>
          <button onClick={() => open(on)} className="group/cta flex h-11 items-center justify-center gap-2 rounded-full bg-white text-[14px] font-medium text-[#1b2a52] transition-colors hover:bg-[#f3f5f9]">
            {n.cta} <ArrowRight className="size-4 transition-transform group-hover/cta:translate-x-0.5" />
          </button>
        </div>
      </div>
    </div>
  )
}

/** Under the cards: the four can be combined, and the recommended plan shows how. Quieter than the four cards
 *  (no filled button), so it reads as the next step rather than a fifth option. Three looks, each on its own link:
 *  1 a white card with a hairline, a soft lilac tile holding the sparkle, an outlined button
 *  2 no card: an open row between hairlines, the four names joined by plus signs, a text link
 *  3 the whole row is the link: a pale grey card, the sparkle, a round arrow on the right */
const PLAN_BAND = Number(import.meta.env.VITE_PLANBAND ?? 1)
const TITLE = 'Find the right strategy for your goals'
const SUB = 'Explore and customize recommended plans to maximize property value, generate rental income, or create a better space to live.'

function Spark({ className }: { className?: string }) {
  return (
    <>
      <svg width="0" height="0" className="absolute" aria-hidden>
        <defs>
          <linearGradient id="band-ai" x1="0" y1="0" x2="1" y2="1">
            <stop offset="14%" stopColor="#ba99f7" />
            <stop offset="85%" stopColor="#1369eb" />
          </linearGradient>
        </defs>
      </svg>
      <Sparkles className={className} stroke="url(#band-ai)" strokeWidth={1.75} aria-hidden />
    </>
  )
}

function PlanBand({ onClick }: { onClick: () => void }) {
  if (PLAN_BAND === 2)
    return (
      <div className="mt-2 flex flex-col gap-3 border-y border-[#e3e7ef] py-5 @min-[760px]:flex-row @min-[760px]:items-center @min-[760px]:gap-8">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex items-center gap-2">
            <Spark className="size-4 shrink-0" />
            <span className="text-[17px] font-semibold leading-6 text-[#1b2a52]">{TITLE}</span>
          </span>
          {/* the four names joined, quiet, then where they lead */}
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pl-6 text-[14px] leading-[22px] text-[#5b5f6e]">
            {OPP_NAV.map((o, i) => (
              <span key={o.k} className="flex items-center gap-2.5">
                {i > 0 && <span className="text-[#b6bcc8]">+</span>}
                <span>{SHORTNAME[o.k]}</span>
              </span>
            ))}
            <ArrowRight className="size-3.5 text-[#b6bcc8]" />
            <span className="font-medium text-[#1b2a52]">one plan, tailored to your goals</span>
          </span>
        </div>
        <button onClick={onClick} className="group/cta flex shrink-0 items-center gap-1.5 self-start text-[15px] font-medium whitespace-nowrap text-[var(--blue)] hover:underline @min-[760px]:self-center">
          Explore recommended plan <ArrowRight className="size-4 transition-transform group-hover/cta:translate-x-0.5" />
        </button>
      </div>
    )
  if (PLAN_BAND === 3)
    return (
      <button onClick={onClick} className="group mt-1 flex w-full items-center gap-4 rounded-[20px] bg-[#f3f5f9] px-5 py-4 text-left transition-colors hover:bg-[#eceff5]">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white">
          <Spark className="size-5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[17px] font-semibold leading-6 text-[#1b2a52]">{TITLE}</span>
          <span className="text-[14px] leading-[22px] text-[#5b5f6e]">{SUB}</span>
        </span>
        <span className="hidden shrink-0 text-[14px] font-medium text-[#1b2a52] @min-[760px]:inline">Explore recommended plan</span>
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-[#1b2a52] transition-transform group-hover:translate-x-0.5">
          <ArrowRight className="size-4" />
        </span>
      </button>
    )
  return (
    <div className="mt-1 flex flex-col items-start gap-4 rounded-[20px] border border-[#e3e7ef] bg-white px-5 py-4 @min-[760px]:flex-row @min-[760px]:items-center @min-[760px]:gap-5">
      <span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-[#f1effd]">
        <Spark className="size-[22px]" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[17px] font-semibold leading-6 text-[#1b2a52]">{TITLE}</span>
        <span className="text-[14px] leading-[22px] text-[#5b5f6e]">{SUB}</span>
      </span>
      {/* the button wears the AI wash and gradient edge of the plan invite in the sidebar, drawn as one border so the corners stay clean */}
      <button
        onClick={onClick}
        className="group/cta flex h-11 shrink-0 items-center gap-2 rounded-full border border-transparent px-5 text-[14px] font-medium whitespace-nowrap text-[#1b2a52] transition-shadow hover:shadow-[0_4px_14px_rgba(110,120,240,0.18)]"
        style={{ background: 'linear-gradient(135deg, #f6f2ff 0%, #eef4ff 100%) padding-box, linear-gradient(135deg, #cdb8fb, #9fc0fa) border-box' }}
      >
        Explore recommended plans <ArrowRight className="size-4 transition-transform group-hover/cta:translate-x-0.5" />
      </button>
    </div>
  )
}

/* ---------- choose a path: the three routes into the recommended plan ---------- */

/** How the goal picker under the opportunities looks, picked at build time while we compare: 1 a pale blue panel with
 *  three white choices; 2 a white strip with the question on the left and three choices on the right; 3 three
 *  numbered route cards under a small heading, each with what that route could bring; lighter, no icon or figures:
 *  4 a slim pale blue panel with three white choices; 5 no panel, three soft pill choices under a quiet heading;
 *  6 a pale blue panel with one white bar split three ways; more presence, still under the cards: 7 the slim panel with
 *  the neighborhood panel's corner grid; 8 a photo of the home fading into the panel, the goals as a list beside it;
 *  9 a centred panel with a soft glow and the goals in a row. 0 keeps the plan band. */
const GOAL_BAND = Number(import.meta.env.VITE_GOAL_BAND ?? 9)
const short = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3)}K`)
/** Each route, what it is for, and what our pick for it could bring. */
const ROUTES: { g: Goal; label: string; line: string; fig: string; figLabel: string }[] = (() => {
  const sell = score(recommend('sell', 12), 'sell')
  const rent = score(recommend('rent', 12), 'rent')
  const live = recommend('live', 12)
  return [
    { g: 'sell', label: 'Maximize property value', line: 'Get the most when you sell', fig: `+${short(sell.value)}`, figLabel: 'Est. added value' },
    { g: 'rent', label: 'Generate rental income', line: 'Rent it out, with room to add a unit', fig: `${usd(rent.rent)}/mo`, figLabel: 'Est. rent' },
    { g: 'live', label: 'Improve everyday living', line: 'Make the home work better for you', fig: live.adu ? 'Kitchen, baths + ADU' : 'Kitchen and baths', figLabel: 'Our pick' },
  ]
})()

/** Blueprint linework behind the goal picker: a few straight lines at right angles with the odd stepped corner, gathered
 *  in the outer corners (most at top left, some at bottom right, a small mark at top right) and fading toward the
 *  middle, so the question and the goals sit on a clean panel. 1px Revive Blue at 8%, drawn at its real size. */
const BP = { stroke: '#3e62b6', strokeOpacity: 0.08, strokeWidth: 1, fill: 'none', shapeRendering: 'crispEdges' as const }
function Blueprint() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      <svg width="380" height="230" className="absolute left-0 top-0 [mask-image:linear-gradient(135deg,black_35%,transparent_80%)]">
        <g {...BP}>
          <path d="M0 28.5H320M0 92.5H196M56.5 0V214M152.5 0V132" />
          <path d="M0 160.5H104.5V196.5H236" />
          <path d="M152.5 132.5H260V60" />
          <path d="M50 92.5H63M56.5 86V99M146 28.5H159M152.5 22V35" />
        </g>
      </svg>
      <svg width="150" height="96" className="absolute right-0 top-0 [mask-image:linear-gradient(225deg,black_30%,transparent_85%)]">
        <g {...BP}>
          <path d="M96.5 0V72M30 40.5H150" />
          <path d="M90 40.5H103M96.5 34V47" />
        </g>
      </svg>
      <svg width="440" height="200" className="absolute bottom-0 right-0 [mask-image:linear-gradient(315deg,black_35%,transparent_80%)]">
        <g {...BP}>
          <path d="M110 172.5H440M250 116.5H440M384.5 30V200M300.5 90V200" />
          <path d="M190 200V150.5H300.5V96.5H384.5V64.5H440" />
          <path d="M378 116.5H391M384.5 110V123M294 172.5H307M300.5 166V179" />
        </g>
      </svg>
    </div>
  )
}

function GoalBand({ onGoal }: { onGoal: (g: Goal) => void }) {
  const grid =
    '[background-image:linear-gradient(to_right,rgba(62,98,182,0.16)_1px,transparent_1px),linear-gradient(to_bottom,rgba(62,98,182,0.16)_1px,transparent_1px)] bg-[size:28px_28px] bg-[position:-1px_-1px]'
  if (GOAL_BAND === 7)
    return (
      <div className="relative isolate mt-2 overflow-hidden rounded-[24px] bg-[var(--brand-primary-subtle)] px-7 py-7 @min-[640px]:px-9">
        <div aria-hidden className={cn('pointer-events-none absolute inset-0 -z-10 [mask-image:radial-gradient(45%_90%_at_100%_0%,black_0%,transparent_100%)]', grid)} />
        <span className="flex flex-col gap-1">
          <span className="text-[22px] font-medium leading-8 tracking-[-0.015em] text-[#1b2a52]">What matters most to you?</span>
          <span className="text-[15px] leading-6 text-[#5b5f6e]">Choose a goal and we’ll shape a plan around it.</span>
        </span>
        <span className="mt-6 grid grid-cols-1 gap-3 @min-[640px]:grid-cols-3">
          {ROUTES.map((r) => (
            <button key={r.g} onClick={() => onGoal(r.g)} className="group flex h-14 items-center justify-between gap-3 rounded-full bg-white px-5 text-left text-[15.5px] font-medium text-[#1b2a52] shadow-[0_1px_2px_rgba(27,42,82,0.06)] ring-1 ring-[#e3e8f3] transition-shadow hover:ring-[#b7c4e3]">
              {r.label}
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--brand-primary-subtle)] transition-colors group-hover:bg-[#1b2a52] group-hover:text-white">
                <ArrowRight className="size-3.5" />
              </span>
            </button>
          ))}
        </span>
      </div>
    )
  if (GOAL_BAND === 8)
    return (
      <div className="mt-2 grid overflow-hidden rounded-[24px] bg-[var(--brand-primary-subtle)] @min-[760px]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="relative hidden @min-[760px]:block">
          <img src={HOME.photos[0].src} alt="" className="absolute inset-0 size-full object-cover" />
          <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_right,rgba(240,243,250,0)_45%,#f0f3fa_100%)]" />
        </div>
        <div className="flex flex-col gap-5 px-7 py-7 @min-[760px]:pl-4 @min-[760px]:pr-9">
          <span className="flex flex-col gap-1">
            <span className="text-[22px] font-medium leading-8 tracking-[-0.015em] text-[#1b2a52]">What matters most to you?</span>
            <span className="text-[15px] leading-6 text-[#5b5f6e]">Choose a goal and we’ll shape a plan around it.</span>
          </span>
          <span className="flex flex-col divide-y divide-[#e6ebf5] overflow-hidden rounded-2xl bg-white">
            {ROUTES.map((r) => (
              <button key={r.g} onClick={() => onGoal(r.g)} className="group flex h-14 items-center justify-between gap-3 px-5 text-left text-[15.5px] font-medium text-[#1b2a52] transition-colors hover:bg-[#f7f9fd]">
                {r.label}
                <ArrowRight className="size-4 shrink-0 text-[#8f94a1] transition-transform group-hover:translate-x-0.5 group-hover:text-[#1b2a52]" />
              </button>
            ))}
          </span>
        </div>
      </div>
    )
  if (GOAL_BAND === 9)
    return (
      <div className="relative isolate mt-2 flex flex-col items-center overflow-hidden rounded-[24px] bg-[var(--brand-primary-subtle)] px-6 py-11 text-center">
        <Blueprint />
        <span className="text-[24px] font-medium leading-8 tracking-[-0.015em] text-[#1b2a52]">What matters most to you?</span>
        <span className="mt-1.5 text-[15px] leading-6 text-[#5b5f6e]">Choose a goal and we’ll shape a plan around it.</span>
        <span className="mt-7 flex flex-wrap justify-center gap-3">
          {ROUTES.map((r) => (
            <button key={r.g} onClick={() => onGoal(r.g)} className="group flex h-12 items-center gap-2.5 rounded-full bg-white pl-6 pr-5 text-[15.5px] font-medium text-[#1b2a52] shadow-[0_1px_2px_rgba(27,42,82,0.06)] ring-1 ring-[#dfe5f2] transition-shadow hover:ring-[#9fb0d6]">
              {r.label}
              <ArrowRight className="size-4 text-[#5b5f6e] transition-transform group-hover:translate-x-0.5 group-hover:text-[#1b2a52]" />
            </button>
          ))}
        </span>
      </div>
    )
  const quietHead = (
    <span className="flex flex-col gap-0.5">
      <span className="text-[18px] font-medium leading-7 tracking-[-0.01em] text-[#1b2a52]">What matters most to you?</span>
      <span className="text-[14.5px] leading-[22px] text-[#5b5f6e]">Choose a goal and we’ll shape a plan around it.</span>
    </span>
  )
  if (GOAL_BAND === 4)
    return (
      <div className="mt-2 flex flex-col gap-4 rounded-[20px] bg-[var(--brand-primary-subtle)] px-6 py-5">
        {quietHead}
        <span className="grid grid-cols-1 gap-2.5 @min-[640px]:grid-cols-3">
          {ROUTES.map((r) => (
            <button key={r.g} onClick={() => onGoal(r.g)} className="group flex h-12 items-center justify-between gap-3 rounded-full bg-white px-4 text-left text-[15px] font-medium text-[#1b2a52] ring-1 ring-transparent transition-shadow hover:ring-[#c2ceea]">
              {r.label}
              <ArrowRight className="size-4 shrink-0 text-[#5b5f6e] transition-transform group-hover:translate-x-0.5 group-hover:text-[#1b2a52]" />
            </button>
          ))}
        </span>
      </div>
    )
  if (GOAL_BAND === 5)
    return (
      <div className="mt-4 flex flex-col gap-4 border-t border-[#eef0f4] pt-8">
        {quietHead}
        <span className="flex flex-wrap gap-2.5">
          {ROUTES.map((r) => (
            <button key={r.g} onClick={() => onGoal(r.g)} className="group flex h-11 items-center gap-2 rounded-full bg-[var(--brand-primary-subtle)] pl-5 pr-4 text-[15px] font-medium text-[#1b2a52] ring-1 ring-transparent transition-shadow hover:ring-[#c2ceea]">
              {r.label}
              <ArrowRight className="size-4 text-[#5b5f6e] transition-transform group-hover:translate-x-0.5 group-hover:text-[#1b2a52]" />
            </button>
          ))}
        </span>
      </div>
    )
  if (GOAL_BAND === 6)
    return (
      <div className="mt-2 flex flex-col gap-4 rounded-[20px] bg-[linear-gradient(135deg,#f0f3fa_0%,#f6f8fc_100%)] px-6 py-5 @min-[960px]:flex-row @min-[960px]:items-center @min-[960px]:gap-8">
        <span className="shrink-0 @min-[960px]:w-[250px]">{quietHead}</span>
        <span className="grid flex-1 grid-cols-1 divide-y divide-[#e6ebf5] overflow-hidden rounded-2xl bg-white @min-[640px]:grid-cols-3 @min-[640px]:divide-x @min-[640px]:divide-y-0">
          {ROUTES.map((r) => (
            <button key={r.g} onClick={() => onGoal(r.g)} className="group flex h-14 items-center justify-between gap-3 whitespace-nowrap px-5 text-left text-[15px] font-medium text-[#1b2a52] transition-colors hover:bg-[#f7f9fd]">
              {r.label}
              <ArrowRight className="size-4 shrink-0 text-[#8f94a1] transition-transform group-hover:translate-x-0.5 group-hover:text-[#1b2a52]" />
            </button>
          ))}
        </span>
      </div>
    )
  const head = (
    <span className="flex flex-col gap-1">
      <span className="text-[20px] font-medium leading-7 tracking-[-0.01em] text-[#1b2a52]">What matters most to you?</span>
      <span className="text-[15px] leading-6 text-[#5b5f6e]">Pick a goal and we’ll build a plan around it, one you can adjust as you go.</span>
    </span>
  )
  if (GOAL_BAND === 2)
    return (
      <div className="mt-2 flex flex-col gap-5 rounded-[24px] border border-[#e3e7ef] bg-white p-6 @min-[960px]:flex-row @min-[960px]:items-center @min-[960px]:gap-8">
        <span className="flex shrink-0 items-start gap-4 @min-[960px]:w-[380px]">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--brand-primary-subtle)]">
            <Spark className="size-5" />
          </span>
          {head}
        </span>
        <span className="grid flex-1 grid-cols-1 gap-2.5 @min-[640px]:grid-cols-3">
          {ROUTES.map((r) => (
            <button key={r.g} onClick={() => onGoal(r.g)} className="group flex min-h-[72px] items-center justify-between gap-3 rounded-2xl bg-[#f4f6f9] px-5 py-3.5 text-left transition-colors hover:bg-[#eaeef5]">
              <span className="text-[15px] font-medium leading-[22px] text-[#1b2a52]">{r.label}</span>
              <ArrowRight className="size-4 shrink-0 text-[#1b2a52] transition-transform group-hover:translate-x-0.5" />
            </button>
          ))}
        </span>
      </div>
    )
  if (GOAL_BAND === 3)
    return (
      <div className="mt-6 flex flex-col gap-5">
        <span className="flex items-start gap-3">
          <Spark className="mt-1 size-5 shrink-0" />
          {head}
        </span>
        <span className="grid grid-cols-1 gap-4 @min-[760px]:grid-cols-3">
          {ROUTES.map((r, i) => (
            <button key={r.g} onClick={() => onGoal(r.g)} className="group flex flex-col rounded-[24px] bg-white p-6 text-left ring-1 ring-[#e9ecf2] transition-shadow hover:ring-[#c9d0dc]">
              <span className="text-[13px] tabular-nums text-[#8f94a1]">0{i + 1}</span>
              <span className="mt-3 text-[18px] font-medium leading-7 text-[#1b2a52]">{r.label}</span>
              <span className="text-[14px] leading-[22px] text-[#8f94a1]">{r.line}</span>
              <span className="mt-5 flex items-end justify-between gap-3 border-t border-[#eef0f4] pt-4">
                <span className="flex flex-col">
                  <span className="text-[20px] font-light leading-7 tracking-[-0.01em] tabular-nums text-[#1b2a52]">{r.fig}</span>
                  <span className="text-[12.5px] leading-4 text-[#8f94a1]">{r.figLabel}</span>
                </span>
                <span className="grid size-9 shrink-0 place-items-center rounded-full border border-[#e3e7ef] text-[#1b2a52] transition-colors group-hover:border-[#1b2a52] group-hover:bg-[#1b2a52] group-hover:text-white">
                  <ArrowRight className="size-4" />
                </span>
              </span>
            </button>
          ))}
        </span>
      </div>
    )
  return (
    <div className="mt-2 flex flex-col gap-5 rounded-[24px] bg-[var(--brand-primary-subtle)] p-6 @min-[640px]:p-7">
      <span className="flex items-start gap-3.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white">
          <Spark className="size-[18px]" />
        </span>
        {head}
      </span>
      <span className="grid grid-cols-1 gap-3 @min-[640px]:grid-cols-3">
        {ROUTES.map((r) => (
          <button key={r.g} onClick={() => onGoal(r.g)} className="group flex items-center justify-between gap-3 rounded-2xl border border-[#dfe5f2] bg-white px-5 py-4 text-left transition-colors hover:border-[#9fb0d6]">
            <span className="flex min-w-0 flex-col">
              <span className="text-[16px] font-medium leading-6 text-[#1b2a52]">{r.label}</span>
              <span className="text-[13.5px] leading-5 text-[#8f94a1]">
                <span className="font-medium text-[#1b2a52]">{r.fig}</span> {r.figLabel.toLowerCase()}
              </span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-[#1b2a52] transition-transform group-hover:translate-x-0.5" />
          </button>
        ))}
      </span>
    </div>
  )
}

/* ---------- the opportunities, scored (three looks while we compare) ---------- */

/** 1 a best match on top with the rest ranked under it, 2 scored cards on a navy band, 3 a fit meter beside a summary.
 *  0 keeps the plain four cards. */
const OPP_SHOW = Number(import.meta.env.VITE_OPP_SHOW ?? 0)
/** An opportunity that doesn't fit this property, to show how that reads (previews only). */
const UNFIT = (import.meta.env.VITE_UNFIT ?? '') as OppKey | ''
const MIN_LOT = 6_000

/** How well each opportunity fits: added value against cost and time, and what the lot and zoning allow, out of 100. */
const FIT: Record<OppKey, { score: number; why: string; no?: string }> = {
  improve: { score: 92, why: `Homes in Great condition sell for ${usd(Math.round(GREAT_FT - FAIR_FT))}/ft² more nearby` },
  adu: { score: 86, why: `Room for a detached ADU of up to ${fmt(ADU_MAX)} ft² behind the house` },
  expand: { score: 74, why: `Zoning allows ${fmt(EXTRA)} ft² more than you have today` },
  split: {
    score: 81,
    why: `Your ${HOME_FACTS.lot} ft² lot could divide into two of about ${fmt(PER_LOT)} ft²`,
    no: `Each new lot must be at least ${fmt(MIN_LOT)} ft² here; an equal split of your lot gives ${fmt(PER_LOT)} ft².`,
  },
}
const fitOf = (k: OppKey) => (k === UNFIT ? { ...FIT[k], score: 38 } : FIT[k])
const fits = (k: OppKey) => k !== UNFIT
const RANKED = [...OPP_NAV].sort((a, b) => fitOf(b.k).score - fitOf(a.k).score)
const GOOD = RANKED.filter((o) => fits(o.k))
const OUT = RANKED.filter((o) => !fits(o.k))
const fitWord = (s: number) => (s >= 85 ? 'Excellent fit' : s >= 70 ? 'Good fit' : 'Not a fit')
const FIT_NOTE = 'Fit score, out of 100: the value it could add against its cost and time, and what your lot and zoning allow.'

/** The score in a ring. */
function ScoreRing({ score, size = 56, dark, off }: { score: number; size?: number; dark?: boolean; off?: boolean }) {
  const r = size / 2 - 4
  const c = 2 * Math.PI * r
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={size > 70 ? 6 : 4} className={dark ? 'stroke-white/15' : 'stroke-[#e9ecf2]'} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={size > 70 ? 6 : 4}
          strokeLinecap="round"
          strokeDasharray={`${(c * score) / 100} ${c}`}
          className={off ? 'stroke-[#b6b9c3]' : 'stroke-[#058071]'}
        />
      </svg>
      <span
        className={cn('absolute font-semibold tabular-nums tracking-[-0.02em]', size > 70 ? 'text-[26px]' : 'text-[16px]', off ? 'text-[#8f94a1]' : dark ? 'text-white' : 'text-[#1b2a52]')}
        aria-label={`Fit score ${score} out of 100`}
      >
        {score}
      </span>
    </span>
  )
}

function Head({ dark }: { dark?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5">
      <h2 className={cn('text-[22px] font-medium leading-8', dark ? 'text-white' : 'text-[#1b2a52]')}>
        {GOOD.length === OPP_NAV.length ? `${GOOD.length} opportunities fit your property` : `${GOOD.length} of ${OPP_NAV.length} opportunities fit your property`}
      </h2>
      <p className={cn('text-[15px] leading-6', dark ? 'text-white/70' : 'text-[#5b5f6e]')}>Ranked by fit score, from your home’s condition, neighborhood sales, and what your lot and zoning allow.</p>
    </div>
  )
}

/** What a poor fit says instead of its facts: why, and a quiet way to read more. */
function NotFit({ k, open, dark }: { k: OppKey; open: () => void; dark?: boolean }) {
  const n = OPP_NAV.find((o) => o.k === k)!
  return (
    <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-dashed px-5 py-4', dark ? 'border-white/20' : 'border-[#d5dae4]')}>
      <ScoreRing score={fitOf(k).score} size={44} off dark={dark} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn('text-[12px] font-medium uppercase tracking-[0.06em]', dark ? 'text-white/55' : 'text-[#8f94a1]')}>Not a fit for your lot</span>
        <span className={cn('text-[16px] font-medium leading-6', dark ? 'text-white' : 'text-[#1b2a52]')}>{n.title}</span>
        <span className={cn('text-[14px] leading-5', dark ? 'text-white/70' : 'text-[#5b5f6e]')}>{FIT[k].no}</span>
      </span>
      <button onClick={open} className={cn('flex items-center gap-1 text-[14px] font-medium hover:underline', dark ? 'text-white' : 'text-[var(--blue)]')}>
        See the details <ChevronRight className="size-4" />
      </button>
    </div>
  )
}

function Pair({ k, dark }: { k: OppKey; dark?: boolean }) {
  return (
    <span className={cn('grid grid-cols-2 divide-x rounded-xl py-2.5', dark ? 'divide-white/10 bg-white/[0.06]' : 'divide-[#e9ecf2] bg-[#f6f7fa]')}>
      {PAIR[k].map(([v, l]) => (
        <span key={l} className="flex min-w-0 flex-col px-3">
          <span className={cn('truncate text-[14px] font-semibold leading-5 tabular-nums', dark ? 'text-white' : 'text-[#1b2a52]')}>{v}</span>
          <span className={cn('text-[12px] leading-4', dark ? 'text-white/60' : 'text-[#8f94a1]')}>{l}</span>
        </span>
      ))}
    </span>
  )
}

/* 1: the best match large, the rest ranked beneath it, a poor fit last and quiet */
function OppBest({ open }: { open: (k: OppKey) => void }) {
  const [top, ...rest] = GOOD
  const n = top
  return (
    <div className="flex flex-col gap-3 rounded-[28px] bg-[#f0f3fa] p-3">
      <div className="grid grid-cols-1 gap-2 rounded-[22px] bg-white p-2.5 shadow-[0_1px_2px_rgba(27,42,82,0.06),0_12px_32px_rgba(27,42,82,0.08)] @min-[760px]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <button onClick={() => open(n.k)} aria-label={n.cta} className="group relative aspect-[16/10] overflow-hidden rounded-[16px]">
          <span className="absolute inset-0">{CARDS[n.k].art}</span>
        </button>
        <div className="flex flex-col gap-5 p-4 @min-[760px]:p-6">
          <div className="flex items-start justify-between gap-4">
            <span className="flex flex-col gap-1.5">
              <span className="w-fit rounded-full bg-[#e6f3f1] px-2.5 py-0.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#058071]">Best match</span>
              <span className="text-[26px] font-medium leading-8 tracking-[-0.015em] text-[#1b2a52]">{n.title}</span>
            </span>
            <span className="flex flex-col items-center gap-1">
              <ScoreRing score={fitOf(n.k).score} size={84} />
              <span className="text-[12px] font-medium text-[#058071]">{fitWord(fitOf(n.k).score)}</span>
            </span>
          </div>
          <p className="text-[16px] leading-6 text-[#5b5f6e]">{fitOf(n.k).why}.</p>
          <Pair k={n.k} />
          <button onClick={() => open(n.k)} className="mt-auto flex h-12 items-center justify-center gap-2 rounded-full bg-[#1b2a52] text-[15px] font-medium text-white transition-colors hover:bg-[#25386b]">
            {n.cta} <ArrowRight className="size-4" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 @min-[760px]:grid-cols-2">
        {rest.map((o, i) => (
          <button
            key={o.k}
            onClick={() => open(o.k)}
            className="group flex items-center gap-4 rounded-[20px] border border-transparent bg-white p-2.5 pr-5 text-left transition-colors hover:border-[#c9d0dc]"
          >
            <span className="relative size-[104px] shrink-0 overflow-hidden rounded-[14px]">
              <span className="absolute inset-0">{CARDS[o.k].art}</span>
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#8f94a1]">No. {i + 2} · {fitWord(fitOf(o.k).score)}</span>
              <span className="text-[18px] font-medium leading-6 text-[#1b2a52]">{o.title}</span>
              <span className="line-clamp-2 text-[14px] leading-5 text-[#5b5f6e]">{fitOf(o.k).why}</span>
            </span>
            <ScoreRing score={fitOf(o.k).score} />
            <ChevronRight className="size-5 shrink-0 text-[#b6b9c3] transition-colors group-hover:text-[#1b2a52]" />
          </button>
        ))}
      </div>
      {OUT.map((o) => <NotFit key={o.k} k={o.k} open={() => open(o.k)} />)}
      <p className="px-2 pb-1 text-[12px] leading-[18px] text-[#8f94a1]">{FIT_NOTE}</p>
    </div>
  )
}

/* 2: the cards on a navy band, ranked, each wearing its score; a poor fit stays in the row, greyed, with the reason */
function OppBand({ open }: { open: (k: OppKey) => void }) {
  return (
    <div className="flex flex-col gap-6 rounded-[32px] bg-[#1b2a52] p-6 @min-[760px]:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <Head dark />
        <span className="flex items-center gap-2 text-[13px] text-white/60">
          <Info className="size-4" /> {FIT_NOTE.split(':')[0]}: value, cost, time, lot and zoning
        </span>
      </div>
      <div className="grid grid-cols-1 gap-4 @min-[560px]:grid-cols-2 @min-[960px]:grid-cols-4">
        {RANKED.map((o, i) => {
          const f = fitOf(o.k)
          const ok = fits(o.k)
          return (
            <div key={o.k} className={cn('group flex flex-col rounded-[24px] p-2.5', ok ? 'bg-white' : 'border border-white/15 bg-white/[0.04]')}>
              <button onClick={() => open(o.k)} aria-label={o.cta} className="relative aspect-[4/3] overflow-hidden rounded-[18px]">
                <span className={cn('absolute inset-0', !ok && 'opacity-40 grayscale')}>{CARDS[o.k].art}</span>
                <span className="absolute left-2.5 top-2.5 z-[520] flex items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3 shadow-[0_1px_4px_rgba(12,17,33,0.18)]">
                  <span className={cn('grid size-7 place-items-center rounded-full text-[13px] font-semibold tabular-nums text-white', ok ? 'bg-[#058071]' : 'bg-[#8f94a1]')}>{f.score}</span>
                  <span className={cn('text-[12.5px] font-semibold', ok ? 'text-[#1b2a52]' : 'text-[#5b5f6e]')}>{fitWord(f.score)}</span>
                </span>
                              </button>
              <div className="flex flex-1 flex-col px-2 pb-1 pt-3.5">
                {ok && i === 0 && <span className="mb-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#058071]">Best match</span>}
                <span className={cn('line-clamp-2 text-[18px] font-semibold leading-6 tracking-[-0.015em]', ok ? 'text-[#1b2a52]' : 'text-white')}>{o.title}</span>
                <span className={cn('mt-1 text-[14px] leading-5', ok ? 'text-[#5b5f6e]' : 'text-white/70')}>{ok ? f.why : f.no}</span>
                {ok && <span className="mb-3 mt-4"><Pair k={o.k} /></span>}
                {ok ? (
                  <button onClick={() => open(o.k)} className="mt-auto flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#1b2a52] px-2 text-[13.5px] font-medium text-white transition-colors hover:bg-[#25386b]">
                    {o.cta} <ArrowRight className="size-4" />
                  </button>
                ) : (
                  <button onClick={() => open(o.k)} className="mt-auto flex h-11 items-center justify-center gap-1 rounded-full border border-white/20 text-[14px] font-medium text-white transition-colors hover:border-white/40">
                    See why it doesn’t fit
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* 3: a summary on the left, a fit meter on the right: one row per opportunity, the bar its score, a line at the fit mark */
function OppMeter({ open }: { open: (k: OppKey) => void }) {
  const MARK = 60
  const best = GOOD[0]
  return (
    <div className="grid grid-cols-1 gap-3 rounded-[28px] bg-[#f0f3fa] p-3 @min-[900px]:grid-cols-[300px_minmax(0,1fr)]">
      <div className="flex flex-col justify-between gap-8 rounded-[22px] bg-[#1b2a52] p-6 text-white">
        <div className="flex flex-col gap-2">
          <span className="text-[12px] font-medium uppercase tracking-[0.06em] text-white/55">Opportunities that fit</span>
          <span className="text-[56px] font-medium leading-[60px] tracking-[-0.03em]">
            {GOOD.length}
            <span className="text-[28px] text-white/50"> of {OPP_NAV.length}</span>
          </span>
          <span className="text-[15px] leading-6 text-white/75">Ranked by how well each fits your home, your lot and what sells nearby.</span>
        </div>
        <div className="flex flex-col gap-3 border-t border-white/15 pt-5">
          <span className="text-[12px] font-medium uppercase tracking-[0.06em] text-white/55">Best match</span>
          <span className="flex items-center gap-3">
            <ScoreRing score={fitOf(best.k).score} size={52} dark />
            <span className="text-[17px] font-medium leading-6">{best.title}</span>
          </span>
          <button onClick={() => open(best.k)} className="mt-1 flex h-11 items-center justify-center gap-2 rounded-full bg-white text-[14px] font-medium text-[#1b2a52] transition-colors hover:bg-[#e8ecf5]">
            {best.cta} <ArrowRight className="size-4" />
          </button>
        </div>
      </div>
      <div className="flex flex-col rounded-[22px] bg-white px-2 py-2">
        {RANKED.map((o, i) => {
          const f = fitOf(o.k)
          const ok = fits(o.k)
          return (
            <button
              key={o.k}
              onClick={() => open(o.k)}
              className={cn('group grid grid-cols-[64px_minmax(0,1fr)_28px] items-center gap-4 rounded-2xl p-3 text-left transition-colors hover:bg-[#f7f8fa] @min-[700px]:grid-cols-[72px_minmax(0,1.1fr)_minmax(0,1fr)_28px]', i > 0 && 'border-t border-[#eef0f5]')}
            >
              <span className={cn('relative size-16 overflow-hidden rounded-xl @min-[700px]:size-[72px]', !ok && 'opacity-50 grayscale')}>
                <span className="absolute inset-0">{CARDS[o.k].art}</span>
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className={cn('text-[17px] font-medium leading-6', ok ? 'text-[#1b2a52]' : 'text-[#5b5f6e]')}>{o.title}</span>
                <span className="text-[14px] leading-5 text-[#5b5f6e]">{ok ? f.why : f.no}</span>
              </span>
              <span className="col-span-3 flex flex-col gap-1.5 @min-[700px]:col-span-1">
                <span className="flex items-baseline justify-between">
                  <span className={cn('text-[13px] font-medium', ok ? 'text-[#058071]' : 'text-[#8f94a1]')}>{fitWord(f.score)}</span>
                  <span className={cn('text-[20px] font-semibold tabular-nums', ok ? 'text-[#1b2a52]' : 'text-[#8f94a1]')}>
                    {f.score}
                    <span className="text-[13px] font-normal text-[#8f94a1]">/100</span>
                  </span>
                </span>
                <span className="relative h-2 rounded-full bg-[#eef0f5]">
                  <span className={cn('absolute inset-y-0 left-0 rounded-full', ok ? 'bg-[#058071]' : 'bg-[#b6b9c3]')} style={{ width: `${f.score}%` }} />
                  <span className="absolute -inset-y-1 w-px bg-[#1b2a52]/40" style={{ left: `${MARK}%` }} aria-hidden />
                </span>
              </span>
              <ChevronRight className="row-start-1 col-start-3 size-5 justify-self-end text-[#b6b9c3] transition-colors group-hover:text-[#1b2a52] @min-[700px]:col-start-4" />
            </button>
          )
        })}
        <p className="flex items-center gap-2 px-3 pb-2 pt-3 text-[12px] leading-[18px] text-[#8f94a1]">
          <span className="h-3 w-px bg-[#1b2a52]/40" aria-hidden /> A fit starts at {MARK}. {FIT_NOTE}
        </p>
      </div>
    </div>
  )
}

function OppShow({ open }: { open: (k: OppKey) => void }) {
  if (OPP_SHOW === 2) return <OppBand open={open} />
  return (
    <div className="flex flex-col gap-3">
      <Head />
      {OPP_SHOW === 1 ? <OppBest open={open} /> : <OppMeter open={open} />}
    </div>
  )
}

const SHORTNAME: Record<OppKey, string> = { improve: 'Improve', expand: 'Expand', adu: 'ADU', split: 'Lot split' }


/* ---------- 11: six cards, three to a row: the score, the four opportunities, the way to a plan ---------- */

/** How strongly the property suits the opportunities, out of 100: a prototype figure from condition, lot and sales. */
const OPP_SCORE = 82
/** The look of the four opportunity cards, picked at build time while we compare: 1 editorial, no frame, the photo
 *  carries the edge; 2 the photo fills the card with the words over a dark fade; 3 a soft grey panel with an inset
 *  photo and a round arrow; at the size of 2, with the words on white: 4 photo on top and the words below; 5 the photo
 *  fills the card under a white panel at the bottom; 6 the words on top and the photo below them; 7 a white card
 *  holding an inset photo with an Explore pill at its foot, the name, a line and the figures below; 8 gallery: a clean
 *  photo, the name with a quiet arrow, a line, and the figures under a hairline; 9 the name, its line and the two figures
 *  in a soft box on top, the photo with the way in below; 10 the name on the photo over a long, smooth, eased dark fade. */
const OPP_CARD = Number(import.meta.env.VITE_OPP_CARD ?? 9)

/** The score as a thin ring: a pale track and the teal share of it, the number light and large in the middle. */
function OppRing({ value, size = 200 }: { value: number; size?: number }) {
  const w = 5
  const r = (size - w) / 2
  const c = 2 * Math.PI * r
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#dcebe7" strokeWidth={w} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#058071" strokeWidth={w} strokeLinecap="round" strokeDasharray={`${(c * value) / 100} ${c}`} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center">
        {/* the number sits dead centre; the /100 hangs off its top right */}
        <span className="relative">
          <span className="text-[60px] font-light leading-none tracking-[-0.03em] tabular-nums text-[#1b2a52]">{value}</span>
          <span className="absolute left-full top-1 ml-1 text-[14px] leading-none text-[#8f94a1]">/100</span>
        </span>
      </span>
    </span>
  )
}

/** What the score means, on hover or focus of the small i beside its label. */
function ScoreTip() {
  const bands: [string, string, boolean][] = [['80–100', 'High potential', true], ['60–79', 'Moderate potential', false], ['0–59', 'Limited potential', false]]
  return (
    <span className="group/tip relative inline-flex">
      <span tabIndex={0} role="img" aria-label="About the opportunity score" className="grid size-4 place-items-center rounded-full text-[#8f94a1] outline-none hover:text-[#1b2a52] focus-visible:ring-2 focus-visible:ring-[var(--blue)]/40">
        <Info className="size-3.5" />
      </span>
      <span
        role="tooltip"
        className="pointer-events-none invisible absolute bottom-full left-1/2 z-30 mb-2 flex w-[288px] -translate-x-1/2 flex-col gap-3 rounded-xl bg-white p-4 text-left opacity-0 shadow-[0_8px_24px_rgba(16,24,40,0.14),0_0_0_1px_rgba(16,24,40,0.06)] transition-opacity group-hover/tip:visible group-hover/tip:opacity-100 group-focus-within/tip:visible group-focus-within/tip:opacity-100"
      >
        <span className="text-[13px] leading-5 text-[#5b5f6e]">
          How well your property suits adding value, from 0 to 100. It weighs your lot’s size and zoning, what nearby homes sold for, and your home’s condition.
        </span>
        <span className="flex flex-col">
          {bands.map(([range, word, on]) => (
            <span key={range} className={cn('flex items-center justify-between rounded-lg px-2 py-1.5 text-[13px] leading-5', on && 'bg-[#eef6f4]')}>
              <span className={cn('font-medium', on ? 'text-[#058071]' : 'text-[#1b2a52]')}>{word}</span>
              <span className="tabular-nums text-[#8f94a1]">{range}</span>
            </span>
          ))}
        </span>
      </span>
    </span>
  )
}

/** The first card: the score as a ring, centred, with what it means beneath. */
function ScoreCard() {
  return (
    <div className="relative isolate flex h-full min-h-[380px] flex-col overflow-hidden rounded-[32px] bg-[radial-gradient(110%_85%_at_50%_0%,#e7f3f0_0%,#f3f8f7_45%,#ffffff_100%)] ring-1 ring-[#e9ecf2]">
      {/* faint grid lines, as in the closing block, fading out from the top */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[size:32px_32px] bg-[position:-1px_-1px] [background-image:linear-gradient(to_right,rgba(5,128,113,0.09)_1px,transparent_1px),linear-gradient(to_bottom,rgba(5,128,113,0.09)_1px,transparent_1px)] [mask-image:radial-gradient(90%_70%_at_50%_0%,black_0%,transparent_100%)]" />
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <OppRing value={OPP_SCORE} />
        <span className="flex items-center gap-1.5 text-[16px] leading-6 text-[#1b2a52]">
          <span><span className="font-semibold">High</span> opportunity score</span>
          <ScoreTip />
        </span>
      </div>
    </div>
  )
}

function StrategyCard({ onPlan }: { onPlan?: () => void }) {
  return (
    <div className="flex h-full min-h-[380px] flex-col rounded-[28px] bg-[var(--brand-primary-subtle)] p-7">
      <span className="grid size-11 place-items-center rounded-full bg-white">
        <Spark className="size-5" />
      </span>
      <h3 className="mt-6 text-[22px] font-medium leading-[30px] tracking-[-0.01em] text-[#1b2a52]">{TITLE}</h3>
      <p className="mt-2 text-[15px] leading-6 text-[#5b5f6e]">{SUB}</p>
      <button onClick={onPlan} className="group/cta mt-auto flex h-12 items-center justify-center gap-2 self-start rounded-full bg-[#1b2a52] px-5 text-[15px] font-medium text-white transition-colors hover:bg-[#25386b]">
        Explore recommended plan <ArrowRight className="size-4 transition-transform group-hover/cta:translate-x-0.5" />
      </button>
    </div>
  )
}

function Eligible() {
  return (
    <span className="absolute left-3 top-3 z-[520] flex items-center gap-1 rounded-full bg-white/95 py-1 pl-1.5 pr-2.5 text-[12px] font-semibold leading-4 text-[#1b2a52]">
      <Check className="size-3.5 text-[var(--green)]" strokeWidth={2.5} />
      Eligible
    </span>
  )
}

function OppCard({ k, open }: { k: OppKey; open: () => void }) {
  const n = OPP_NAV.find((o) => o.k === k)!
  const art = CARDS[k].art
  const sub = META[k].sub
  const facts = PAIR[k]
  const facts_row = (
    <span className="flex gap-5">
      {facts.map(([v, l]) => (
        <span key={l} className="flex min-w-0 flex-col">
          <span className="whitespace-nowrap text-[16px] font-medium leading-6 tabular-nums text-[#1b2a52]">{v}</span>
          <span className="text-[12.5px] leading-4 text-[#8f94a1]">{l}</span>
        </span>
      ))}
    </span>
  )
  const arrow = (
    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#1b2a52] text-white">
      <ArrowRight className="size-4" />
    </span>
  )
  const plainFacts = (
    <span className="grid grid-cols-2 gap-4 border-t border-[#eef0f4] pt-3.5">
      {facts.map(([v, l]) => (
        <span key={l} className="flex min-w-0 flex-col">
          <span className="truncate text-[15px] font-medium leading-6 tabular-nums text-[#1b2a52]">{v}</span>
          <span className="text-[12.5px] leading-4 text-[#8f94a1]">{l}</span>
        </span>
      ))}
    </span>
  )
  if (OPP_CARD === 8)
    return (
      <button onClick={open} className="group flex h-full flex-col rounded-[28px] bg-white p-2 text-left ring-1 ring-[#e9ecf2] transition-shadow hover:ring-[#c9d0dc]">
        <span className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-[22px]">
          <span className="absolute inset-0">{art}</span>
        </span>
        <span className="flex flex-1 flex-col px-4 pb-4 pt-4">
          <span className="flex items-center justify-between gap-3">
            <span className="text-[18px] font-medium leading-7 tracking-[-0.01em] text-[#1b2a52]">{n.title}</span>
            <span className="grid size-8 shrink-0 place-items-center rounded-full border border-[#e3e7ef] text-[#1b2a52] transition-colors group-hover:border-[#1b2a52] group-hover:bg-[#1b2a52] group-hover:text-white">
              <ArrowRight className="size-3.5" />
            </span>
          </span>
          <span className="mt-0.5 text-[14px] leading-[22px] text-[#8f94a1]">{sub}</span>
          <span className="mt-auto pt-4">{plainFacts}</span>
        </span>
      </button>
    )
  if (OPP_CARD === 9)
    return (
      <button onClick={open} className="group flex h-full flex-col rounded-[28px] bg-white p-2 text-left ring-1 ring-[#e9ecf2] transition-shadow hover:ring-[#c9d0dc]">
        {/* the name, its line and the two figures first, then the photo with the way in */}
        <span className="flex flex-col px-4 pb-4 pt-4">
          <span className="text-[18px] font-medium leading-7 tracking-[-0.01em] text-[#1b2a52]">{n.title}</span>
          <span className="mt-0.5 text-[14px] leading-[22px] text-[#8f94a1]">{sub}</span>
          <span className="mt-4 grid grid-cols-2 divide-x divide-[#e9ecf2] rounded-xl bg-[#f6f7fa] py-2.5">
            {facts.map(([v, l]) => (
              <span key={l} className="flex min-w-0 flex-col px-3">
                <span className="truncate text-[14px] font-semibold leading-5 tabular-nums text-[#1b2a52]">{v}</span>
                <span className="text-[12px] leading-4 text-[#8f94a1]">{l}</span>
              </span>
            ))}
          </span>
        </span>
        <span className="relative mt-auto aspect-[16/10] w-full shrink-0 overflow-hidden rounded-[22px]">
          <span className="absolute inset-0">{art}</span>
          <span className="absolute bottom-3 right-3 flex h-9 items-center gap-1.5 rounded-full bg-white/95 px-3.5 text-[13.5px] font-medium text-[#1b2a52]">
            {n.cta} <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </span>
      </button>
    )
  if (OPP_CARD === 10)
    return (
      <button onClick={open} className="group flex h-full flex-col rounded-[28px] bg-white p-2 text-left ring-1 ring-[#e9ecf2] transition-shadow hover:ring-[#c9d0dc]">
        <span className="relative isolate min-h-[240px] w-full flex-1 overflow-hidden rounded-[22px]">
          <span className="absolute inset-0 -z-20">{art}</span>
          {/* a long eased fade, many stops so it has no visible edge */}
          <span aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-[70%] bg-[linear-gradient(to_top,rgba(10,17,36,0.82)_0%,rgba(10,17,36,0.66)_18%,rgba(10,17,36,0.46)_36%,rgba(10,17,36,0.26)_55%,rgba(10,17,36,0.11)_74%,rgba(10,17,36,0.03)_88%,rgba(10,17,36,0)_100%)]" />
          <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5">
            <span className="flex min-w-0 flex-col text-white">
              <span className="text-[19px] font-medium leading-7 tracking-[-0.01em]">{n.title}</span>
              <span className="mt-0.5 text-[13.5px] leading-5 text-white/80">{sub}</span>
            </span>
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-[#1b2a52] transition-transform group-hover:translate-x-0.5">
              <ArrowRight className="size-4" />
            </span>
          </span>
        </span>
        <span className="px-3 pb-2 pt-3.5">{plainFacts}</span>
      </button>
    )
  if (OPP_CARD === 7)
    return (
      <div className="group flex h-full flex-col rounded-[32px] bg-white p-2.5 ring-1 ring-[#e9ecf2] transition-shadow hover:ring-[#c9d0dc]">
        <span className="relative isolate min-h-[250px] w-full flex-1 overflow-hidden rounded-[24px]">
          <span className="absolute inset-0 -z-20">{art}</span>
          {/* frosted glass at the foot of the photo: a blur that fades in from above, with a soft dark tint, so the
              words read clearly over any picture */}
          <span aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-[46%] backdrop-blur-[10px] [mask-image:linear-gradient(to_top,black_55%,transparent_100%)]" />
          <span aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-[60%] bg-[linear-gradient(to_top,rgba(13,22,46,0.72)_0%,rgba(13,22,46,0.38)_50%,rgba(13,22,46,0)_100%)]" />
          <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
            <span className="flex min-w-0 flex-col text-white">
              <span className="text-[18px] font-medium leading-6 tracking-[-0.01em]">{n.title}</span>
              <span className="mt-0.5 text-[13px] leading-[18px] text-white/85">{sub}</span>
            </span>
            <button onClick={open} className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[14px] font-medium text-[#1b2a52] transition-colors hover:bg-[#eef1f7]">
              Explore <ArrowRight className="size-4" />
            </button>
          </span>
        </span>
        {/* two facts side by side in a soft box: the number on top, what it means underneath */}
        <span className="mt-2.5 grid grid-cols-2 divide-x divide-[#e9ecf2] rounded-xl bg-[#f6f7fa] py-2.5">
          {facts.map(([v, l]) => (
            <span key={l} className="flex min-w-0 flex-col px-3">
              <span className="truncate text-[14px] font-semibold leading-5 tabular-nums text-[#1b2a52]">{v}</span>
              <span className="text-[12px] leading-4 text-[#8f94a1]">{l}</span>
            </span>
          ))}
        </span>
      </div>
    )
  if (OPP_CARD === 4)
    return (
      <button onClick={open} className="group flex h-full min-h-[380px] flex-col overflow-hidden rounded-[28px] bg-white text-left ring-1 ring-[#e9ecf2] transition-shadow hover:ring-[#9aa3b5]">
        <span className="relative min-h-[180px] w-full flex-1 overflow-hidden">
          <span className="absolute inset-0">{art}</span>
          {k !== 'improve' && <Eligible />}
        </span>
        <span className="flex flex-col px-6 pb-5 pt-5">
          <span className="text-[20px] font-medium leading-7 tracking-[-0.01em] text-[#1b2a52]">{n.title}</span>
          <span className="mt-0.5 text-[14px] leading-[22px] text-[#8f94a1]">{sub}</span>
          <span className="mt-4 flex items-end justify-between gap-4">
            {facts_row}
            {arrow}
          </span>
        </span>
      </button>
    )
  if (OPP_CARD === 5)
    return (
      <button onClick={open} className="group relative isolate flex h-full min-h-[380px] flex-col justify-end overflow-hidden rounded-[28px] p-2.5 text-left ring-1 ring-[#e9ecf2] transition-shadow hover:ring-[#9aa3b5]">
        <span className="absolute inset-0 -z-10">{art}</span>
        {k !== 'improve' && <Eligible />}
        <span className="flex flex-col rounded-[20px] bg-white px-5 pb-4 pt-4">
          <span className="text-[19px] font-medium leading-7 tracking-[-0.01em] text-[#1b2a52]">{n.title}</span>
          <span className="mt-0.5 text-[14px] leading-[22px] text-[#8f94a1]">{sub}</span>
          <span className="mt-3 flex items-end justify-between gap-4 border-t border-[#eef0f4] pt-3">
            {facts_row}
            {arrow}
          </span>
        </span>
      </button>
    )
  if (OPP_CARD === 6)
    return (
      <button onClick={open} className="group flex h-full min-h-[380px] flex-col rounded-[28px] bg-white p-2.5 text-left ring-1 ring-[#e9ecf2] transition-shadow hover:ring-[#9aa3b5]">
        <span className="flex flex-col px-4 pb-4 pt-4">
          <span className="flex items-start justify-between gap-3">
            <span className="text-[20px] font-medium leading-7 tracking-[-0.01em] text-[#1b2a52]">{n.title}</span>
            {arrow}
          </span>
          <span className="mt-0.5 text-[14px] leading-[22px] text-[#8f94a1]">{sub}</span>
          <span className="mt-4">{facts_row}</span>
        </span>
        <span className="relative min-h-[150px] w-full flex-1 overflow-hidden rounded-[20px]">
          <span className="absolute inset-0">{art}</span>
          {k !== 'improve' && <Eligible />}
        </span>
      </button>
    )
  if (OPP_CARD === 2)
    return (
      <button onClick={open} className="group relative isolate flex h-full min-h-[380px] flex-col justify-end overflow-hidden rounded-[28px] text-left ring-1 ring-[#e9ecf2] transition-shadow hover:ring-[#9aa3b5]">
        <span className="absolute inset-0 -z-20">{art}</span>
        <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgba(13,22,46,0.92)_0%,rgba(13,22,46,0.6)_42%,rgba(13,22,46,0)_72%)]" />
        {k !== 'improve' && <Eligible />}
        <span className="flex flex-col p-6 text-white">
          <span className="text-[22px] font-medium leading-7 tracking-[-0.01em]">{n.title}</span>
          <span className="mt-1 text-[14px] leading-[22px] text-white/75">{sub}</span>
          <span className="mt-5 flex items-end justify-between gap-4 border-t border-white/20 pt-4">
            <span className="flex gap-6">
              {facts.map(([v, l]) => (
                <span key={l} className="flex flex-col">
                  <span className="text-[16px] font-medium leading-6 tabular-nums">{v}</span>
                  <span className="text-[12.5px] leading-4 text-white/60">{l}</span>
                </span>
              ))}
            </span>
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-[#1b2a52]">
              <ArrowRight className="size-4" />
            </span>
          </span>
        </span>
      </button>
    )
  if (OPP_CARD === 3)
    return (
      <button onClick={open} className="group flex h-full flex-col rounded-[28px] bg-[#f5f7fa] p-2 text-left ring-1 ring-transparent transition-shadow hover:ring-[#d5dbe5]">
        <span className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-[22px]">
          <span className="absolute inset-0">{art}</span>
          {k !== 'improve' && <Eligible />}
        </span>
        <span className="flex flex-1 flex-col px-4 pb-4 pt-5">
          <span className="text-[20px] font-medium leading-7 tracking-[-0.01em] text-[#1b2a52]">{n.title}</span>
          <span className="mt-1 text-[14px] leading-[22px] text-[#8f94a1]">{sub}</span>
          <span className="mt-4 grid grid-cols-2 divide-x divide-[#eef0f4] rounded-2xl bg-white py-3">
            {facts.map(([v, l]) => (
              <span key={l} className="flex min-w-0 flex-col px-3.5">
                <span className="truncate text-[15px] font-medium leading-6 tabular-nums text-[#1b2a52]">{v}</span>
                <span className="text-[12.5px] leading-4 text-[#8f94a1]">{l}</span>
              </span>
            ))}
          </span>
          <span className="mt-auto flex items-center justify-between pt-5">
            <span className="text-[15px] font-medium text-[#1b2a52]">{n.cta}</span>
            <span className="grid size-10 place-items-center rounded-full bg-[#1b2a52] text-white">
              <ArrowRight className="size-4" />
            </span>
          </span>
        </span>
      </button>
    )
  return (
    <button onClick={open} className="group flex h-full flex-col text-left">
      <span className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-[24px] ring-1 ring-[#e9ecf2] transition-shadow group-hover:ring-[#9aa3b5]">
        <span className="absolute inset-0">{art}</span>
        {k !== 'improve' && <Eligible />}
      </span>
      <span className="flex flex-1 flex-col px-1 pt-5">
        <span className="text-[20px] font-medium leading-7 tracking-[-0.01em] text-[#1b2a52]">{n.title}</span>
        <span className="mt-1 text-[14px] leading-[22px] text-[#8f94a1]">{sub}</span>
        <span className="mt-4 grid grid-cols-2 gap-4 border-t border-[#e9ecf2] pt-4">
          {facts.map(([v, l]) => (
            <span key={l} className="flex min-w-0 flex-col">
              <span className="truncate text-[17px] font-medium leading-6 tabular-nums text-[#1b2a52]">{v}</span>
              <span className="text-[13px] leading-5 text-[#8f94a1]">{l}</span>
            </span>
          ))}
        </span>
        <span className="mt-auto flex items-center gap-1.5 pt-5 text-[15px] font-medium text-[var(--blue)]">
          {n.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </span>
    </button>
  )
}

function OppGrid({ open, onPlan }: { open: (k: OppKey) => void; onPlan?: () => void }) {
  return (
    <div className={cn('grid grid-cols-1 @min-[640px]:grid-cols-2 @min-[960px]:grid-cols-3', OPP_CARD === 1 ? 'gap-x-6 gap-y-10' : 'gap-5')}>
      <ScoreCard />
      {OPP_NAV.map((o) => <OppCard key={o.k} k={o.k} open={() => open(o.k)} />)}
      <StrategyCard onPlan={onPlan} />
    </div>
  )
}

/* ---------- the page ---------- */

export function PropertyOverview({ open, onPlan, onGoal }: { open: (k: OppKey) => void; onPlan?: () => void; onGoal?: (g: Goal) => void }) {
  // the property in one line of facts, then the opportunities front and centre, then the sales behind them
  return (
    <div className="@container flex flex-col gap-16 lg:[@media(max-height:859px)]:gap-12">
      <div className="flex flex-col gap-3">
        <h2 className="text-[26px] font-medium leading-9 text-[#1b2a52]">Property overview</h2>
        <Glance />
      </div>

      <section className="flex flex-col gap-6">
        {OPP_SHOW ? (
          <OppShow open={open} />
        ) : (
          <>
            <div className="flex flex-col gap-0.5">
              <h2 className="text-[22px] font-medium leading-8 text-[#1b2a52]">{OPP_NAV.length} opportunities identified for your property</h2>
              <p className="text-[15px] leading-6 text-[#5b5f6e]">Based on your home’s condition, neighborhood sales, and land capacity.</p>
            </div>
            <OppList open={open} onPlan={onPlan} />
          </>
        )}
        {OPP_ROW !== 11 && (GOAL_BAND && onGoal ? <GoalBand onGoal={onGoal} /> : onPlan && <PlanBand onClick={onPlan} />)}
      </section>

      <section className="flex flex-col gap-4">
        <Neighborhood />
      </section>

      {OPP_ROW < 8 && <ReviveHelp />}
    </div>
  )
}
