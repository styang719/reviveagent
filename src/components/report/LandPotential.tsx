import { ArrowRight, ArrowUpRight, CalendarClock, Columns2, FileCheck2, HousePlus, Landmark, PencilRuler } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { type RingDetails, ScoreRing } from '@/components/report/ConditionAnalysis'
import { LandMap, LotPreview } from '@/components/report/LandMap'
import { HelpPanel, type HelpItem } from '@/components/report/ValueBreakdown'
import LAND from '@/data/landLot.json'
import { ALLOWED, OPEN } from '@/data/scores'
import { HOME_FACTS } from '@/data/reportHome'

// Land potential: how much of the lot is open, the home as it stands, and the floor area the lot allows.
// Sample figures from the lot size, zoning and the home's footprint.

const n = (s: string) => parseInt(s.replace(/,/g, ''), 10)
const LOT = n(HOME_FACTS.lot)
// share of the lot that is open and usable: not built on and outside the setbacks (the open area on the map)
const NOW = n(HOME_FACTS.sqft)
const fmt = (v: number) => v.toLocaleString('en-US')
const ft = (v: number) => `${fmt(v)} ft²`
const OPEN_DETAILS: RingDetails = {
  title: `Usable land · ${OPEN}%`,
  text: 'The open part of your lot that isn’t built on and sits outside the setbacks. This is where an ADU or an addition could go.',
  rows: [
    ['Lot', ft(LOT)],
    ['House footprint', ft(LAND.houseFt)],
    ['Setbacks and driveway', ft(LOT - LAND.houseFt - LAND.openFt)],
    ['Usable open area', <span key="v" className="text-[var(--green)]">{ft(LAND.openFt)}</span>],
  ],
  note: 'Estimated from the lot outline and typical setbacks. The city confirms final setbacks at permitting.',
}

// What the lot allows, from California's ADU and SB 9 rules applied to this lot. Sample estimates.
const OPTIONS = [
  { kind: 'adu', icon: HousePlus, title: 'ADU', status: 'Eligible', ok: true, label: 'Size', size: 'Up to 1,200 ft²', cta: 'Customize my ADU' },
  { kind: 'split', icon: Columns2, title: 'Lot split', status: 'Eligible', ok: true, label: 'New lots', size: `2 lots of about ${fmt(Math.round(LOT / 2 / 25) * 25)} ft²`, cta: 'Customize my lot' },
] as const

// how a build on the lot gets done; the same panel as the renovation section, worded for new building
const LAND_HELP: HelpItem[] = [
  { icon: PencilRuler, title: 'Design', text: 'Plans sized to your lot and the city’s rules.' },
  { icon: FileCheck2, title: 'Permit and build', text: 'Surveys, permits and construction, all handled.' },
  { icon: CalendarClock, title: 'Pay at completion', text: 'No upfront cost. Pay once the build is done.' },
]

