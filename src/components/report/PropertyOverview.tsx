import { ArrowRight, Columns2, HousePlus, Maximize2, PaintRoller, Scaling, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CompsMap, type MapComp } from '@/components/property/MapPhotos'
import { ConditionBadge, Dots } from '@/components/report/ConditionAnalysis'
import { ADU_MAX, ADUS, EXPANSIONS, EXTRA, LIVING, OPP_NAV, PER_LOT, SPLITS, type OppKey } from '@/data/overview'
import { ADDED, ARV, AS_IS, COST } from '@/data/renovation'
import { COMPS, HOME, HOME_FACTS } from '@/data/reportHome'
import { ALLOWED } from '@/data/scores'
import { cn } from '@/lib/utils'

// Page 0 of the report: what the property is today, the four things it could become, each given the same weight,
// and the neighbourhood evidence beside them. Nothing here is added up or recommended; the plan lives on its own page.

const fmt = (n: number) => n.toLocaleString('en-US')
const usd = (n: number) => `$${fmt(n)}`

/* ---------- the property at a glance ---------- */

function Stat({ label, value, note, est }: { label: string; value: React.ReactNode; note: string; est?: boolean }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-0.5 px-5 py-3.5', est && 'bg-[#f8f9fc]')}>
      <span className="text-[13px] leading-5 text-[#5b5f6e]">{label}</span>
      <span className="flex min-h-8 items-center text-[22px] font-medium leading-8 tracking-[-0.01em] tabular-nums text-[#1b2a52]">{value}</span>
      <span className="text-[12px] leading-4 text-[#8f94a1]">{note}</span>
    </div>
  )
}

