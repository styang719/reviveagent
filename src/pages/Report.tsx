import { ArrowRight, Check, Home as HomeIcon, Pencil, Sparkles, X, CalendarClock, Banknote, Users, ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CompsMap, Lightbox } from '@/components/property/MapPhotos'
import { CompTile } from '@/components/report/CompTile'
import { cn } from '@/lib/utils'
import { ReportHeader, ReportLogo, ShareMenu } from '@/components/report/ReportHeader'
import { ConditionAnalysis } from '@/components/report/ConditionAnalysis'
import { LandPotential } from '@/components/report/LandPotential'
import { DetailsButton, FactsLine } from '@/components/report/PropertyFacts'
import mark from '@/assets/revive-mark.svg'
import lotBefore from '@/assets/report/lot-before.webp'
import lotAfter from '@/assets/report/lot-after.webp'
import aduBefore from '@/assets/report/adu-before.webp'
import aduAfter from '@/assets/report/adu-after.webp'
import renoBefore from '@/assets/report/reno-before.webp'
import renoAfter from '@/assets/report/reno-after.webp'
import { COMPS, HOME, HOME_FACTS } from '@/data/reportHome'

// Report v6 from Figma ("Report v6 — sticky summary"), as a working page: a pinned summary on the left
// (photo, values, a static section index) and the report on the right. Picking opportunities updates the
// potential value; "Tell us your situation" re-rates them against the owner's timeline and budget.

const AS_IS = 3_975_700
const SHOW_AI_SUMMARY = false // the Revive AI summary box, hidden for now
const SHOW_OPPORTUNITIES = false // the selectable opportunity cards, replaced by the condition analysis for now
const SHOW_COMPS = false // the comparable homes strip, hidden for now (the map and comps page still show them)
const fmt = (n: number) => '$' + Math.round(n).toLocaleString('en-US')
const short = (n: number) => (n >= 1e6 ? `$${+(n / 1e6).toFixed(2)}M` : `$${+(n / 1e3).toFixed(1)}K`)

type OppKey = 'lot' | 'adu' | 'reno'
type Opp = {
  k: OppKey
  title: string
  blurb: string
  value: number
  rent: string
  timeline: string
  maxMonths: number
  cost: number
  base: 'Recommended' | 'Low return'
  explore: string
  before: string
  after: string
}
const OPPS: Opp[] = [
  { k: 'lot', title: 'Split the lot', blurb: 'Your lot appears eligible to build an additional home up to 2,400 ft².', value: 1_000_000, rent: '$6.5K/mo', timeline: '9–12 mo', maxMonths: 12, cost: 180_000, base: 'Recommended', explore: 'Explore lot split', before: lotBefore, after: lotAfter },
  { k: 'adu', title: 'Build an ADU', blurb: 'Your backyard looks large enough for a 2-bed ADU up to 1,000 ft².', value: 705_600, rent: '$4.2K/mo', timeline: '6–9 mo', maxMonths: 9, cost: 310_000, base: 'Recommended', explore: 'Explore ADU', before: aduBefore, after: aduAfter },
  { k: 'reno', title: 'Renovate the home', blurb: 'A kitchen and bath update could match recent sales nearby.', value: 290_000, rent: '—', timeline: '3–4 mo', maxMonths: 4, cost: 340_000, base: 'Low return', explore: 'Explore renovation', before: renoBefore, after: renoAfter },
]

const SELL = [
  { v: 6, label: 'Within 6 months' },
  { v: 12, label: '6–12 months' },
  { v: 24, label: '1–2 years' },
  { v: 99, label: 'Not sure' },
]
const BUDGET = [
  { v: 100_000, label: 'Up to $100K' },
  { v: 250_000, label: 'Up to $250K' },
  { v: 500_000, label: 'Up to $500K' },
  { v: 1_000_000, label: '$1M or more' },
]
type Plan = { sell: number | null; budget: number | null }

function status(o: Opp, plan: Plan): { label: string; good: boolean } {
  if (plan.sell && o.maxMonths > plan.sell) return { label: `Takes ${o.timeline}`, good: false }
  if (plan.budget && o.cost > plan.budget) return { label: 'Over budget', good: false }
  return { label: o.base, good: o.base === 'Recommended' }
}

const SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'condition', label: 'Home potential' },
  { id: 'land', label: 'Land potential' },
  { id: 'equity', label: 'Home equity' },
  { id: 'history', label: 'Price history' },
] as const
type SectionId = (typeof SECTIONS)[number]['id']