/** One thing you could build: its name and eligibility, a picture of it on the lot, its size and a next step. */
function Option({ o }: { o: (typeof OPTIONS)[number] }) {
  const Icon = o.icon
  const [, setParams] = useSearchParams()
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-[#e3e7ef] p-5">
      <div className="flex items-center justify-between gap-4">
        <span className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#f3f5f9] text-[#1b2a52]">
            <Icon className="size-5" strokeWidth={1.75} />
          </span>
          <span className="text-[17px] font-semibold">{o.title}</span>
        </span>
        <span className={o.ok ? 'shrink-0 rounded-full bg-[#dff1ed] px-2.5 py-1 text-[12px] font-medium text-[#0b4f47]' : 'shrink-0 rounded-full bg-[#f3f5f9] px-2.5 py-1 text-[12px] font-medium text-[#5b5f6e]'}>
          {o.status}
        </span>
      </div>
      <LotPreview kind={o.kind} />
      <div className="flex items-center justify-between gap-4">
        <span className="text-[14px] text-[#5b5f6e]">{o.label}</span>
        <span className="text-[16px] font-medium">{o.size}</span>
      </div>
      <button
        onClick={() =>
          setParams((p) => {
            p.set('lot', o.kind)
            return p
          })
        }
        className="group mt-auto flex h-10 items-center justify-center gap-1.5 self-start rounded-lg border border-[#d5dae3] bg-white px-4 text-[14px] font-medium text-[#1b2a52] transition-colors hover:bg-[#f3f5f9] max-[480px]:self-stretch"
      >
        {o.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </button>
    </div>
  )
}

/** A floor area as a big light number with its unit, a bold title, one line under it and a link to comps. */
function Size({ value, title, text, to }: { value: number; title: string; text: string; to: string }) {
  return (
    <div className="flex min-w-0 flex-col">
      <span className="flex items-baseline gap-1">
        <span className="text-[32px] font-light leading-9 tracking-[-0.01em] tabular-nums">{fmt(value)}</span>
        <span className="text-[16px]">ft²</span>
      </span>
      <span className="mt-4 text-[17px] font-semibold leading-6">{title}</span>
      <p className="mt-1 text-[14px] leading-[22px] text-[#5b5f6e]">{text}</p>
      <Link to={to} className="group mt-auto flex items-center gap-1.5 self-start pt-6 text-[15px] font-medium text-[var(--blue)]">
        See comps <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </div>
  )
}

// where the banner's call to action goes; a placeholder until the legislation page exists
const BILLS_URL = 'https://leginfo.legislature.ca.gov/'

/** A navy note over the section: new state housing bills that could widen what the lot allows. */
export function BillsBanner() {
  return (
    <div className="relative mt-2 flex flex-col gap-4 overflow-hidden rounded-2xl bg-[#f3f5f9] px-5 py-4 text-[#1b2a52] @min-[640px]:flex-row @min-[640px]:items-center @min-[640px]:gap-5">
      <div className="relative flex flex-1 items-start gap-3.5 @min-[640px]:items-center">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-[#1b2a52] shadow-[0_1px_3px_rgba(16,24,40,0.08)]">
          <Landmark className="size-[18px]" strokeWidth={1.75} />
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="text-[15px] font-semibold leading-6">3 Senate bills may unlock opportunities for your property</span>
          <span className="text-[13px] leading-5 text-[#5b5f6e]">See how housing legislation could expand what you can build.</span>
        </span>
      </div>
      <a
        href={BILLS_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="relative flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#d5dae3] bg-white px-4 text-[14px] font-medium text-[#1b2a52] transition-colors hover:border-[#b6bdca]"
      >
        See the bills <ArrowUpRight className="size-4" />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    </div>
  )
}

export function LandPotential({ map = true }: { map?: boolean }) {
  const [, setParams] = useSearchParams()
  // with the map moved to the top of the page, the bills banner goes up with it
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-[22px] font-medium leading-8">Land potential analysis</h2>
        <p className="text-[14px] leading-5 text-[#5b5f6e]">Based on the {fmt(LOT)} ft² lot, its zoning and larger homes that sold nearby.</p>
      </div>
      {map && <BillsBanner />}

      {/* same layout as the condition score row above: ring, a divider, then two equal columns, all evenly spaced */}
      <div className="grid grid-cols-1 gap-10 py-10 @min-[480px]:grid-cols-2 @min-[480px]:gap-x-10 @min-[820px]:grid-cols-[auto_1px_minmax(0,1fr)_minmax(0,1fr)] @min-[820px]:gap-x-8 @min-[820px]:px-10 @min-[1200px]:grid-cols-[auto_1px_minmax(0,340px)_minmax(0,1fr)] @min-[1200px]:gap-x-16">
        <div className="flex justify-center @min-[480px]:col-span-2 @min-[820px]:col-span-1">
          <ScoreRing
            value={OPEN}
            size={176}
            details={OPEN_DETAILS}
            label={
              <>
                <span className="font-semibold">Usable</span> land
              </>
            }
          />
        </div>
        <span aria-hidden className="hidden w-px self-stretch bg-[#e3e7ef] @min-[820px]:block" />
        <Size
          value={NOW}
          title="Existing property"
          text={`${HOME_FACTS.beds} bed, ${HOME_FACTS.baths} bath · ${HOME_FACTS.lot} ft² lot`}
          to="/report/comps?size=current"
        />
        <Size
          value={ALLOWED}
          title="Addition, remodel or teardown"
          text={`${fmt(ALLOWED - NOW)} ft² of additional floor area tied to the existing home.`}
          to="/report/comps?size=expanded"
        />
      </div>

      {map && <LandMap />}

      <div className="flex flex-col gap-4 pt-6">
        <div className="flex flex-col gap-1">
          <h3 className="text-[18px] font-medium leading-7">What can you build on this land</h3>
          <p className="text-[14px] leading-5 text-[#5b5f6e]">Your {fmt(LOT)} ft² lot offers up to 1,200 ft² of potential buildable area, with nearby land values around $1,350 per ft².</p>
        </div>
        <div className="grid grid-cols-1 gap-4 @min-[640px]:grid-cols-2 @min-[880px]:grid-cols-3">
          {OPTIONS.map((o) => (
            <Option key={o.title} o={o} />
          ))}
          <div className="@min-[640px]:col-span-2 @min-[880px]:col-span-1">
            <HelpPanel title="One team builds it from plan to finish" items={LAND_HELP} />
          </div>
        </div>
      </div>

      <Guidelines
        open={() =>
          setParams((p) => {
            p.set('lot', 'rules')
            return p
          })
        }
      />
    </div>
  )
}

// the zoning rules that matter most, in brief; the full set is on the build guidelines page
const GLANCE = [
  { label: 'Largest home', value: '5,175 ft²', note: 'Floor area on this lot' },
  { label: 'Height', value: '28 ft', note: 'Up to two stories' },
  { label: 'Setbacks', value: '20 · 10 · 20 ft', note: 'Front, sides, rear' },
  { label: 'ADU', value: '1,200 ft²', note: 'Detached, 4 ft from lot lines' },
]

/** Build guidelines in brief: the zone, four key limits and the way into the full rules. */
function Guidelines({ open }: { open: () => void }) {
  return (
    <div className="flex flex-col gap-4 pt-10">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-[18px] font-medium leading-7">Build guidelines</h3>
            <span className="rounded-full bg-[#f3f5f9] px-2.5 py-0.5 text-[13px] font-medium text-[#1b2a52]">Zone RS-3</span>
          </div>
          <p className="text-[14px] leading-5 text-[#5b5f6e]">Zoned for single-family homes, low density. The limits that shape what you can build.</p>
        </div>
        <button
          onClick={open}
          className="group flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-[#d5dae3] bg-white px-4 text-[14px] font-medium text-[#1b2a52] transition-colors hover:bg-[#f3f5f9]"
        >
          See all build guidelines <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>
      <button
        onClick={open}
        aria-label="See all build guidelines"
        className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-[#e3e7ef] text-left ring-1 ring-[#e3e7ef] transition-shadow hover:shadow-[0_6px_20px_rgba(16,24,40,0.08)] @min-[720px]:grid-cols-4"
      >
        {GLANCE.map((g) => (
          <span key={g.label} className="flex flex-col gap-1 bg-white px-5 py-4">
            <span className="text-[13px] text-[#8f94a1]">{g.label}</span>
            <span className="text-[20px] font-medium leading-7 tabular-nums text-[#1b2a52]">{g.value}</span>
            <span className="text-[13px] leading-5 text-[#8f94a1]">{g.note}</span>
          </span>
        ))}
      </button>
    </div>
  )
}
