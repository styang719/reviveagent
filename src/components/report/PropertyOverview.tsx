import { ArrowRight, Banknote, Check, FileCheck, HardHat, PencilRuler, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CompsMap, type MapComp } from '@/components/property/MapPhotos'
import { ConditionBadge, Dots } from '@/components/report/ConditionAnalysis'
import { LotPreview } from '@/components/report/LandMap'
import { ScheduleCallDialog } from '@/components/report/ScheduleCall'
import { OnlineSourcesLink } from '@/components/report/ValueBreakdown'
import { ADU_COMPS, ADU_MAX, EXTRA, LIVING, OPP_NAV, PER_LOT, SPLIT_COMPS, type OppKey } from '@/data/overview'
import { ADDED, ARV, AS_IS } from '@/data/renovation'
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

/** One column of the open row: label, the figure, one line that gives it context, and where it comes from. */
function Cell({ label, value, detail, source, big, className }: { label: string; value: React.ReactNode; detail: React.ReactNode; source: React.ReactNode; big?: boolean; className?: string }) {
  return (
    <div className={cn('flex min-w-0 flex-col py-4 lg:[@media(max-height:859px)]:py-3', className)}>
      <span className="text-[14px] leading-5 text-[#5b5f6e]">{label}</span>
      <span className={cn('mt-1.5 flex items-center font-medium tabular-nums text-[#1b2a52]', big ? 'min-h-10 text-[34px] leading-10 tracking-[-0.02em]' : 'min-h-10 text-[24px] leading-8 tracking-[-0.01em]')}>{value}</span>
      <span className="mt-1.5 text-[14px] leading-5 text-[#3d4357]">{detail}</span>
      <span className="mt-auto flex items-start gap-1.5 pt-2 text-[12px] leading-4 text-[#8f94a1] lg:[@media(max-height:859px)]:hidden">
        <FileCheck className="mt-px size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
        <span>{source}</span>
      </span>
    </div>
  )
}

function Glance() {
  const similar = COMPS.filter((c) => c.kind !== 'arv').length
  const line = '@min-[760px]:border-l @min-[760px]:border-[#e3e7ef] @min-[760px]:pl-7'
  return (
    // no card: hairlines above and below; the as-is value larger on the left as the anchor.
    // each figure carries one line of context (the condition that sells best, the floor area the lot allows) and its source
    <div className="grid grid-cols-2 gap-x-5 border-y border-[#e3e7ef] @min-[760px]:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))] @min-[760px]:gap-x-7">
      <Cell
        big
        label="Estimated as-is value"
        value={usd(AS_IS)}
        detail={<OnlineSourcesLink />}
        source={`Based on ${similar} nearby sales in similar condition`}
        className="col-span-2 border-b border-[#e3e7ef] @min-[760px]:col-span-1 @min-[760px]:border-b-0"
      />
      <Cell
        label="Home condition"
        value={<ConditionBadge level={2} tone="navy" who="Your home" bare />}
        detail={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            Best-selling nearby:
            <span className="inline-flex items-center gap-2 whitespace-nowrap">
              <span className="font-semibold text-[var(--green)]">Great</span>
              <Dots level={4} tone="teal" size={7} />
            </span>
          </span>
        }
        source={`Rated from your ${HOME.photoCount} photos and nearby sales`}
        className={line}
      />
      <Cell label="Home size" value={`${HOME_FACTS.sqft} ft²`} detail={`${HOME_FACTS.beds} beds · ${HOME_FACTS.baths} baths`} source="County record" className={cn(line, 'border-l border-[#e3e7ef] pl-5')} />
      <Cell
        label="Lot size"
        value={`${HOME_FACTS.lot} ft²`}
        detail={<>Allows up to <span className="font-medium tabular-nums text-[#1b2a52]">{fmt(ALLOWED)} ft²</span> of floor area</>}
        source="County record · zoning estimate, not confirmed"
        className={cn(line, 'col-span-2 border-t border-[#e3e7ef] @min-[760px]:col-span-1 @min-[760px]:border-t-0')}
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
const OPP_ROW = Number(import.meta.env.VITE_OPPROW ?? 1)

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
      <button onClick={open} className="group relative isolate flex min-h-[84px] w-full items-center gap-5 overflow-hidden rounded-2xl bg-[#1b2a52] px-5 py-2.5 lg:[@media(max-height:859px)]:min-h-[72px] text-left transition-shadow hover:shadow-[0_12px_28px_rgba(27,42,82,0.18)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue)]/50">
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
        <span className="relative z-[510] flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white px-4 text-[14px] @min-[860px]:w-[206px] font-medium text-[#1b2a52] transition-colors group-hover:bg-[#f3f5f9]">
          <span className="hidden @min-[860px]:inline">{n.cta}</span>
          <span className="@min-[860px]:hidden">Explore</span>
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </button>
    )
  if (OPP_ROW === 3)
    return (
      <button onClick={open} className="group flex min-h-[84px] w-full items-stretch lg:[@media(max-height:859px)]:min-h-[72px] overflow-hidden rounded-2xl border border-[#e3e7ef] bg-white text-left transition-[border-color,box-shadow] hover:border-[#c9d0dc] hover:shadow-[0_10px_24px_rgba(27,42,82,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue)]/40">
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

function OppList({ open }: { open: (k: OppKey) => void }) {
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

/* ---------- the page ---------- */

export function PropertyOverview({ open }: { open: (k: OppKey) => void }) {
  // the property in one line of facts, then the opportunities front and centre, then the sales behind them
  return (
    <div className="@container flex flex-col gap-9 pb-24 lg:[@media(max-height:859px)]:gap-6">
      <div className="flex flex-col gap-3">
        <h2 className="text-[26px] font-medium leading-9 text-[#1b2a52]">Property overview</h2>
        <Glance />
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[22px] font-medium leading-8 text-[#1b2a52]">Explore property opportunities</h2>
          <p className="text-[15px] leading-6 text-[#5b5f6e]">Discover what’s possible based on your property and neighborhood.</p>
        </div>
        <OppList open={open} />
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
