import { ArrowRight, ArrowUpRight, CalendarClock, Columns2, FileCheck2, HousePlus, Landmark, PencilRuler, Sparkles } from 'lucide-react'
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

// the state bills the summary points to, on the legislature's site
const BILLS = {
  sb9: 'https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202120220SB9',
  sb79: 'https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260SB79',
}

function Bill({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-baseline gap-0.5 font-medium text-[var(--blue)] underline decoration-[var(--blue)]/30 underline-offset-[3px] hover:decoration-[var(--blue)]">
      {children}
      <ArrowUpRight className="size-3.5 self-center" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  )
}

/** Build guidelines in brief, written as a short summary: the zone and its limits, what state law adds, what to check, and the way into the full rules. */
function Guidelines({ open }: { open: () => void }) {
  const b = 'font-semibold text-[var(--ink)]'
  return (
    <div className="flex flex-col gap-5 pt-10">
      <h3 className="text-[18px] font-medium leading-7">Build guidelines</h3>
      {/* a soft card with a faint AI tint, so the summary sits on the page rather than floating */}
      <div className="flex flex-col gap-4 rounded-3xl bg-[linear-gradient(135deg,#f8f8ff_0%,#f6f8fc_100%)] p-6 ring-1 ring-inset ring-[#e8e8f8] @min-[720px]:px-8 @min-[720px]:py-7">
        <span className="flex items-center gap-2 text-[15px] font-medium text-[#1b2a52]">
          <Sparkles className="size-[18px] text-[#8d8cf2]" strokeWidth={2} /> Summary
        </span>
        {/* the summary reads as prose, set off by a quiet rule on the left */}
        <div className="ml-2 flex flex-col gap-4 border-l-2 border-[#dcdaf8] pl-6 text-[15px] leading-7 text-[#5b5f6e]">
          <p>
            Your lot is zoned <span className={b}>RS-3</span>, San Carlos’s single-family, low-density district. A home here can reach <span className={b}>5,175 ft²</span> of floor area and{' '}
            <span className={b}>28 ft</span> in height, kept <span className={b}>20 ft</span> from the front, <span className={b}>10 ft</span> from the sides and <span className={b}>20 ft</span> from the rear.
          </p>
          <p>
            State law adds more. You can build a detached <span className={b}>ADU up to 1,200 ft²</span> and a junior ADU inside the home, and <Bill href={BILLS.sb9}>SB 9</Bill> lets you{' '}
            <span className={b}>split the lot in two</span>. <Bill href={BILLS.sb79}>SB 79</Bill> may allow more homes on lots near Caltrain.
          </p>
          <p>Worth checking: whether the Hillside Overlay or any HOA rules apply. The city confirms what applies at permitting.</p>
          <button
            onClick={open}
            className="group mt-2 flex h-10 items-center gap-1.5 self-start rounded-lg border border-[#d5dae3] bg-white px-4 text-[14px] font-medium text-[#1b2a52] transition-colors hover:bg-[#f3f5f9] max-[480px]:self-stretch max-[480px]:justify-center"
          >
            See full build guidelines <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
