import { ArrowRight } from 'lucide-react'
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
      <div className="grid grid-cols-1 gap-10 py-6 @min-[820px]:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] @min-[820px]:gap-x-14 @min-[1100px]:gap-x-20">
        <div className="@min-[820px]:pl-4 @min-[820px]:pr-10 @min-[1100px]:pl-10 @min-[1100px]:pr-16">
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

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h3 className="text-[18px] font-medium leading-7">What’s available on your lot</h3>
          <p className="text-[14px] leading-5 text-[#5b5f6e]">Hover the map to see each part. Drag and zoom to look at the homes around you.</p>
        </div>
        <LandMap />
      </div>
    </div>
  )
}
