import { ArrowLeft, ArrowLeftRight, ChevronDown, LayoutGrid, List, MapPin, Plus, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CompsMap, type MapComp } from '@/components/property/MapPhotos'
import { CompareDialog } from '@/components/report/CompareDialog'
import { DetailsButton, FactsLine } from '@/components/report/PropertyFacts'
import { ReportHeader } from '@/components/report/ReportHeader'
import { BIG_COMPS, COMPS, HOME, HOME_FACTS } from '@/data/reportHome'
import { cn } from '@/lib/utils'

// Every comp behind the report's values: the list on the left, the map on the right.
// Each comp can be added to or removed from the estimate, and the two values at the top follow.

type Tab = 'all' | 'asis' | 'arv' | 'off'
type Sort = 'near' | 'recent' | 'high' | 'low'
type View = 'grid' | 'list'
type Kind = 'asis' | 'arv'

const YEAR = 2026
const num = (price: string) => parseFloat(price.replace(/[$M,]/g, '')) * 1_000_000
const area = (c: MapComp) => parseInt(c.sqft.replace(/,/g, ''), 10)
const soldAt = (c: MapComp) => new Date(`${c.sold}, ${YEAR}`).getTime()
const money = (n: number) => `$${(n / 1_000_000).toFixed(2)}M`
const kindOf = (c: MapComp): Kind => (c.kind === 'arv' ? 'arv' : 'asis')
const perFt = (c: MapComp) => `$${Math.round(num(c.price) / area(c)).toLocaleString()}/ft²`

// out of the box, the three closest-matching comps of each kind are in the estimate
const START = ['902 Elm St', '310 Oakview Way', '41 Alameda Ter', '23 Emerald Glen', '775 Ridgecrest Rd', '1290 Summit Pl']

const KIND = {
  asis: { label: 'As-is', dot: 'bg-[#8f94a1]', badge: 'bg-white text-[#5b5f6e]', strip: 'bg-[#1b2a52]/90', strap: 'In your as-is value' },
  arv: { label: 'ARV', dot: 'bg-[var(--green)]', badge: 'bg-[var(--green)] text-white', strip: 'bg-[var(--green)]/95', strap: 'In your ARV estimate' },
} as const

// "See comps" from the land potential section narrows the list to homes of about the same floor area
const HOME_SQFT = parseInt(HOME_FACTS.sqft.replace(/,/g, ''), 10)
const SIZES = {
  current: { label: `Similar size to your home · about ${HOME_FACTS.sqft} ft²`, list: COMPS.filter((c) => Math.abs(area(c) - HOME_SQFT) / HOME_SQFT <= 0.15) },
  expanded: { label: 'Similar size after adding floor area · about 5,175 ft²', list: BIG_COMPS },
} as const
const ALL = [...COMPS, ...BIG_COMPS]

const TABS: [Tab, string][] = [
  ['all', 'All comps'],
  ['asis', 'As-is comps'],
  ['arv', 'ARV comps'],
  ['off', 'Not selected'],
]

