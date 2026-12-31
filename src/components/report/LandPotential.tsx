import { ArrowRight, ArrowUpRight, CalendarClock, Columns2, FileCheck2, HousePlus, PencilRuler, Sparkles } from 'lucide-react'
import { useContext } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { type RingDetails, ScoreRing } from '@/components/report/ConditionAnalysis'
import { LandMap, LotPreview } from '@/components/report/LandMap'
import { HelpPanel, type HelpItem } from '@/components/report/ValueBreakdown'
import { AduPlanner } from '@/components/report/AduPlanner'
import { ExpansionPlanner } from '@/components/report/ExpansionPlanner'
import LAND from '@/data/landLot.json'
import { ALLOWED, OPEN } from '@/data/scores'
import { HOME_FACTS } from '@/data/reportHome'
import { ADU_SIZES } from '@/data/lotPlan'
import { cn } from '@/lib/utils'
import { PlanMark } from '@/components/report/RecommendedPlan'
import { PlanMarks } from '@/data/recommendedPlan'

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

// share of the allowed floor area not yet built: the room left to add
const ROOM = Math.round(((ALLOWED - NOW) / ALLOWED) * 100)
const ROOM_DETAILS: RingDetails = {
  title: `Potential added space · ${ROOM}% remaining`,
  text: 'How much of the floor area your lot allows is not built yet. This is the room left for an addition or a larger rebuild.',
  rows: [
    ['Est. maximum floor area', ft(ALLOWED)],
    ['Your home today', ft(NOW)],
    ['Room to add', <span key="v" className="text-[var(--green)]">{ft(ALLOWED - NOW)}</span>],
  ],
  note: 'Estimated from the lot size and zoning. The city confirms final limits at permitting.',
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
  const marks = useContext(PlanMarks)
  const inPlan = !!marks && (o.kind === 'adu' ? !!marks.adu : !!marks.split)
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
      <div className="relative">
        <LotPreview kind={o.kind} />
        {inPlan && <PlanMark className="absolute left-3 top-3" />}
      </div>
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
        className="group mt-auto flex h-10 items-center justify-center gap-1.5 self-start rounded-[12px] border border-[#d5dae3] bg-white px-4 text-[14px] font-medium text-[#1b2a52] transition-colors hover:bg-[#f3f5f9] max-[480px]:self-stretch"
      >
        {o.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </button>
    </div>
  )
}