const AI_GRADIENT = 'linear-gradient(170deg, #ba99f7 14%, #1369eb 85%)'
const AiText = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <span className={cn('bg-clip-text text-transparent', className)} style={{ backgroundImage: AI_GRADIENT }}>
    {children}
  </span>
)
const AiIcon = ({ className }: { className?: string }) => <Sparkles className={cn('text-[#8d8cf2]', className)} strokeWidth={2} />

/* ---------- left: pinned summary ---------- */

/** Condition on a five-step scale (Poor, Fair, Good, Great, Excellent), as a word and dots. */
function Condition({ level, word, dark }: { level: number; word: string; dark?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className={cn('text-[12px]', dark ? 'text-[#aebbdc]' : 'text-[#8f94a1]')}>Condition</span>
      <span className={cn('text-[14px] font-medium', dark ? 'text-white' : 'text-[var(--ink)]')}>{word}</span>
      <span className="flex gap-1" aria-label={`${level} of 5`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={cn('size-[7px] rounded-full', i <= level ? (dark ? 'bg-[#5fd3c3]' : 'bg-[#1b2a52]') : dark ? 'bg-white/20' : 'bg-[#dfe3ec]')} />
        ))}
      </span>
    </div>
  )
}

function Values({ selected }: { selected: Opp[] }) {
  const gain = selected.reduce((s, o) => s + o.value, 0)
  const arv = AS_IS + gain
  return (
    <div className="flex shrink-0 flex-col gap-3">
      <div className="relative flex flex-col gap-1.5 overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#14204a_0%,#1f3468_55%,#2c4a8c_100%)] px-5 pb-5 pt-[18px] text-white">
        <span className="pointer-events-none absolute -right-10 -top-14 size-40 rounded-full bg-[#5fd3c3]/15 blur-2xl" />
        <span className="pointer-events-none absolute -bottom-16 -left-8 size-36 rounded-full bg-[#6f8fe0]/20 blur-2xl" />
        <span className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/10" />
        <span className="relative text-[13px] text-[#aebbdc]">After Renovation Value</span>
        <div className="relative flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span key={arv} className="rp-pop text-[32px] font-medium leading-10 tabular-nums">
            {gain > 0 ? fmt(arv) : '—'}
          </span>
          {gain > 0 && <span className="rounded-full bg-[#5fd3c3]/15 px-2 py-0.5 text-[13px] font-medium text-[#7fe3d6]">+{short(gain)}</span>}
        </div>
        <div className="relative">
          {gain > 0 ? <Condition level={4} word="Great" dark /> : <span className="text-[13px] text-[#aebbdc]">Select an opportunity to see this value.</span>}
        </div>
      </div>
      <div className="flex flex-col gap-1.5 rounded-2xl bg-[#f3f5f9] px-5 pb-5 pt-[18px]">
        <span className="text-[13px] text-[#5b5f6e]">As-is value today</span>
        <span className="text-[32px] font-medium leading-10 tabular-nums">{fmt(AS_IS)}</span>
        <Condition level={2} word="Fair" />
      </div>
    </div>
  )
}

function LeftSummary({ selected, active, go, onPhotos }: { selected: Opp[]; active: SectionId; go: (id: SectionId) => void; onPhotos: () => void }) {
  return (
    <aside className="flex flex-col gap-5 pb-4 lg:sticky lg:top-0 lg:h-[calc(100dvh-64px)] lg:overflow-y-auto lg:[scrollbar-width:none]">
      <div className="hidden pb-1 lg:block">
        <ReportLogo />
      </div>
      <div className="flex flex-col gap-3">
        <button onClick={onPhotos} className="group relative aspect-video w-full overflow-hidden rounded-2xl">
          <img src={HOME.photos[0].src} alt={HOME.photos[0].alt} className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
          <span className="absolute bottom-3 right-3 rounded-full bg-[#25262c8c] px-2.5 py-1 text-[12px] font-medium text-white backdrop-blur-md">{HOME.photoCount} photos</span>
        </button>
        <div className="flex flex-col gap-1">
          <h1 className="text-[22px] font-medium leading-8">{HOME.address}</h1>
          <p className="text-[14px] leading-5 text-[#5b5f6e]">{HOME_FACTS.city}</p>
          <FactsLine className="mt-2" />
          <div className="mt-2">
            <DetailsButton />
          </div>
        </div>
      </div>
      <Values selected={selected} />
      <div className="hidden flex-1 lg:block" />
      <nav className="hidden flex-col gap-2 border-t border-[var(--brand-primary-border-subtle)] pt-5 lg:flex">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            onClick={() => go(s.id)}
            className={cn('flex items-center gap-1.5 py-[3px] text-left text-[14px] leading-5 transition-colors', active === s.id ? 'font-medium text-[var(--ink)]' : 'text-[#8f94a1] hover:text-[var(--ink)]')}
          >
            {active === s.id && <span>→</span>}
            {s.label}
          </button>
        ))}
      </nav>
    </aside>
  )
}

