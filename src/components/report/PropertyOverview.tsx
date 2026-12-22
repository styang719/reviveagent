import { ArrowRight, Banknote, Check, FileCheck, HardHat, PencilRuler } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CompsMap, type MapComp } from '@/components/property/MapPhotos'
import { ConditionBadge, Dots } from '@/components/report/ConditionAnalysis'
import { LotPreview } from '@/components/report/LandMap'
import { ScheduleCallDialog } from '@/components/report/ScheduleCall'
import { OnlineSourcesLink } from '@/components/report/ValueBreakdown'
import { ADU_COMPS, ADU_MAX, EXTRA, OPP_NAV, PER_LOT, SPLIT_COMPS, type OppKey } from '@/data/overview'
import { ADDED, AS_IS } from '@/data/renovation'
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
    <div className={cn('flex min-w-0 flex-col py-6', className)}>
      <span className="text-[14px] leading-5 text-[#5b5f6e]">{label}</span>
      <span className={cn('mt-1.5 flex items-center font-medium tabular-nums text-[#1b2a52]', big ? 'min-h-11 text-[36px] leading-[44px] tracking-[-0.02em]' : 'min-h-11 text-[24px] leading-8 tracking-[-0.01em]')}>{value}</span>
      <span className="mt-1.5 text-[14px] leading-5 text-[#3d4357]">{detail}</span>
      <span className="mt-auto flex items-start gap-1.5 pt-3 text-[12px] leading-4 text-[#8f94a1]">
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

/** A full picture with the name, a frosted box holding the one number and one fact behind it, and the way in below.
 *  It fills whatever cell the layout gives it; in a wide cell the box sets the number and the fact side by side. */
function OppCard({ k, open, className }: { k: OppKey; open: () => void; className?: string }) {
  const n = OPP_NAV.find((o) => o.k === k)!
  const c = CARDS[k]
  return (
    <button
      onClick={open}
      className={cn(
        '@container group relative isolate flex h-[400px] min-w-0 flex-col justify-end overflow-hidden rounded-[22px] bg-[#1b2a52] text-left shadow-[0_1px_2px_rgba(27,42,82,0.06)] transition-shadow duration-300 hover:shadow-[0_16px_36px_rgba(27,42,82,0.18)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue)]/50 focus-visible:ring-offset-2 @min-[560px]:h-full',
        className,
      )}
    >
      <span className="absolute inset-0 -z-10">{c.art}</span>
      {/* darkens the lower half so the white text and the frosted box read on any picture */}
      <span className="pointer-events-none absolute inset-0 z-[500] bg-[linear-gradient(180deg,rgba(12,17,33,0)_30%,rgba(12,17,33,0.55)_58%,rgba(12,17,33,0.88)_100%)]" />
      <span className="absolute left-3.5 top-3.5 z-[510] rounded-full bg-[#25262c8c] px-2.5 py-1 text-[12px] font-medium text-white backdrop-blur-md">{c.chip}</span>
      <span className="relative z-[510] flex flex-col gap-3 p-4">
        <span className="px-1 text-[20px] font-medium leading-7 text-white">{n.title}</span>
        <span className="flex flex-col gap-2.5 rounded-2xl bg-white/12 px-4 py-3 ring-1 ring-inset ring-white/15 backdrop-blur-xl @min-[460px]:flex-row @min-[460px]:items-end @min-[460px]:justify-between @min-[460px]:gap-6">
          <span className="flex flex-col">
            <span className="text-[24px] font-medium leading-8 tracking-[-0.01em] tabular-nums text-white">{c.metric}</span>
            <span className="text-[13px] leading-5 text-white/75">{c.label}</span>
          </span>
          <span className="flex flex-col gap-0.5 border-t border-white/15 pt-2.5 @min-[460px]:border-l @min-[460px]:border-t-0 @min-[460px]:pl-5 @min-[460px]:pt-0">
            <span className="text-[12px] leading-4 text-white/70">{c.detail.k}</span>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] font-medium leading-5 tabular-nums text-white">
              <span className="inline-flex items-center gap-1">{c.detail.v}</span>
              {c.detail.sample && <span className="rounded-full bg-white/15 px-1.5 py-px text-[11px] font-medium leading-4 text-white/85">Illustrative</span>}
            </span>
          </span>
        </span>
        <span className="flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-white px-3 text-[14px] font-medium text-[#1b2a52] transition-colors group-hover:bg-[#f3f5f9]">
          {n.cta}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </span>
    </button>
  )
}

/** Three ways to lay out the four cards, each on its own link:
 *  1 bento: improving the home tall on the left, expanding wide on top right, the ADU and the split side by side under it
 *  2 staggered: two rows, the wide card swapping sides, so no two cards line up into a stiff grid
 *  3 compact pairs: two per row at a landscape height, the number and the fact side by side in the box */
const OPP_GRID = Number(import.meta.env.VITE_OPPGRID ?? 1)

function OppGrid({ open }: { open: (k: OppKey) => void }) {
  const card = (k: OppKey, cls?: string) => <OppCard key={k} k={k} open={() => open(k)} className={cls} />
  if (OPP_GRID === 2)
    return (
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 @min-[560px]:h-[340px] @min-[560px]:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
          {card('improve')}
          {card('expand')}
        </div>
        <div className="grid grid-cols-1 gap-4 @min-[560px]:h-[340px] @min-[560px]:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)]">
          {card('adu')}
          {card('split')}
        </div>
      </div>
    )
  if (OPP_GRID === 3)
    return (
      <div className="grid grid-cols-1 gap-4 @min-[560px]:auto-rows-[320px] @min-[560px]:grid-cols-[repeat(2,minmax(0,1fr))]">
        {OPP_NAV.map((o) => card(o.k))}
      </div>
    )
  return (
    <div className="grid grid-cols-1 gap-4 @min-[560px]:grid-cols-[repeat(2,minmax(0,1fr))] @min-[560px]:grid-rows-[300px_340px_300px] @min-[900px]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1fr)] @min-[900px]:grid-rows-[320px_320px]">
      {card('improve', '@min-[560px]:col-span-2 @min-[900px]:col-span-1 @min-[900px]:row-span-2')}
      {card('expand', '@min-[900px]:col-span-2')}
      {card('adu')}
      {card('split', '@min-[560px]:col-span-2 @min-[900px]:col-span-1')}
    </div>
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
        <OppGrid open={open} />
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