/** A floor area as a big light number with its unit, a bold title, one line under it and a link to comps. */
// a figure is a size in ft² unless it says otherwise; its link opens a page, or scrolls to a section further down
function Size({ value, figure, unit = 'ft²', title, text, to, scrollTo, link }: { value?: number; figure?: string; unit?: string; title: string; text: string; to?: string; scrollTo?: string; link: string }) {
  const linkClass = 'group flex items-center gap-1.5 self-start pt-6 text-[15px] font-medium text-[var(--blue)]'
  const label = (
    <>
      {link} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
    </>
  )
  // centred against the divider beside the ring
  return (
    <div className="flex min-w-0 flex-col @min-[820px]:self-center">
      <span className="flex items-baseline gap-1">
        <span className="text-[32px] font-light leading-9 tracking-[-0.01em] tabular-nums">{figure ?? fmt(value ?? 0)}</span>
        <span className="text-[16px]">{unit}</span>
      </span>
      <span className="mt-4 text-[17px] font-semibold leading-6">{title}</span>
      <p className="mt-1 text-[14px] leading-[22px] text-[#5b5f6e]">{text}</p>
      {to ? (
        <Link to={to} className={linkClass}>
          {label}
        </Link>
      ) : (
        <button type="button" onClick={() => scrollTo && document.getElementById(scrollTo)?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className={linkClass}>
          {label}
        </button>
      )}
    </div>
  )
}

// version C opens the land analysis from its ADU or lot split card, so only that option is offered to customize
// the largest ADU the backyard and the city allow
const BIGGEST_ADU = ADU_SIZES[ADU_SIZES.length - 1]

export function LandPotential({ map = true, focus, head }: { map?: boolean; focus?: 'adu' | 'split'; head?: { head: string; sub: string } }) {
  const [, setParams] = useSearchParams()
  const guidelines = (
    <Guidelines
      focus={focus}
      open={() =>
        setParams((p) => {
          p.set('lot', 'rules')
          return p
        })
      }
    />
  )
  const build = (
    <div id="build" className="flex scroll-mt-6 flex-col gap-4 pt-6">
      <h3 className="text-[20px] font-medium leading-7">{focus === 'adu' ? 'Customize your ADU' : focus === 'split' ? 'Customize your lot split' : 'Explore expansion potential'}</h3>
      {/* the expand page plans its additions here; the ADU and lot split pages keep their one option */}
      {focus === 'adu' ? (
        // the ADU page: pick a type, place it on the lot, add more if they like, and see it add up
        <AduPlanner />
      ) : focus ? (
        <div className={cn('grid grid-cols-1 gap-4 @min-[640px]:grid-cols-2', !focus && '@min-[880px]:grid-cols-3')}>
          {OPTIONS.filter((o) => !focus || o.kind === focus).map((o) => (
            <Option key={o.title} o={o} />
          ))}
          <div className={cn(!focus && '@min-[640px]:col-span-2 @min-[880px]:col-span-1')}>
            <HelpPanel title="One team brings your vision to life" items={LAND_HELP} />
          </div>
        </div>
      ) : (
        <ExpansionPlanner />
      )}
    </div>
  )
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className={head ? 'text-[26px] font-medium leading-9 text-[#1b2a52]' : 'text-[22px] font-medium leading-8'}>{head ? head.head : focus ? 'Land potential analysis' : 'Home expansion potential'}</h2>
        <p className={head ? 'text-[15px] leading-6 text-[#5b5f6e]' : 'text-[14px] leading-5 text-[#5b5f6e]'}>{head ? head.sub : focus ? <>Based on the {fmt(LOT)} ft² lot, its zoning and larger homes that sold nearby.</> : 'Based on your lot size, existing home size, and zoning requirements.'}</p>
      </div>

      {/* same layout as the condition score row above: ring, a divider, then two equal columns, all evenly spaced */}
      <div className="grid grid-cols-1 gap-10 pb-10 pt-6 @min-[480px]:grid-cols-2 @min-[480px]:gap-x-10 @min-[820px]:grid-cols-[auto_1px_minmax(0,1fr)_minmax(0,1fr)] @min-[820px]:gap-x-8 @min-[820px]:px-10 @min-[1200px]:grid-cols-[auto_1px_minmax(0,340px)_minmax(0,1fr)] @min-[1200px]:gap-x-16">
        <div className="flex justify-center @min-[480px]:col-span-2 @min-[820px]:col-span-1">
          {/* the expand page shows how much of the allowed floor area is still unbuilt, in the green of the renovation ring */}
          <ScoreRing
            ai={!!focus}
            value={focus ? OPEN : ROOM}
            shown={focus ? undefined : [`+${fmt(ALLOWED - NOW)}`, 'ft²']}
            size={176}
            details={focus ? OPEN_DETAILS : ROOM_DETAILS}
            label={
              <>
                {focus ? (
                  <>
                    <span className="font-semibold">Usable</span> land
                  </>
                ) : (
                  <>
                    <span className="font-semibold">Potential added</span> space
                  </>
                )}
              </>
            }
          />
        </div>
        <span aria-hidden className="hidden w-px self-stretch bg-[#e3e7ef] @min-[820px]:block" />
        {focus === 'adu' ? (
          // the ADU page: the largest backyard home the city allows, and what it could rent for nearby
          <>
            <Size
              value={BIGGEST_ADU.ft}
              title="Largest ADU allowed"
              link="See ADU guidelines"
              text={`Detached, up to ${BIGGEST_ADU.beds} bedrooms and ${BIGGEST_ADU.baths} baths.`}
              scrollTo="guidelines"
            />
            <Size
              figure={`$${fmt(BIGGEST_ADU.rent)}`}
              unit="/mo"
              title="Est. monthly rent"
              link="See rental comps"
              text={`For a ${BIGGEST_ADU.beds}-bedroom ADU, based on rentals nearby.`}
              scrollTo="overview"
            />
          </>
        ) : (
          <>
            <Size
              value={NOW}
              title="Your home today"
              link="See similar-size homes"
              text={`${HOME_FACTS.beds} bed, ${HOME_FACTS.baths} bath · ${HOME_FACTS.lot} ft² lot`}
              to="/report/comps?size=current"
            />
            <Size
              value={ALLOWED}
              title="Est. maximum floor area"
              link="See larger homes"
              text={`Up to ${Math.round(((ALLOWED - NOW) / NOW) * 100)}% more space than your home today.`}
              to="/report/comps?size=expanded"
            />
          </>
        )}
      </div>

      {map && <LandMap />}

      {guidelines}
      {build}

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
function Guidelines({ open, focus }: { open: () => void; focus?: 'adu' | 'split' }) {
  const b = 'font-semibold text-[var(--ink)]'
  return (
    <div id="guidelines" className="flex scroll-mt-6 flex-col gap-4 pt-6">
      <h3 className="text-[20px] font-medium leading-7">{focus === 'adu' ? 'ADU guidelines' : focus ? 'Build guidelines' : 'Expansion guidelines'}</h3>
      {/* a light grey card, so the summary sits on the page rather than floating */}
      <div className="flex flex-col gap-4 rounded-[20px] bg-[#f3f5f9] p-6 @min-[720px]:px-8 @min-[720px]:py-7">
        <span className="flex items-center gap-2 text-[15px] font-medium text-[#1b2a52]">
          <Sparkles className="size-[18px] text-[#8d8cf2]" strokeWidth={2} /> Summary
        </span>
        {/* the summary reads as prose, set off by a quiet rule on the left */}
        <div className="ml-2 flex flex-col gap-4 border-l-2 border-[#d9deea] pl-6 text-[15px] leading-7 text-[#5b5f6e]">
          {/* the expand page keeps to what limits an addition: size, height, where it can go and what review it needs */}
          {focus === 'adu' ? (
            // the ADU page keeps to the rules for a backyard home: its size, height, where it can sit, and what the state guarantees
            <>
              <p>
                Your backyard can take a detached <span className={b}>ADU up to 1,200 ft²</span>, up to <span className={b}>16 ft</span> tall and kept <span className={b}>4 ft</span> from the side and rear lot lines.
              </p>
              <p>
                State law guarantees an ADU of at least <span className={b}>800 ft²</span>, and you can add a <span className={b}>junior ADU up to 500 ft²</span> inside your home. No extra parking is needed this close to transit.
              </p>
              <p>Worth checking: whether the Hillside Overlay or any HOA rules apply. The city confirms what applies at permitting.</p>
            </>
          ) : focus ? (
            <>
            <p>
              Your lot is zoned <span className={b}>RS-3</span>, San Carlos’s single-family, low-density district. A home here can reach <span className={b}>5,175 ft²</span> of floor area and{' '}
              <span className={b}>28 ft</span> in height, kept <span className={b}>20 ft</span> from the front, <span className={b}>10 ft</span> from the sides and <span className={b}>20 ft</span> from the rear.
            </p>
            <p>
              State law adds more. You can build a detached <span className={b}>ADU up to 1,200 ft²</span> and a junior ADU inside the home, and <Bill href={BILLS.sb9}>SB 9</Bill> lets you{' '}
              <span className={b}>split the lot in two</span>. <Bill href={BILLS.sb79}>SB 79</Bill> may allow more homes on lots near Caltrain.
            </p>
            <p>Worth checking: whether the Hillside Overlay or any HOA rules apply. The city confirms what applies at permitting.</p>
            </>
          ) : (
            <>
              <p>
                Your lot is zoned <span className={b}>RS-3</span>, San Carlos’s single-family, low-density district. Your home can grow to <span className={b}>5,175 ft²</span> of floor area,{' '}
                <span className={b}>{fmt(ALLOWED - NOW)} ft²</span> more than today.
              </p>
              <p>
                An addition can go up as well as out: the limit is <span className={b}>28 ft</span> in height, about two stories. It must stay <span className={b}>20 ft</span> from the front,{' '}
                <span className={b}>10 ft</span> from the sides and <span className={b}>20 ft</span> from the rear.
              </p>
              <p>Worth checking: a large addition or second story may need design review, and the Hillside Overlay or HOA rules may apply. The city confirms what applies at permitting.</p>
            </>
          )}
          <button
            onClick={open}
            className="group mt-2 flex h-10 items-center gap-1.5 self-start rounded-[12px] border border-[#d5dae3] bg-white px-4 text-[14px] font-medium text-[#1b2a52] transition-colors hover:bg-[#f3f5f9] max-[480px]:self-stretch max-[480px]:justify-center"
          >
            See full build guidelines <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
