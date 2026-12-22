import { ArrowRight, Check } from 'lucide-react'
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

/** One fact on the right of the value card: a plain label/value row on a hairline. The source sits behind a dotted underline. */
function Fact({ label, source, children }: { label: string; source: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-[#eef0f4] py-3.5 first:border-t-0 first:pt-0 last:pb-0">
      <dt className="text-[14px] leading-5 text-[#5b5f6e]">
        <span title={source} className="cursor-help underline decoration-[#c9cfdb] decoration-dotted underline-offset-4">
          {label}
        </span>
      </dt>
      <dd className="text-right text-[17px] font-medium leading-6 tabular-nums text-[#1b2a52]">{children}</dd>
    </div>
  )
}

function Glance() {
  const today = (AS_IS / ARV) * 100
  return (
    // one hero number, the Revive value, with today's value as the grey part of the same bar; the home's facts sit quietly beside it
    <div className="grid grid-cols-1 gap-8 rounded-[20px] border border-[#e3e7ef] bg-white p-6 @min-[700px]:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] @min-[700px]:gap-0 @min-[700px]:p-7">
      <div className="flex flex-col @min-[700px]:pr-8">
        <span className="text-[14px] leading-5 text-[#5b5f6e]">
          <span title="Revive estimate of the home’s value after targeted improvements, based on higher-value sales nearby" className="cursor-help underline decoration-[#c9cfdb] decoration-dotted underline-offset-4">
            Revive value
          </span>
        </span>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-[40px] font-medium leading-[48px] tracking-[-0.02em] tabular-nums text-[#1b2a52]">{usd(ARV)}</span>
          <span className="rounded-full bg-[#e6f4f1] px-2.5 py-1 text-[13px] font-medium leading-4 tabular-nums text-[var(--green)]">+{usd(ADDED)} from improvements</span>
        </div>
        <div className="mt-6 flex h-2 overflow-hidden rounded-full bg-[#eef0f4]" aria-hidden>
          <span className="h-full bg-[#b6bcc8]" style={{ width: `${today}%` }} />
          <span className="ml-0.5 h-full flex-1 bg-[var(--green)]" />
        </div>
        <div className="mt-3 flex justify-between gap-4 text-[13px] leading-5">
          <span className="flex flex-col">
            <span className="text-[#5b5f6e]">As-is value today</span>
            <span className="text-[15px] font-medium tabular-nums text-[#1b2a52]">{usd(AS_IS)}</span>
          </span>
        </div>
      </div>
      <dl className="flex flex-col justify-center @min-[700px]:border-l @min-[700px]:border-[#eef0f4] @min-[700px]:pl-8">
        <Fact label="Home condition" source="Rated from photos and nearby sales">
          <ConditionBadge level={2} tone="navy" who="Your home" bare />
        </Fact>
        <Fact label="Lot size" source="County record">{HOME_FACTS.lot} ft²</Fact>
        <Fact label="Est. maximum floor area" source="Zoning estimate, not confirmed">{fmt(ALLOWED)} ft²</Fact>
      </dl>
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
        <div className="grid grid-cols-1 gap-4 @min-[560px]:grid-cols-2 @min-[960px]:grid-cols-4">
          {OPP_NAV.map((o) => (
            <OppCard key={o.k} k={o.k} open={() => open(o.k)} />
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[22px] font-medium leading-8 text-[#1b2a52]">Nearby sales</h2>
          <p className="text-[15px] leading-6 text-[#5b5f6e]">The neighborhood evidence behind each opportunity. Choose which sales to show.</p>
        </div>
        <CompsOverview />
      </section>
    </div>
  )
}