export default function ReportComps() {
  const [picked, setPicked] = useState<Set<string>>(() => new Set(START))
  const [params] = useSearchParams()
  const size = SIZES[params.get('size') as keyof typeof SIZES] as (typeof SIZES)[keyof typeof SIZES] | undefined
  const LIST = size ? size.list : COMPS
  const [tab, setTab] = useState<Tab>(() => (TABS.some(([t]) => t === params.get('tab')) ? (params.get('tab') as Tab) : 'all'))
  const [sort, setSort] = useState<Sort>('near')
  const [beds, setBeds] = useState(0)
  const [view, setView] = useState<View>('grid')
  const [hl, setHl] = useState<number | null>(null)
  const [focus, setFocus] = useState<{ i: number; n: number } | null>(null)
  const [comparing, setComparing] = useState<MapComp | null>(null)

  const toggle = (c: MapComp) =>
    setPicked((s) => {
      const n = new Set(s)
      if (n.has(c.address)) n.delete(c.address)
      else n.add(c.address)
      return n
    })

  const inTab = (c: MapComp, t: Tab) => (t === 'all' ? true : t === 'off' ? !picked.has(c.address) : picked.has(c.address) && kindOf(c) === t)
  const counts = Object.fromEntries(TABS.map(([t]) => [t, LIST.filter((c) => inTab(c, t)).length])) as Record<Tab, number>

  const by: Record<Sort, (a: MapComp, b: MapComp) => number> = {
    near: (a, b) => a.distMi - b.distMi,
    recent: (a, b) => soldAt(b) - soldAt(a),
    high: (a, b) => num(b.price) - num(a.price),
    low: (a, b) => num(a.price) - num(b.price),
  }
  const rows = LIST.map((c, i) => ({ c, i }))
    .filter(({ c }) => c.beds >= beds && inTab(c, tab))
    .sort((a, b) => by[sort](a.c, b.c))

  const muted = useMemo(() => LIST.map((c) => !picked.has(c.address)), [picked, LIST])

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-white font-sans text-[var(--ink)] print:block print:h-auto print:overflow-visible">
      <ReportHeader />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-4 sm:px-10 lg:overflow-hidden lg:pb-8 lg:pt-6">
        <div className="mx-auto flex max-w-[1980px] flex-col gap-6 lg:h-full lg:flex-row lg:gap-8">
          {/* left: the comps */}
          <div className="contents min-w-0 flex-col lg:flex lg:w-[min(760px,52%)] lg:shrink-0 lg:overflow-y-auto lg:pr-3 lg:[scrollbar-width:thin]">
            <div className="order-1 lg:order-none">
              <Subject />
              <Values picked={picked} onTab={setTab} />
            </div>

            <div className="sticky top-0 z-10 order-3 bg-white pt-1 lg:order-none lg:mt-6">
              {size && (
                <div className="mb-3 flex items-center justify-between gap-3 rounded-xl bg-[#f3f5f9] px-4 py-2.5 text-[14px]">
                  <span className="font-medium text-[#1b2a52]">{size.label}</span>
                  <Link to="/report/comps" className="flex shrink-0 items-center gap-1 text-[13px] font-medium text-[var(--blue)]">
                    Show all <X className="size-3.5" />
                  </Link>
                </div>
              )}
              <div role="tablist" className="flex gap-6 overflow-x-auto border-b border-[#e1e7f5] [scrollbar-width:none]">
                {TABS.map(([k, label]) => (
                  <button
                    key={k}
                    role="tab"
                    aria-selected={tab === k}
                    onClick={() => setTab(k)}
                    className={cn('relative shrink-0 whitespace-nowrap pb-3 text-[15px] font-medium transition-colors', tab === k ? 'text-[var(--ink)]' : 'text-[#8f94a1] hover:text-[var(--ink)]')}
                  >
                    {label} <span className="font-normal">· {counts[k]}</span>
                    {tab === k && <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-[#3e62b6]" />}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 py-4">
                <Picker label="Sort" value={sort} onChange={(v) => setSort(v as Sort)} options={[['near', 'Closest first'], ['recent', 'Most recent sale'], ['high', 'Highest price'], ['low', 'Lowest price']]} />
                <Picker label="Beds" value={String(beds)} onChange={(v) => setBeds(Number(v))} options={[['0', 'Any beds'], ['3', '3+ beds'], ['4', '4+ beds'], ['5', '5+ beds']]} />
                <div className="ml-auto flex rounded-lg bg-[#eef0f4] p-0.5">
                  {([['grid', 'Grid', LayoutGrid], ['list', 'List', List]] as const).map(([k, label, Icon]) => (
                    <button
                      key={k}
                      onClick={() => setView(k)}
                      aria-pressed={view === k}
                      className={cn('flex h-8 items-center gap-1.5 rounded-md px-3 text-[13px] font-medium transition-colors', view === k ? 'bg-white text-[var(--ink)] shadow-[0_1px_3px_rgba(16,24,40,0.12)]' : 'text-[#5b5f6e] hover:text-[var(--ink)]')}
                    >
                      <Icon className="size-4" /> {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {rows.length === 0 ? (
              <div className="order-4 rounded-2xl lg:order-none border border-dashed border-[#d8dadf] px-6 py-12 text-center">
                <p className="text-[15px] font-medium">No comps here</p>
                <p className="mt-1 text-[14px] text-[#5b5f6e]">{tab === 'off' ? 'Every comp is in your estimate.' : 'Try another tab or clear the beds filter.'}</p>
              </div>
            ) : (
              <div className={cn('order-4 pb-2 lg:order-none', view === 'grid' ? 'grid grid-cols-1 gap-4 sm:grid-cols-2' : 'flex flex-col gap-3')}>
                {rows.map(({ c, i }) => {
                  const Item = view === 'grid' ? CompCard : CompRow
                  return (
                    <Item
                      key={c.address}
                      c={c}
                      on={picked.has(c.address)}
                      toggle={() => toggle(c)}
                      hover={(h) => setHl(h ? i : null)}
                      show={() => setFocus((f) => ({ i, n: (f?.n ?? 0) + 1 }))}
                      compare={() => setComparing(c)}
                    />
                  )
                })}
              </div>
            )}
          </div>

          {/* right: the map */}
          {comparing && <CompareDialog comps={[comparing]} estimate={{ has: (c) => picked.has(c.address), toggle }} onClose={() => setComparing(null)} />}
          <CompsMap home={HOME} comps={LIST} muted={muted} hl={hl} focus={focus} className="order-2 h-[320px] shrink-0 sm:h-[400px] lg:order-none lg:h-auto lg:min-w-0 lg:flex-1" />
        </div>
      </div>
    </div>
  )
}

/* ---------- top: the home and its two values ---------- */

function Subject() {
  const navigate = useNavigate()
  return (
    <div className="flex items-start gap-4">
      {/* back to wherever the comps were opened from (any report version and page); straight to the report if opened directly */}
      <button onClick={() => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate('/report'))} aria-label="Back to report" className="mt-1 grid size-10 shrink-0 place-items-center rounded-lg border border-[#b6b9c3] transition-colors hover:bg-[var(--line-soft)]">
        <ArrowLeft className="size-[18px]" />
      </button>
      <img src={HOME.photos[0].src} alt="" className="hidden h-[72px] w-[104px] shrink-0 rounded-xl object-cover sm:block" />
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-[22px] font-medium leading-8">{HOME.address}</h1>
        <p className="text-[14px] leading-5 text-[#5b5f6e]">{HOME_FACTS.city}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-2">
          <FactsLine />
          <DetailsButton />
        </div>
      </div>
    </div>
  )
}

function ValueItem({ kind, n, text, label, onTab }: { kind: Kind; n: number; text: string; label: string; onTab: (t: Tab) => void }) {
  const noun = kind === 'arv' ? 'ARV comp' : 'as-is comp'
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="flex items-center gap-2 text-[13px] text-[#5b5f6e]">
        <span className={cn('size-2.5 rounded-full', KIND[kind].dot)} /> {label}
      </span>
      <span key={text} className="rp-pop text-[22px] font-medium leading-8 tabular-nums">
        {text}
      </span>
      <button onClick={() => onTab(kind)} className="self-start text-left text-[13px] leading-5 text-[var(--blue)] hover:underline">
        Based on {n} {noun}
        {n === 1 ? '' : 's'} →
      </button>
    </div>
  )
}

function Values({ picked, onTab }: { picked: Set<string>; onTab: (t: Tab) => void }) {
  const est = (kind: Kind) => {
    const sel = ALL.filter((c) => picked.has(c.address) && kindOf(c) === kind)
    if (!sel.length) return { n: 0, text: 'Add a comp' }
    const mid = sel.reduce((s, c) => s + num(c.price), 0) / sel.length
    return { n: sel.length, text: `${money(mid * 0.97)} – ${money(mid * 1.03)}` }
  }
  return (
    <div className="mt-6 rounded-2xl border border-[#e1e7f5] p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:gap-6">
        <ValueItem kind="asis" label="As-is value today" onTab={onTab} {...est('asis')} />
        <div className="h-px bg-[#e1e7f5] sm:h-auto sm:w-px" />
        <ValueItem kind="arv" label="Value after updates (ARV)" onTab={onTab} {...est('arv')} />
      </div>
      <p className="mt-4 border-t border-[#eef0f4] pt-3 text-[13px] leading-5 text-[#8f94a1]">Add or remove comps below and both values update.</p>
    </div>
  )
}

function Picker({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <label className="relative flex h-9 items-center rounded-lg border border-[#d8dadf] bg-white pl-3 pr-8 text-[13px] transition-colors hover:border-[#b6b9c3]">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="cursor-pointer appearance-none bg-transparent font-medium text-[var(--ink)] outline-none">
        {options.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 size-4 text-[#8f94a1]" />
    </label>
  )
}

/* ---------- a comp, as a card or a row ---------- */

type ItemProps = { c: MapComp; on: boolean; toggle: () => void; hover: (h: boolean) => void; show: () => void; compare: () => void }

function CompareButton({ compare, compact }: { compare: () => void; compact?: boolean }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation()
        compare()
      }}
      aria-label="Compare with your home"
      className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#d8dadf] bg-white px-3 text-[13px] font-medium text-[var(--ink)] transition-colors hover:border-[#b6b9c3] hover:bg-[var(--line-soft)]"
    >
      <ArrowLeftRight className="size-4" />
      {!compact && 'Compare'}
    </button>
  )
}

function AddRemove({ on, toggle, compact }: { on: boolean; toggle: () => void; compact?: boolean }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation()
        toggle()
      }}
      className={cn(
        'flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium transition-colors',
        on ? 'border border-[#d8dadf] bg-white text-[var(--ink)] hover:border-[#b6b9c3] hover:bg-[var(--line-soft)]' : 'bg-[#eef2fb] text-[#3e62b6] hover:bg-[#e1e8f8]',
      )}
    >
      {on ? <X className="size-4" /> : <Plus className="size-4" />}
      {on ? 'Remove' : compact ? 'Add' : 'Add to estimate'}
    </button>
  )
}

function CompCard({ c, on, toggle, hover, show, compare }: ItemProps) {
  const k = KIND[kindOf(c)]
  return (
    <div
      onMouseEnter={() => hover(true)}
      onMouseLeave={() => hover(false)}
      onClick={show}
      className={cn(
        'group flex cursor-pointer flex-col overflow-hidden rounded-2xl border bg-white transition-[box-shadow,border-color]',
        on ? 'border-[#d8dadf] hover:shadow-[0_8px_24px_rgba(16,24,40,0.08)]' : 'border-dashed border-[#c9ccd4] hover:border-[#b6b9c3]',
      )}
    >
      <div className="relative h-[156px] overflow-hidden">
        <img src={c.photo} alt={c.address} className={cn('size-full object-cover transition-[transform,filter] duration-500 group-hover:scale-[1.04]', !on && 'grayscale-[0.6]')} />
        <span className={cn('absolute left-3 top-3 rounded-full px-2.5 py-[3px] text-[12px] font-medium shadow-sm', k.badge)}>{c.condition}</span>
        {on && <span className={cn('absolute inset-x-0 bottom-0 py-1.5 text-center text-[12px] font-medium text-white', k.strip)}>{k.strap}</span>}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2 text-[12px] text-[#5b5f6e]">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[#e73936]" /> Sold {c.sold}, {YEAR}
          </span>
          <span className="flex items-center gap-1">
            <MapPin className="size-3.5" /> {c.distMi} mi
          </span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-[22px] font-medium leading-8">{c.price}</span>
          <span className="text-[12px] text-[#5b5f6e]">{perFt(c)}</span>
        </div>
        <p className="text-[14px] leading-5">{c.address}</p>
        <dl className="mt-1 grid grid-cols-2 gap-2">
          <Spec k="Beds / baths" v={`${c.beds} / ${c.baths}`} />
          <Spec k="Living area" v={`${c.sqft} ft²`} />
        </dl>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-[#eef0f4] px-4 py-3">
        <CompareButton compare={compare} />
        <AddRemove on={on} toggle={toggle} />
      </div>
    </div>
  )
}

function CompRow({ c, on, toggle, hover, show, compare }: ItemProps) {
  const k = KIND[kindOf(c)]
  return (
    <div
      onMouseEnter={() => hover(true)}
      onMouseLeave={() => hover(false)}
      onClick={show}
      className={cn(
        'group flex cursor-pointer items-center gap-4 rounded-2xl border bg-white p-3 transition-[box-shadow,border-color]',
        on ? 'border-[#d8dadf] hover:shadow-[0_6px_18px_rgba(16,24,40,0.07)]' : 'border-dashed border-[#c9ccd4] hover:border-[#b6b9c3]',
      )}
    >
      <div className="relative h-[84px] w-[112px] shrink-0 overflow-hidden rounded-xl">
        <img src={c.photo} alt={c.address} className={cn('size-full object-cover', !on && 'grayscale-[0.6]')} />
        <span className={cn('absolute left-1.5 top-1.5 rounded-full px-2 py-px text-[11px] font-medium shadow-sm', k.badge)}>{c.condition}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-baseline gap-2">
          <span className="text-[18px] font-medium leading-7">{c.price}</span>
          <span className="text-[12px] text-[#5b5f6e]">{perFt(c)}</span>
        </div>
        <p className="truncate text-[14px] leading-5">{c.address}</p>
        <p className="truncate text-[12px] leading-[18px] text-[#5b5f6e]">
          {c.beds} bd · {c.baths} ba · {c.sqft} ft² · sold {c.sold} · {c.distMi} mi
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        <CompareButton compare={compare} compact />
        <AddRemove on={on} toggle={toggle} compact />
      </div>
    </div>
  )
}

function Spec({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-[12px] leading-[18px] text-[#8f94a1]">{k}</dt>
      <dd className="truncate text-[14px] font-medium leading-5">{v}</dd>
    </div>
  )
}