/* ---------- right: report ---------- */

function AiSummary({ onAsk }: { onAsk: (q: string) => void }) {
  return (
    <div className="flex flex-col gap-3.5 rounded-2xl border border-[#6f97f3] bg-white/80 px-6 py-5 backdrop-blur-md">
      <div className="flex items-center gap-1.5 text-[12px] font-semibold">
        <AiIcon className="size-3.5" />
        <AiText>Revive AI property summary</AiText>
      </div>
      <div className="flex flex-col gap-1.5">
        <h2 className="text-[18px] font-medium leading-7">We see great potential in your home.</h2>
        <p className="text-[14px] leading-5 text-[#5b5f6e]">Your home is in good shape and sits on a 10,350 ft² lot, about twice the size of nearby lots. Local rules allow a lot split and a backyard home.</p>
      </div>
      <div className="flex flex-wrap gap-1.5 pt-0.5">
        {['Worried about upfront costs?', 'Who manages the build?', 'Ask anything'].map((q, i) => (
          <button
            key={q}
            onClick={() => onAsk(q)}
            className="flex items-center gap-[5px] rounded-full border border-[#dce3f5] bg-white py-[5px] pl-2.5 pr-3 text-[14px] leading-5 shadow-[0_2px_8px_#1369eb0f] transition-colors hover:border-[#a9bdf0] hover:bg-[#f7f9ff]"
          >
            <AiIcon className="size-3" />
            {i === 2 ? <AiText>{q}</AiText> : q}
          </button>
        ))}
      </div>
    </div>
  )
}

function Illustration({ o, play }: { o: Opp; play: boolean }) {
  // the "after" picture fades in over the "before" once the card is on screen, then holds
  return (
    <div className="relative h-[121px] w-[263px] overflow-hidden">
      <img src={o.before} alt="" className="absolute left-[-2.3%] top-[-15%] h-[131%] w-[108%] max-w-none object-cover" />
      <img src={o.after} alt="" className={cn('absolute left-[-2.3%] top-[-15%] h-[131%] w-[108%] max-w-none object-cover transition-opacity duration-[1400ms] ease-out', play ? 'opacity-100' : 'opacity-0')} />
      {o.k === 'reno' && play && <span className="rp-sweep pointer-events-none absolute -top-[50px] h-[230px] w-[70px] rotate-[20deg] bg-gradient-to-r from-transparent via-white/85 to-transparent mix-blend-screen blur-[4px]" />}
    </div>
  )
}

function Checkbox({ on, dark, onClick }: { on: boolean; dark?: boolean; onClick: () => void }) {
  return (
    <button
      role="checkbox"
      aria-checked={on}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className={cn(
        'grid size-5 shrink-0 place-items-center rounded-[5px] border-[1.5px] transition-colors',
        on ? 'border-[var(--blue)] bg-[var(--blue)] text-white' : dark ? 'border-white/50' : 'border-[#d8dadf] bg-white hover:border-[#9aa6c4]',
      )}
    >
      {on && <Check className="size-3.5" strokeWidth={3} />}
    </button>
  )
}

function StatusLabel({ s, dark }: { s: { label: string; good: boolean }; dark?: boolean }) {
  if (s.good)
    return (
      <span className="flex items-center gap-1 text-[12px] font-semibold">
        <AiIcon className={cn('size-3', dark && 'text-[#d4ccff]')} />
        {dark ? <span className="bg-gradient-to-r from-[#d4ccff] to-[#a9c2fa] bg-clip-text text-transparent">{s.label}</span> : <AiText>{s.label}</AiText>}
      </span>
    )
  return <span className={cn('text-[12px] font-semibold', dark ? 'text-white/60' : 'text-[#8f94a1]')}>{s.label}</span>
}