function Glance() {
  return (
    // the first three are the home as it stands; the last, shaded, is what the zoning could allow
    <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-[#e3e7ef] @min-[860px]:grid-cols-4 [&>*]:border-[#e3e7ef] [&>*:nth-child(n+3)]:border-t @min-[860px]:[&>*:nth-child(n+3)]:border-t-0 [&>*:nth-child(even)]:border-l @min-[860px]:[&>*:not(:first-child)]:border-l">
      <Stat label="Estimated as-is value" value={usd(AS_IS)} note="Revive estimate from recent sales" />
      <Stat label="Current home condition" value={<ConditionBadge level={2} tone="navy" who="Your home" bare />} note="Rated from photos and nearby sales" />
      <Stat label="Lot size" value={`${HOME_FACTS.lot} ft²`} note="County record" />
      <Stat label="Est. maximum floor area" value={`${fmt(ALLOWED)} ft²`} note="Zoning estimate, not confirmed" est />
    </div>
  )
}

/* ---------- the four opportunities ---------- */

const ICONS: Record<OppKey, typeof PaintRoller> = { improve: PaintRoller, expand: Scaling, adu: HousePlus, split: Columns2 }

function Row({ k, v, sample }: { k: string; v: React.ReactNode; sample?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 py-[3px] text-[14px] leading-5">
      <dt className="min-w-0 truncate text-[#5b5f6e]">
        {k}
        {sample && <sup className="ml-0.5 text-[#8f94a1]">*</sup>}
      </dt>
      <dd className="flex shrink-0 items-center gap-2 font-medium tabular-nums text-[var(--ink)]">{v}</dd>
    </div>
  )
}

const CARDS: Record<OppKey, { rows: React.ReactNode; metric: string; label: string; note: string; sample?: boolean }> = {
  improve: {
    rows: (
      <>
        <Row k="Your home" v={<>Fair <Dots level={2} tone="navy" size={7} /></>} />
        <Row k="Higher-value sales" v={<>Great <Dots level={4} tone="navy" size={7} /></>} />
      </>
    ),
    metric: `+${usd(ADDED)}`,
    label: 'potential added value',
    note: `Value after ${usd(ARV)} · est. cost ${usd(COST)}`,
  },
  expand: {
    sample: true,
    rows: (
      <>
        <Row k="Your living area" v={`${fmt(LIVING)} ft²`} />
        <Row k="Similar homes nearby" v="4,800–5,200 ft²" sample />
      </>
    ),
    metric: `${fmt(EXTRA)} ft²`,
    label: 'est. additional floor area',
    note: 'Subject to zoning review and design',
  },
  adu: {
    sample: true,
    rows: (
      <>
        <Row k="Permitted ADUs nearby" v="6 within ½ mile" sample />
        <Row k="Your lot" v={`${HOME_FACTS.lot} ft²`} />
      </>
    ),
    metric: `Up to ${fmt(ADU_MAX)} ft²`,
    label: 'potential ADU size',
    note: 'Extra living space for family, or a rental',
  },
  split: {
    sample: true,
    rows: (
      <>
        <Row k="SB 9 lot splits nearby" v="3 within 1 mile" sample />
        <Row k="Your lot" v={`${HOME_FACTS.lot} ft²`} />
      </>
    ),
    metric: '2 lots',
    label: 'potential configuration',
    note: `About ${fmt(PER_LOT)} ft² per lot, subject to feasibility`,
  },
}

function OppCard({ k, open }: { k: OppKey; open: () => void }) {
  const n = OPP_NAV.find((o) => o.k === k)!
  const c = CARDS[k]
  const Icon = ICONS[k]
  return (
    <button onClick={open} className="group flex min-w-0 flex-col rounded-2xl border border-[#e3e7ef] bg-white px-5 pb-4 pt-4 text-left transition-[border-color,box-shadow] duration-200 hover:border-[#c9d0dc] hover:shadow-[0_8px_24px_rgba(27,42,82,0.07)]">
      <span className="flex items-center gap-2">
        <Icon className="size-[18px] shrink-0 text-[#5b5f6e]" strokeWidth={1.75} />
        <span className="text-[16px] font-medium leading-6 text-[#1b2a52]">{n.title}</span>
      </span>
      <dl className="mt-2.5 flex flex-col border-y border-[#eef0f4] py-1.5">{c.rows}</dl>
      <span className="mt-3 flex flex-wrap items-baseline gap-x-2">
        <span className="text-[22px] font-medium leading-7 tracking-[-0.01em] tabular-nums text-[#1b2a52]">{c.metric}</span>
        <span className="text-[14px] leading-5 text-[#5b5f6e]">{c.label}</span>
      </span>
      <span className="mt-0.5 text-[13px] leading-5 text-[#8f94a1]">{c.note}</span>
      <span className="mt-auto flex items-center gap-1.5 pt-3 text-[15px] font-medium text-[var(--blue)]">
        {n.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </button>
  )
}

/* ---------- the neighbourhood map ---------- */

type Layer = 'sales' | 'expansions' | 'adus' | 'splits'
const LAYERS: { k: Layer; label: string; list: MapComp[]; sample: boolean }[] = [
  { k: 'sales', label: 'Comparable sales', list: COMPS, sample: false },
  { k: 'expansions', label: 'Home expansions', list: EXPANSIONS, sample: true },
  { k: 'adus', label: 'ADUs', list: ADUS, sample: true },
  { k: 'splits', label: 'Lot splits', list: SPLITS, sample: true },
]

function Layers({ layer, setLayer }: { layer: Layer; setLayer: (l: Layer) => void }) {
  return (
    <div role="radiogroup" aria-label="Map layer" className="flex flex-wrap gap-1.5">
      {LAYERS.map((l) => {
        const on = l.k === layer
        return (
          <button
            key={l.k}
            role="radio"
            aria-checked={on}
            onClick={() => setLayer(l.k)}
            className={cn('rounded-full px-3 py-1 text-[13px] font-medium leading-5 transition-colors', on ? 'bg-[#1b2a52] text-white' : 'bg-[#f0f2f7] text-[#1b2a52] hover:bg-[#e3e7ef]')}
          >
            {l.label}
          </button>
        )
      })}
    </div>
  )
}

function Legend({ l }: { l: (typeof LAYERS)[number] }) {
  return (
    <>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-full bg-[var(--blue)]" /> This home
      </span>
      {l.k === 'sales' ? (
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-[var(--green)]" /> Sold nearby ({l.list.length})
        </span>
      ) : (
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-[#1b2a52]" /> {l.label} ({l.list.length}) · illustrative
        </span>
      )}
    </>
  )
}

function NeighborhoodMap({ layer, setLayer, onExpand }: { layer: Layer; setLayer: (l: Layer) => void; onExpand: () => void }) {
  const l = LAYERS.find((x) => x.k === layer)!
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[#e3e7ef] p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[17px] font-medium leading-6 text-[#1b2a52]">Neighborhood insights</h3>
        <button onClick={onExpand} aria-label="Expand the map" className="grid size-8 place-items-center rounded-full text-[#1b2a52] transition-colors hover:bg-[#f0f2f7]">
          <Maximize2 className="size-4" />
        </button>
      </div>
      <Layers layer={layer} setLayer={setLayer} />
      <CompsMap key={layer} home={HOME} comps={l.list} cards={!l.sample} legend={<Legend l={l} />} className="h-auto min-h-[300px] flex-1 rounded-xl" />
      <p className="text-[12px] leading-[18px] text-[#8f94a1]">Nearby projects show what neighbors have done. They don’t confirm what your lot allows.</p>
    </div>
  )
}

function MapDialog({ layer, setLayer, onClose }: { layer: Layer; setLayer: (l: Layer) => void; onClose: () => void }) {
  const l = LAYERS.find((x) => x.k === layer)!
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[1600] flex items-center justify-center bg-[#0f172a]/40 p-4 sm:p-8" onClick={onClose}>
      <div role="dialog" aria-modal aria-label="Neighborhood insights" className="flex h-full w-full max-w-[1280px] flex-col gap-4 rounded-3xl bg-white p-5 sm:p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <h2 className="text-[20px] font-medium leading-7 text-[#1b2a52]">Neighborhood insights</h2>
            <Layers layer={layer} setLayer={setLayer} />
          </div>
          <button onClick={onClose} aria-label="Close" className="grid size-10 place-items-center rounded-full bg-[#f0f2f7] text-[#1b2a52] hover:bg-[#e3e7ef]">
            <X className="size-5" />
          </button>
        </div>
        <CompsMap key={layer} home={HOME} comps={l.list} cards={!l.sample} legend={<Legend l={l} />} className="h-auto min-h-0 flex-1" />
        <p className="text-[13px] leading-5 text-[#8f94a1]">
          {l.sample ? 'Illustrative points until permit records for this area are added. ' : 'Sample sales from the last 6 months. '}
          Nearby projects are supporting evidence, not a sign that your lot qualifies for the same.
        </p>
      </div>
    </div>
  )
}

/* ---------- the page ---------- */

export function PropertyOverview({ open }: { open: (k: OppKey) => void }) {
  const [layer, setLayer] = useState<Layer>('sales')
  const [big, setBig] = useState(false)
  return (
    <div className="@container flex flex-col gap-9 pb-24">
      <div className="flex flex-col gap-4">
        <h2 className="text-[26px] font-medium leading-9 text-[#1b2a52]">Property overview</h2>
        <Glance />
      </div>

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[22px] font-medium leading-8 text-[#1b2a52]">Explore property opportunities</h2>
          <p className="text-[15px] leading-6 text-[#5b5f6e]">Discover what’s possible based on your property and neighborhood.</p>
        </div>
        {/* cards about two thirds, the map a third beside them, tops aligned; on narrower screens the map drops below */}
        <div className="grid grid-cols-1 gap-4 @min-[1000px]:grid-cols-[minmax(0,65fr)_minmax(0,35fr)] @min-[1000px]:gap-5">
          <div className="flex min-w-0 flex-col gap-2">
            <div className="grid grid-cols-1 gap-4 @min-[640px]:grid-cols-2">
              {OPP_NAV.map((o) => (
                <OppCard key={o.k} k={o.k} open={() => open(o.k)} />
              ))}
            </div>
            <p className="text-[12px] leading-[18px] text-[#8f94a1]">* Illustrative neighborhood figures until local permit records are added. Estimates are not confirmed eligibility.</p>
          </div>
          <NeighborhoodMap layer={layer} setLayer={setLayer} onExpand={() => setBig(true)} />
        </div>
      </section>
      {big && <MapDialog layer={layer} setLayer={setLayer} onClose={() => setBig(false)} />}
    </div>
  )
}
