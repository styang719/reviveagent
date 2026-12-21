import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CompsMap, type MapComp } from '@/components/property/MapPhotos'
import { ConditionBadge } from '@/components/report/ConditionAnalysis'
import { LotPreview } from '@/components/report/LandMap'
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
const SETS: { k: CompSet; label: string; list: MapComp[]; to: string; dot: string; sample?: boolean }[] = [
  { k: 'asis', label: 'As-is comps', list: COMPS.filter((c) => c.kind !== 'arv'), to: '/report/comps?tab=asis', dot: 'bg-[#8f94a1]' },
  { k: 'arv', label: 'ARV comps', list: COMPS.filter((c) => c.kind === 'arv'), to: '/report/comps?tab=arv', dot: 'bg-[var(--green)]' },
  { k: 'expand', label: 'With an expansion', list: BIG_COMPS, to: '/report/comps?size=expanded', dot: 'bg-[var(--green)]' },
  { k: 'adu', label: 'With an ADU', list: ADU_COMPS, to: '/report/comps', dot: 'bg-[#1b2a52]', sample: true },
  { k: 'split', label: 'With a lot split', list: SPLIT_COMPS, to: '/report/comps', dot: 'bg-[#1b2a52]', sample: true },
]

function CompsOverview() {
  const [set, setSet] = useState<CompSet>('asis')
  const navigate = useNavigate()
  const s = SETS.find((x) => x.k === set)!
  return (
    <div className="flex flex-col gap-3">
      <CompsMap
        key={set}
        home={HOME}
        comps={s.list}
        onOpen={() => navigate(s.to)}
        legend={
          <>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-[var(--blue)]" /> This home
            </span>
            <span className="flex items-center gap-1.5">
              <span className={cn('size-2.5 rounded-full', s.dot)} /> {s.label} ({s.list.length}){s.sample && ' · illustrative'}
            </span>
          </>
        }
        className="h-[360px]"
      />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div role="radiogroup" aria-label="Which sales to show" className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-[#f3f5f9] p-1 [scrollbar-width:none]">
          {SETS.map((x) => {
            const on = x.k === set
            return (
              <button
                key={x.k}
                role="radio"
                aria-checked={on}
                onClick={() => setSet(x.k)}
                className={cn('shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[14px] font-medium leading-5 transition-colors', on ? 'bg-white text-[#1b2a52] shadow-[0_1px_3px_rgba(16,24,40,0.12)]' : 'text-[#5b5f6e] hover:text-[#1b2a52]')}
              >
                {x.label}
              </button>
            )
          })}
        </div>
        <p className="text-[12px] leading-[18px] text-[#8f94a1]">{s.sample ? 'Illustrative sales until local records are added.' : 'Sample sales from the last 6 months.'} Nearby sales don’t confirm what your lot allows.</p>
      </div>
    </div>
  )
}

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
  return (
    <div className="@container flex flex-col gap-10 pb-24">
      <div className="flex flex-col gap-5">
        <h2 className="text-[26px] font-medium leading-9 text-[#1b2a52]">Property overview</h2>
        <CompsOverview />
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
    </div>
  )
}