function OppCard({ o, on, st, toggle }: { o: Opp; on: boolean; st: { label: string; good: boolean }; toggle: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  const [flip, setFlip] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setTimeout(() => setSeen(true), 500), io.disconnect()), { threshold: 0.6 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const ret = o.value / o.cost
  const maxBar = Math.max(o.value, o.cost)
  return (
    <div
      ref={ref}
      onMouseEnter={() => setFlip(true)}
      onMouseLeave={() => setFlip(false)}
      onClick={toggle}
      className={cn('relative h-[340px] cursor-pointer overflow-hidden rounded-2xl border transition-[border-color,box-shadow]', on ? 'border-[#a9bdf0] shadow-[0_0_0_1px_#a9bdf0]' : 'border-[var(--brand-primary-border-subtle)]')}
    >
      {/* front */}
      <div className={cn('absolute inset-0 flex flex-col bg-white p-4 transition-opacity duration-300', flip ? 'opacity-0' : 'opacity-100')}>
        <div className="flex flex-col gap-1.5">
          <div className="flex h-5 items-center justify-between">
            <StatusLabel s={st} />
            <Checkbox on={on} onClick={toggle} />
          </div>
          <h3 className="text-[18px] font-medium leading-7">{o.title}</h3>
          <p className="text-[12px] leading-[18px] text-[#5b5f6e]">{o.blurb}</p>
        </div>
        <div className="flex flex-1 items-center justify-center pt-1.5">
          <Illustration o={o} play={seen} />
        </div>
        <div className="mt-5 flex justify-between whitespace-nowrap">
          {[
            ['Value', `+${short(o.value)}`, true],
            ['Rental income', o.rent, false],
            ['Timeline', o.timeline, false],
          ].map(([l, v, g]) => (
            <div key={l as string} className="flex flex-col gap-0.5">
              <span className="text-[12px] leading-[18px] text-[#8f94a1]">{l}</span>
              <span className={cn('text-[16px] font-medium leading-6', g ? 'text-[var(--green)]' : 'text-[var(--ink)]')}>{v}</span>
            </div>
          ))}
        </div>
      </div>
      {/* back, on hover */}
      <div className={cn('absolute inset-0 flex flex-col bg-[#1b1f4f] p-4 text-white transition-opacity duration-300', flip ? 'opacity-100' : 'pointer-events-none opacity-0')}>
        <div className="flex flex-col gap-1.5">
          <div className="flex h-5 items-center justify-between">
            <StatusLabel s={st} dark />
            <Checkbox on={on} dark onClick={toggle} />
          </div>
          <h3 className="text-[18px] font-medium leading-7">{o.title}</h3>
        </div>
        <div className="flex-1" />
        <div className="flex items-end justify-between">
          <div className="flex flex-col">
            <span className="text-[36px] font-semibold leading-10 tracking-[-1px]">{ret.toFixed(1)}×</span>
            <span className="text-[12px] text-white/60">return on cost</span>
          </div>
          <div className="flex items-end gap-3.5">
            {[
              ['Cost', short(o.cost), o.cost, 'bg-white/20'],
              ['Value', `+${short(o.value)}`, o.value, 'bg-[#8fa9ef]'],
            ].map(([l, v, n, c]) => (
              <div key={l as string} className="flex flex-col items-center gap-1">
                <span className="text-[12px] font-semibold">{v}</span>
                <div className={cn('w-8 rounded-t', c as string)} style={{ height: Math.max(10, ((n as number) / maxBar) * 56) }} />
                <span className="text-[12px] text-white/60">{l}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="flex-1" />
        <ul className="flex flex-col gap-1.5 text-[14px] leading-5 text-white/85">
          {['No payment until the work is done', 'Faster timeline, Revive runs the whole build'].map((b) => (
            <li key={b} className="flex items-center gap-2">
              <Check className="size-4 text-white/80" /> {b}
            </li>
          ))}
        </ul>
        <button onClick={(e) => e.stopPropagation()} className="mt-6 flex h-8 items-center justify-center gap-2 rounded-lg bg-white text-[12px] font-medium text-[#1b1f4f] hover:bg-white/90">
          {o.explore} <ArrowRight className="size-3" />
        </button>
      </div>
    </div>
  )
}

function PlanCard({ plan, onOpen }: { plan: Plan; onOpen: () => void }) {
  const set = plan.sell !== null || plan.budget !== null
  return (
    <button onClick={onOpen} className="flex h-[340px] flex-col items-center justify-center rounded-2xl bg-[var(--brand-primary-subtle)] px-7 py-6 text-center transition-colors hover:bg-[#e8edf8]">
      <span className="grid size-12 place-items-center rounded-full border border-[var(--brand-primary-border-subtle)] bg-white">
        <img src={mark} alt="" className="h-[22px] w-[19px]" style={{ filter: 'brightness(0) saturate(100%) invert(35%) sepia(52%) saturate(1000%) hue-rotate(198deg) brightness(88%)' }} />
      </span>
      <span className="mt-3.5 text-[16px] font-medium leading-6">{set ? 'Your situation' : 'Tell us your situation'}</span>
      <span className="mt-1 text-[14px] leading-5 text-[#5b5f6e]">
        {set ? [SELL.find((s) => s.v === plan.sell)?.label && `Selling: ${SELL.find((s) => s.v === plan.sell)!.label.toLowerCase()}`, BUDGET.find((b) => b.v === plan.budget)?.label && `Budget: ${BUDGET.find((b) => b.v === plan.budget)!.label.toLowerCase()}`].filter(Boolean).join(' · ') : 'We’ll suggest the best plan for you.'}
      </span>
      <span className="mt-4 flex h-8 items-center rounded-lg border border-[#b6b9c3] bg-white px-3 text-[12px] font-medium">{set ? 'Edit my plan' : 'Get my plan'}</span>
    </button>
  )
}

function PlanDialog({ plan, onClose, onSave }: { plan: Plan; onClose: () => void; onSave: (p: Plan) => void }) {
  const [draft, setDraft] = useState(plan)
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  const group = (title: string, opts: { v: number; label: string }[], key: keyof Plan) => (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-2.5 text-[16px] font-medium leading-6">{title}</legend>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {opts.map((o) => {
          const on = draft[key] === o.v
          return (
            <button
              key={o.v}
              role="radio"
              aria-checked={on}
              onClick={() => setDraft({ ...draft, [key]: o.v })}
              className={cn('flex items-center gap-2.5 rounded-[10px] border px-3.5 py-3 text-left text-[16px] leading-6 transition-colors', on ? 'border-[var(--blue)] bg-[var(--brand-primary-subtle)]' : 'border-[#d8dadf] hover:border-[#b6b9c3]')}
            >
              <span className={cn('grid size-[18px] place-items-center rounded-full border-[1.5px]', on ? 'border-[var(--blue)]' : 'border-[#d8dadf]')}>{on && <span className="size-2 rounded-full bg-[var(--blue)]" />}</span>
              {o.label}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
  return (
    <div className="fixed inset-0 z-[3000] grid place-items-center bg-[#171a2166] p-4" onClick={onClose}>
      <div role="dialog" aria-modal className="relative flex w-full max-w-[520px] flex-col gap-6 rounded-2xl bg-white p-7 shadow-[0_12px_40px_#0000001f]" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-col gap-1.5">
          <h2 className="text-[22px] font-medium leading-8">Tell us your situation</h2>
          <p className="text-[14px] leading-5 text-[#5b5f6e]">We’ll adjust your recommendations to fit your plans.</p>
        </div>
        <button onClick={onClose} aria-label="Close" className="absolute right-5 top-5 grid size-8 place-items-center rounded-lg text-[#5b5f6e] hover:bg-[var(--line-soft)]">
          <X className="size-5" />
        </button>
        {group('When do you plan to sell?', SELL, 'sell')}
        {group('What’s your renovation budget?', BUDGET, 'budget')}
        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="h-9 rounded-lg border border-[#b6b9c3] px-4 text-[14px] font-medium hover:bg-[var(--line-soft)]">
            Cancel
          </button>
          <button onClick={() => onSave(draft)} className="h-9 rounded-lg bg-[var(--blue)] px-4 text-[14px] font-medium text-white hover:bg-[var(--blue-hover)]">
            Update recommendations
          </button>
        </div>
      </div>
    </div>
  )
}

function Comps({ onMap }: { onMap: () => void }) {
  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-center gap-3">
        <h2 className="flex-1 text-[22px] font-medium leading-8">Comparable homes</h2>
        <button onClick={onMap} className="flex items-center gap-1 text-[14px] font-medium text-[var(--blue)] hover:underline">
          See all {COMPS.length} comps <ArrowRight className="size-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {COMPS.slice(0, 3).map((c) => (
          <CompTile key={c.address} c={c} />
        ))}
      </div>
    </div>
  )
}

function Equity() {
  const [mortgage, setMortgage] = useState(675_000)
  const [draft, setDraft] = useState<string | null>(null)
  const equity = Math.max(0, AS_IS - mortgage)
  const pct = Math.round((equity / AS_IS) * 100)
  const events = [
    { what: 'As-is value', when: 'Today', price: AS_IS, note: `+${fmt(AS_IS - 1_985_000)} since last sale` },
    { what: 'Sold', when: 'Jul 26, 2017', price: 1_985_000, note: '+$775,000 (+64%)' },
    { what: 'Sold', when: 'Dec 17, 2003', price: 1_210_000 },
  ]
  return (
    <div className="flex flex-col gap-5 rounded-[20px] border border-[var(--brand-primary-border-subtle)] bg-white p-6">
      <div className="flex flex-col gap-1">
        <span className="flex items-center gap-1.5 text-[12px] font-medium text-[#8f94a1]">
          <span className="size-2 rounded-full bg-[#15803d]" /> Your equity
        </span>
        <div className="flex items-center gap-2.5">
          <span className="text-[28px] font-medium leading-10 tabular-nums">{fmt(equity)}</span>
          <span className="rounded-full bg-[var(--green-soft)] px-2.5 py-1 text-[12px] font-medium text-[#15803d]">{pct}% owned</span>
        </div>
      </div>
      <div className="flex h-2.5 gap-1">
        <div className="rounded-[5px] bg-[#15803d] transition-[flex-grow] duration-500" style={{ flexGrow: equity }} />
        <div className="rounded-[5px] bg-[#d8dadf] transition-[flex-grow] duration-500" style={{ flexGrow: mortgage }} />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 rounded-2xl bg-[#f7f8f8] px-4 py-3.5">
          <span className="text-[12px] font-medium text-[#8f94a1]">Home value</span>
          <span className="text-[16px] font-medium leading-6">{fmt(AS_IS)}</span>
          <span className="text-[12px] text-[#8f94a1]">As-is value today</span>
        </div>
        <div className="flex flex-col gap-1.5 rounded-2xl bg-[#f7f8f8] px-4 py-3.5">
          <label htmlFor="mortgage" className="flex items-center gap-1.5 text-[12px] font-medium text-[#8f94a1]">
            <span className="size-2 rounded-full bg-[#d8dadf]" /> Mortgage balance
          </label>
          <div className="flex items-center gap-2 rounded-[10px] border border-[var(--brand-primary-border)] bg-white py-[7px] pl-3 pr-2.5 focus-within:border-[var(--blue)] focus-within:ring-2 focus-within:ring-[var(--blue)]/15">
            <input
              id="mortgage"
              inputMode="numeric"
              value={draft ?? fmt(mortgage)}
              onFocus={() => setDraft(String(mortgage))}
              onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, ''))}
              onBlur={() => {
                if (draft) setMortgage(Math.min(AS_IS, Number(draft)))
                setDraft(null)
              }}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              className="min-w-0 flex-1 bg-transparent text-[16px] font-medium leading-6 outline-none"
            />
            <Pencil className="size-3.5 text-[#8f94a1]" />
          </div>
          <span className="text-[12px] text-[#8f94a1]">6.25% · 30-yr fixed · tap to edit</span>
        </div>
      </div>
      <div id="history" className="flex scroll-mt-6 flex-col gap-3 border-t border-[var(--brand-primary-border-subtle)] pt-5">
        <div className="flex items-center gap-2 font-medium">
          <span className="flex-1 text-[14px]">Price history</span>
          <span className="text-[12px] text-[#15803d]">Up {Math.round((AS_IS / 1_210_000 - 1) * 100)}% since 2003</span>
        </div>
        <ol>
          {events.map((e, i) => (
            <li key={e.when} className="flex gap-3.5">
              <div className="flex w-3 flex-col items-center">
                <span className={cn('mt-1 size-2.5 rounded-full', i === 0 ? 'bg-[var(--green)] ring-[3px] ring-[var(--green-soft)]' : 'border-2 border-[#c2ceea] bg-white')} />
                {i < events.length - 1 && <span className="w-[1.5px] flex-1 bg-[var(--brand-primary-border-subtle)]" />}
              </div>
              <div className={cn('flex flex-1 gap-3', i < events.length - 1 && 'pb-4')}>
                <div className="flex flex-1 flex-col">
                  <span className="text-[14px] font-medium leading-5">{e.what}</span>
                  <span className="text-[12px] text-[#8f94a1]">{e.when}</span>
                </div>
                <div className="flex flex-col items-end font-medium">
                  <span className="text-[14px] leading-5">{fmt(e.price)}</span>
                  {e.note && <span className="text-[12px] text-[#15803d]">{e.note}</span>}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

/* ---------- floating help ---------- */

function Help() {
  const [shown, setShown] = useState(false)
  const [open, setOpen] = useState(false)
  // "Explore opportunity" in the land section opens this panel
  useEffect(() => {
    const show = () => (setShown(true), setOpen(true))
    window.addEventListener('revive:help', show)
    return () => window.removeEventListener('revive:help', show)
  }, [])
  useEffect(() => {
    const t = setTimeout(() => setShown(true), 1500)
    return () => clearTimeout(t)
  }, [])
  const steps = [
    { icon: HomeIcon, title: 'See your home’s potential', body: 'Value, opportunities and return — this report.', here: true },
    { icon: CalendarClock, title: 'Meet your advisor, get a plan', body: 'A free call about your goals, then a fixed estimate before you commit.' },
    { icon: Banknote, title: 'Flexible financing', body: 'Revive can cover the project cost upfront. You repay when it’s done.' },
    { icon: Users, title: 'We manage the project', body: 'Vetted pros and one point of contact, start to finish.' },
  ]
  return (
    <div className="fixed bottom-4 right-4 z-[1500] flex flex-col items-end gap-3 sm:bottom-10 sm:right-10">
      {open && (
        <div className="rp-pop w-[min(400px,calc(100vw-32px))] rounded-2xl bg-white p-5 shadow-[0_12px_40px_rgba(16,24,40,0.16)]">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-[16px] font-medium">How Revive can help</h2>
              <p className="text-[12px] text-[#5b5f6e]">From report to finished project, in 4 steps</p>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close" className="grid size-7 place-items-center rounded-md bg-[#f0f3fa] text-[#5b5f6e] hover:bg-[#e1e7f5]">
              <X className="size-3.5" />
            </button>
          </div>
          <ol className="mt-4">
            {steps.map((s, i) => (
              <li key={s.title} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className={cn('grid size-9 place-items-center rounded-full', s.here ? 'bg-[var(--blue)] text-white' : 'bg-[#f0f3fa] text-[var(--blue)]')}>
                    <s.icon className="size-4" />
                  </span>
                  {i < steps.length - 1 && <span className="my-1 w-[1.5px] flex-1 bg-[#e1e7f5]" />}
                </div>
                <div className="pb-3">
                  <div className="flex items-center gap-2 text-[14px] font-medium">
                    {s.title}
                    {s.here && <span className="rounded-full bg-[#f0f3fa] px-2 py-0.5 text-[11px] font-medium text-[var(--blue)]">You’re here</span>}
                  </div>
                  <p className="text-[12px] leading-[18px] text-[#5b5f6e]">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <button className="mt-1 h-10 w-full rounded-lg bg-[var(--blue)] text-[14px] font-medium text-white hover:bg-[var(--blue-hover)]">Discuss your opportunities with Revive</button>
        </div>
      )}
      <button
        onClick={() => setOpen((v) => !v)}
        className={cn('flex items-center gap-3 whitespace-nowrap rounded-2xl bg-[#1b1f4f] px-4 py-3 text-left text-white shadow-[0_12px_32px_rgba(27,31,79,0.28)] transition-all duration-[600ms] ease-out hover:bg-[#252a63]', shown ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0')}
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/10">
          <img src={mark} alt="" className="h-[18px]" />
        </span>
        <span className="hidden flex-1 pr-2 sm:block">
          <span className="block text-[14px] font-medium leading-5">See how Revive can help</span>
          <span className="block text-[12px] text-white/60">In 4 simple steps</span>
        </span>
        <span className="text-[14px] font-medium sm:hidden">How Revive helps</span>
        <ChevronRight className={cn('size-4 text-white/70 transition-transform', open && '-rotate-90')} />
      </button>
    </div>
  )
}

/* ---------- page ---------- */

export default function Report() {
  const [picked, setPicked] = useState<Set<OppKey>>(new Set(['lot', 'adu']))
  const [plan, setPlan] = useState<Plan>({ sell: null, budget: null })
  const [planOpen, setPlanOpen] = useState(false)
  const [active, setActive] = useState<SectionId>('condition')
  const [photos, setPhotos] = useState(false)
  const navigate = useNavigate()
  const scroller = useRef<HTMLElement>(null)
  const openComps = () => navigate('/report/comps')
  const selected = useMemo(() => OPPS.filter((o) => picked.has(o.k)), [picked])

  // the nav follows the scroll: the active section is the last one whose top has passed a line a third of
  // the way down the view. After a nav click the
  // clicked section stays active until the smooth scroll settles, so the highlight doesn't flicker past others.
  const lock = useRef<number | null>(null)
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const spy = () => {
      if (lock.current) {
        window.clearTimeout(lock.current)
        lock.current = window.setTimeout(() => (lock.current = null), 120)
        return
      }
      // over the last screen of scrolling the line slides down to the bottom, so short sections at the
      // end of the page still get their turn
      const max = el.scrollHeight - el.clientHeight
      const p = max > 0 ? Math.min(1, Math.max(0, (el.scrollTop - (max - el.clientHeight)) / el.clientHeight)) : 0
      const line = el.getBoundingClientRect().top + el.clientHeight * (1 / 3 + (2 / 3) * p) - 1
      let cur: SectionId = SECTIONS[0].id
      for (const { id } of SECTIONS) {
        const sec = document.getElementById(id)
        if (sec && sec.getBoundingClientRect().top <= line) cur = id
      }
      setActive(cur)
    }
    spy()
    el.addEventListener('scroll', spy, { passive: true })
    return () => el.removeEventListener('scroll', spy)
  }, [])

  const go = (id: SectionId) => {
    setActive(id)
    lock.current = window.setTimeout(() => (lock.current = null), 120)
    if (id === 'overview') scroller.current?.scrollTo({ top: 0, behavior: 'smooth' })
    else document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const toggle = (k: OppKey) =>
    setPicked((s) => {
      const n = new Set(s)
      if (n.has(k)) n.delete(k)
      else n.add(k)
      return n
    })

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-white print:block print:h-auto print:overflow-visible font-sans text-[var(--ink)]">
      <main ref={scroller} className="min-h-0 min-w-0 flex-1 overflow-y-auto pb-6 print:overflow-visible lg:px-10 lg:pb-10 lg:pt-6">
        {/* phones: logo and Share in a bar that scrolls away */}
        <ReportHeader className="lg:hidden" />
        <div className="px-4 pt-2 sm:px-10 lg:contents">
        <div className="mx-auto grid max-w-[1980px] grid-cols-1 gap-8 lg:grid-cols-[352px_minmax(0,1fr)] lg:gap-12">
          <LeftSummary selected={selected} active={active} go={go} onPhotos={() => setPhotos(true)} />
          <div className="flex min-w-0 flex-col gap-12">
            {/* Share scrolls with the right column */}
            <div className="-mb-6 hidden justify-end lg:flex">
              <ShareMenu />
            </div>
            <section id="overview" className="flex scroll-mt-6 flex-col gap-4">
              <CompsMap home={HOME} comps={COMPS} onOpen={openComps} />
              {SHOW_AI_SUMMARY && <AiSummary onAsk={() => setPlanOpen(false)} />}
            </section>
            <section id="condition" className="@container scroll-mt-6">
              <ConditionAnalysis />
            </section>
            <section id="land" className="@container scroll-mt-6">
              <LandPotential />
            </section>
            {SHOW_OPPORTUNITIES && (
            <section id="opportunities" className="@container flex scroll-mt-6 flex-col gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="text-[22px] font-medium leading-8">Top opportunities for your home</h2>
                <p className="text-[14px] leading-5 text-[#5b5f6e]">Select the ones you’re interested in. Your potential value on the left updates as you choose.</p>
              </div>
              <div className="grid grid-cols-1 gap-4 @min-[680px]:grid-cols-2 @min-[1500px]:grid-cols-4">
                {OPPS.map((o) => (
                  <OppCard key={o.k} o={o} on={picked.has(o.k)} st={status(o, plan)} toggle={() => toggle(o.k)} />
                ))}
                <PlanCard plan={plan} onOpen={() => setPlanOpen(true)} />
              </div>
            </section>
            )}
            {SHOW_COMPS && (
              <section id="comps" className="scroll-mt-6">
                <Comps onMap={openComps} />
              </section>
            )}
            <section id="equity" className="flex scroll-mt-6 flex-col gap-4 pb-24">
              <h2 className="text-[22px] font-medium leading-8">Home equity</h2>
              <Equity />
            </section>
          </div>
        </div>
        </div>
      </main>
      {planOpen && (
        <PlanDialog
          plan={plan}
          onClose={() => setPlanOpen(false)}
          onSave={(p) => {
            setPlan(p)
            setPlanOpen(false)
          }}
        />
      )}
      {photos && <Lightbox photos={HOME.photos} start={0} onClose={() => setPhotos(false)} />}
      <Help />
    </div>
  )
}
