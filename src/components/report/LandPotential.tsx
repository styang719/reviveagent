import { ArrowRight, Columns2, HousePlus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ScoreRing } from '@/components/report/ConditionAnalysis'
import { LandMap } from '@/components/report/LandMap'
import LAND from '@/data/landLot.json'
import { HOME_FACTS } from '@/data/reportHome'

// Land potential: how much of the lot is open, the home as it stands, and the floor area the lot allows.
// Sample figures from the lot size, zoning and the home's footprint.

const n = (s: string) => parseInt(s.replace(/,/g, ''), 10)
const LOT = n(HOME_FACTS.lot)
const FOOTPRINT = LAND.houseFt // ft² of the lot covered by the house (its building outline)
const OPEN = Math.round(((LOT - FOOTPRINT) / LOT) * 100)
const NOW = n(HOME_FACTS.sqft)
const ALLOWED = 5_175 // floor area the zoning allows on this lot
const fmt = (v: number) => v.toLocaleString('en-US')

// What the lot allows, from California's ADU and SB 9 rules applied to this lot. Sample estimates.
const OPTIONS = [
  {
    icon: HousePlus,
    title: 'ADU',
    status: 'Eligible',
    ok: true,
    lead: 'A detached backyard unit, separate from the main house.',
    facts: [
      ['Size', 'Up to 1,200 ft²'],
      ['Fits in', `The ${fmt(Math.round(LAND.openFt / 50) * 50)} ft² open area`],
      ['Setbacks', '4 ft from side and rear lot lines'],
      ['Typical cost', '$350K – $450K'],
    ],
  },
  {
    icon: Columns2,
    title: 'Lot split',
    status: 'Needs review',
    ok: false,
    lead: 'Divide the lot into two, each able to hold its own home.',
    facts: [
      ['New lots', `2 lots of about ${fmt(Math.round(LOT / 2 / 25) * 25)} ft²`],
      ['Rule', 'California SB 9 urban lot split'],
      ['Street access', 'The rear lot needs an access strip'],
      ['Typical cost', '$60K – $120K in fees and surveys'],
    ],
  },
] as const

/** One thing you could build: an icon, its name and eligibility, one line, then the key facts. */
function Option({ o }: { o: (typeof OPTIONS)[number] }) {
  const Icon = o.icon
  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-[#e3e7ef] p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#f3f5f9] text-[#1b2a52]">
            <Icon className="size-5" strokeWidth={1.75} />
          </span>
          <div className="flex flex-col">
            <span className="text-[17px] font-semibold">{o.title}</span>
            <span className="text-[13px] leading-5 text-[#5b5f6e]">{o.lead}</span>
          </div>
        </div>
        <span className={o.ok ? 'shrink-0 rounded-full bg-[#dff1ed] px-2.5 py-1 text-[12px] font-medium text-[#0b4f47]' : 'shrink-0 rounded-full bg-[#f3f5f9] px-2.5 py-1 text-[12px] font-medium text-[#5b5f6e]'}>
          {o.status}
        </span>
      </div>
      <dl className="flex flex-col">
        {o.facts.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-4 border-t border-[#eef0f4] py-3">
            <dt className="text-[14px] text-[#5b5f6e]">{k}</dt>
            <dd className="text-right text-[14px] font-medium">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** A floor area as a big light number with its unit, a bold title, one line under it and a link to comps. */
function Size({ value, title, text, to }: { value: number; title: string; text: string; to: string }) {
  return (
    <div className="flex flex-col">
      <span className="flex items-baseline gap-1">
        <span className="text-[40px] font-light leading-[44px] tracking-[-0.02em] tabular-nums">{fmt(value)}</span>
        <span className="text-[18px] font-normal">ft²</span>
      </span>
      <span className="mt-4 text-[15px] font-semibold leading-[22px]">{title}</span>
      <p className="mb-5 mt-1 text-[13px] leading-5 text-[#5b5f6e]">{text}</p>
      <Link to={to} className="group mt-auto flex items-center gap-1.5 self-start text-[14px] font-medium text-[var(--blue)]">
        See comps <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </div>
  )
}

export function LandPotential() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-[22px] font-medium leading-8">Land potential analysis</h2>
        <p className="text-[14px] leading-5 text-[#5b5f6e]">Based on the {fmt(LOT)} ft² lot, its zoning and larger homes that sold nearby.</p>
      </div>

      {/* same rhythm as the condition analysis above: ring, then two left-aligned columns */}
      <div className="grid grid-cols-1 gap-10 py-6 @min-[820px]:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] @min-[820px]:gap-x-14 @min-[1100px]:gap-x-20 @min-[1300px]:grid-cols-[auto_minmax(0,420px)_minmax(0,420px)] @min-[1300px]:justify-between">
        <div className="@min-[820px]:pl-4 @min-[820px]:pr-10 @min-[1100px]:pl-10 @min-[1100px]:pr-16 @min-[1300px]:pr-0">
          <ScoreRing
            value={OPEN}
            label={
              <>
                <span className="font-semibold">Undeveloped</span> land
              </>
            }
          />
        </div>
        <div className="flex">
          <Size
            value={NOW}
            title="Existing property"
            text={`${HOME_FACTS.beds} bed, ${HOME_FACTS.baths} bath · ${HOME_FACTS.lot} ft² lot`}
            to="/report/comps?size=current"
          />
        </div>
        <div className="flex">
          <Size
            value={ALLOWED}
            title="Addition, remodel or teardown"
            text={`${fmt(ALLOWED - NOW)} ft² of additional floor area tied to the existing home.`}
            to="/report/comps?size=expanded"
          />
        </div>
      </div>

      <LandMap />

      <div className="flex flex-col gap-4 pt-6">
        <div className="flex flex-col gap-1">
          <h3 className="text-[18px] font-medium leading-7">What can you build on this land</h3>
          <p className="text-[14px] leading-5 text-[#5b5f6e]">Based on state rules for this lot. Local review confirms the final details.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 @min-[760px]:grid-cols-2">
          {OPTIONS.map((o) => (
            <Option key={o.title} o={o} />
          ))}
        </div>
      </div>
    </div>
  )
}
