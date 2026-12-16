import { ArrowLeft, ArrowRight, Check, House, LandPlot, Sparkles, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CompsMap, Lightbox } from '@/components/property/MapPhotos'
import { CompTile } from '@/components/report/CompTile'
import { cn } from '@/lib/utils'
import { ReportLogo, ShareMenu } from '@/components/report/ReportHeader'
import { ConditionAnalysis } from '@/components/report/ConditionAnalysis'
import { BillsBanner, LandPotential } from '@/components/report/LandPotential'
import { LandMap } from '@/components/report/LandMap'
import { HomeFinances } from '@/components/report/HomeFinances'
import { ProjectsNearYou } from '@/components/report/ProjectsNearYou'
import { ReadyNote } from '@/components/report/ReadyNote'
import { ChatHelp } from '@/components/report/ChatHelp'
import { DetailsButton, FactsLine } from '@/components/report/PropertyFacts'
import mark from '@/assets/revive-mark.svg'
import logoWhite from '@/assets/revive-wordmark.svg'
import lotBefore from '@/assets/report/lot-before.webp'
import lotAfter from '@/assets/report/lot-after.webp'
import aduBefore from '@/assets/report/adu-before.webp'
import aduAfter from '@/assets/report/adu-after.webp'
import renoBefore from '@/assets/report/reno-before.webp'
import renoAfter from '@/assets/report/reno-after.webp'
import { COMPS, HOME, HOME_FACTS } from '@/data/reportHome'
import { PLAN } from '@/data/improvePlan'
import { RoomPlan } from '@/components/report/RoomPlan'
import type { Room } from '@/components/report/CompareDialog'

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
  { id: 'equity', label: 'Home finances' },
  { id: 'projects', label: 'Projects near you' },
] as const
type SectionId = (typeof SECTIONS)[number]['id']
type Section = { id: SectionId; label: string }
// version B splits the report into two tabs: improving the home, and making the most of the land
const SECTIONS_HOME: Section[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'condition', label: 'Home potential' },
  { id: 'equity', label: 'Home finances' },
  { id: 'projects', label: 'Projects near you' },
]
const SECTIONS_LAND: Section[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'land', label: 'Land potential' },
  { id: 'projects', label: 'Projects near you' },
]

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

function LeftSummary({ selected, active, go, onPhotos, sections, scrolled }: { selected: Opp[]; active: SectionId; go: (id: SectionId) => void; onPhotos: () => void; sections: readonly Section[]; scrolled: boolean }) {
  return (
    <aside className={cn('flex flex-col gap-5 pb-4 lg:sticky lg:top-6 lg:h-[calc(100dvh-72px)] lg:pb-1 lg:overflow-y-auto lg:[scrollbar-width:none]')}>
      <div className="flex flex-col gap-3">
        {/* once the reader scrolls, the photo eases a little shorter to make room for the section list */}
        <button
          onClick={onPhotos}
          className={cn('group relative aspect-video w-full overflow-hidden rounded-2xl lg:aspect-auto lg:transition-[height] lg:duration-500 lg:ease-out', scrolled ? 'lg:h-[132px]' : 'lg:h-[198px]')}
        >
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
      <div className="mt-3">
        <Values selected={selected} />
      </div>
      <div className="hidden flex-1 lg:block" />
      {/* the section list sits below the fold at first, so it waits for the reader to scroll, then slides up into place */}
      <nav
        inert={!scrolled}
        className={cn(
          'hidden flex-col gap-1 border-t border-[var(--brand-primary-border-subtle)] pt-4 transition-[opacity,transform] duration-500 ease-out',
          sections.length > 0 && 'lg:flex',
          scrolled ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0',
        )}
      >
        {sections.map((s) => (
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

/* ---------- page ---------- */

type Tab = 'home' | 'land'
const TABS: [Tab, string][] = [
  ['home', 'Improve your home'],
  ['land', 'Optimize your land'],
]

// a house with a small sparkle in the space beside its roof
function HouseSparkle({ className, strokeWidth }: { className?: string; strokeWidth?: number }) {
  return (
    <span className={cn('relative inline-block', className)}>
      <House className="size-full" strokeWidth={strokeWidth} />
      <Sparkles className="absolute -right-[3px] -top-[3px] size-[55%]" strokeWidth={strokeWidth} />
    </span>
  )
}

const TAB_ICON: Record<Tab, (p: { className?: string; strokeWidth?: number }) => React.ReactNode> = { home: HouseSparkle, land: LandPlot }

/** Version B's tabs: a slim segmented control whose navy thumb glides to the chosen tab. */
function IconTabs({ tab, setTab, full }: { tab: Tab; setTab: (t: Tab) => void; full?: boolean }) {
  const i = TABS.findIndex(([k]) => k === tab)
  return (
    <div
      className={cn('relative grid grid-cols-2 rounded-full bg-[#f3f5f9] p-1 ring-1 ring-inset ring-[#e6e9f0]', full ? 'w-full' : 'w-max')}
      role="radiogroup"
      aria-label="Report"
    >
      {/* the thumb */}
      <span
        aria-hidden
        className="absolute bottom-1 left-1 top-1 rounded-full bg-[#1b2a52] shadow-[0_1px_2px_rgba(27,42,82,0.3),0_6px_14px_rgba(27,42,82,0.16)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ width: 'calc(50% - 4px)', transform: `translateX(${i * 100}%)` }}
      />
      {TABS.map(([k, label]) => {
        const Icon = TAB_ICON[k]
        const on = tab === k
        return (
          <button
            key={k}
            role="radio"
            aria-checked={on}
            onClick={() => setTab(k)}
            className={cn(
              'relative z-10 flex h-10 min-w-0 items-center justify-center gap-2 rounded-full px-5 text-[14px] font-medium tracking-[-0.005em] transition-colors duration-300',
              full && 'max-lg:px-3',
              on ? 'text-white' : 'text-[#5b5f6e] hover:text-[#1b2a52]',
            )}
          >
            <Icon className={cn('size-4 shrink-0', full && 'max-[400px]:hidden')} strokeWidth={1.75} />
            <span className="truncate">{label}</span>
          </button>
        )
      })}
    </div>
  )
}

// the report's top bar scrolls away with the page: the logo, version B's two tabs in the middle (their own row
// on smaller screens), and Share. Once the tabs have scrolled out of view, they float at the top of the screen.
function TopBar({ tabs, tab, setTab, scroller }: { tabs: boolean; tab: Tab; setTab: (t: Tab) => void; scroller: React.RefObject<HTMLElement | null> }) {
  const bar = useRef<HTMLElement>(null)
  const [float, setFloat] = useState(false)
  useEffect(() => {
    const el = bar.current
    if (!el || !tabs) return
    const io = new IntersectionObserver(([e]) => setFloat(!e.isIntersecting), { root: scroller.current })
    io.observe(el)
    return () => io.disconnect()
  }, [tabs, scroller])
  return (
    <>
      <header ref={bar} className="bg-white print:hidden">
        <div className={'mx-auto grid h-[76px] max-w-[2060px] grid-cols-[1fr_auto] items-center gap-4 px-4 sm:px-10 lg:h-[104px] lg:grid-cols-[1fr_auto_1fr]'}>
          <div className="flex items-center">
            <ReportLogo />
          </div>
          {tabs ? (
            <div className="hidden lg:block">
              <IconTabs tab={tab} setTab={setTab} />
            </div>
          ) : (
            <span className="hidden lg:block" />
          )}
          <div className="flex justify-end">
            <ShareMenu />
          </div>
        </div>
        {tabs && (
          <div className="flex px-4 pb-4 sm:px-10 lg:hidden">
            <IconTabs tab={tab} setTab={setTab} full />
          </div>
        )}
      </header>
      {tabs && (
        <div
          aria-hidden={!float}
          inert={!float}
          className={cn(
            'fixed inset-x-3 top-3 z-[1100] flex justify-center transition-[opacity,transform] duration-300 print:hidden lg:inset-x-auto lg:left-1/2 lg:-translate-x-1/2',
            float ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-3 opacity-0',
          )}
        >
          <div className="flex w-full rounded-full bg-white/80 p-1 shadow-[0_10px_30px_rgba(16,24,40,0.14)] backdrop-blur-md lg:w-auto">
            <IconTabs tab={tab} setTab={setTab} full />
          </div>
        </div>
      )}
    </>
  )
}

/** The pill bar's tabs: white thumb on navy, as in the bar's other actions. */
function DarkTabs({ tab, setTab }: { tab: Tab; setTab: (t: Tab) => void }) {
  const i = TABS.findIndex(([k]) => k === tab)
  return (
    <div className="relative grid w-full grid-cols-2 sm:w-max" role="radiogroup" aria-label="Report">
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 rounded-full bg-white transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ width: '50%', transform: `translateX(${i * 100}%)` }}
      />
      {TABS.map(([k, label]) => {
        const Icon = TAB_ICON[k]
        const on = tab === k
        return (
          <button
            key={k}
            role="radio"
            aria-checked={on}
            onClick={() => setTab(k)}
            className={cn(
              'relative z-10 flex h-9 min-w-0 items-center justify-center gap-2 rounded-full px-4 text-[14px] font-medium transition-colors duration-300 sm:px-5',
              on ? 'text-[#1b2a52]' : 'text-white/70 hover:text-white',
            )}
          >
            <Icon className="size-4 shrink-0 max-[400px]:hidden" strokeWidth={1.75} />
            <span className="truncate">{label}</span>
          </button>
        )
      })}
    </div>
  )
}

// the other top bar for version B: one navy pill floating at the top, with the logo, the two tabs in the
// middle and Share. Once the reader scrolls, it draws in to just the tabs.
function PillBar({ tab, setTab, compact }: { tab: Tab; setTab: (t: Tab) => void; compact: boolean }) {
  return (
    <>
      {/* holds the bar's place at the top of the page */}
      <div className="h-[84px] print:hidden lg:h-[104px]" />
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[1100] flex justify-center px-3 print:hidden sm:px-10 lg:top-6">
        <div
          className={cn(
            'pointer-events-auto relative flex h-[52px] items-center rounded-full bg-[#1b2a52] px-2 shadow-[0_12px_32px_-8px_rgba(16,24,40,0.35)] transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
            compact ? 'w-full overflow-hidden sm:w-[396px]' : 'w-full',
          )}
        >
          {/* logo and Share fade out as the bar draws in */}
          <div className={cn('flex w-full items-center justify-between pl-3 transition-opacity duration-300', compact ? 'pointer-events-none opacity-0' : 'opacity-100')} inert={compact}>
            <Link to="/report" aria-label="Revive" className="flex shrink-0">
              <img src={logoWhite} alt="Revive" className="h-7 w-auto" />
            </Link>
            <ShareMenu dark />
          </div>
          {/* the tabs stay centred: in the middle of the full bar, or filling the small one */}
          <div
            className={cn(
              'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 transition-opacity duration-300',
              compact ? 'w-[calc(100%-12px)] opacity-100 sm:w-auto' : 'opacity-0 max-lg:pointer-events-none lg:opacity-100',
            )}
          >
            <DarkTabs tab={tab} setTab={setTab} />
          </div>
        </div>
      </div>
      {/* on small screens the tabs have their own row until the bar draws in */}
      <div className="flex px-4 pb-4 sm:px-10 lg:hidden">
        <IconTabs tab={tab} setTab={setTab} full />
      </div>
    </>
  )
}

// a prototype-only control, kept apart from the product UI: a small dark chip in the bottom corner
function VersionSwitch({ variant, bar, setBar }: { variant: 'a' | 'b'; bar: Bar; setBar: (b: Bar) => void }) {
  const navigate = useNavigate()
  return (
    <div
      className="fixed bottom-4 left-3 z-[1500] flex items-center gap-1 rounded-full bg-[#111827]/80 p-1 text-white shadow-lg backdrop-blur print:hidden lg:bottom-5 lg:left-1/2 lg:-translate-x-1/2"
      role="radiogroup"
      aria-label="Prototype version"
    >
      <span className="hidden pl-2.5 pr-1 text-[11px] font-medium uppercase tracking-[0.08em] text-white/50 lg:inline">Prototype</span>
      {([['a', 'A', '/report'], ['b', 'B', '/report-b']] as const).map(([k, label, to]) => (
        <button
          key={k}
          role="radio"
          aria-checked={variant === k}
          aria-label={`Version ${label}`}
          onClick={() => variant !== k && navigate(to)}
          className={cn('grid h-7 min-w-7 place-items-center rounded-full px-2 text-[12px] font-semibold transition-colors', variant === k ? 'bg-white text-[#111827]' : 'text-white/70 hover:text-white')}
        >
          {label}
        </button>
      ))}
      {variant === 'b' && (
        <>
          <span className="mx-1 h-4 w-px bg-white/20" />
          <span className="hidden pr-1 text-[11px] font-medium uppercase tracking-[0.08em] text-white/50 lg:inline">Bar</span>
          {(['classic', 'pill'] as const).map((k) => (
            <button
              key={k}
              aria-pressed={bar === k}
              onClick={() => setBar(k)}
              className={cn('grid h-7 place-items-center rounded-full px-2.5 text-[12px] font-semibold capitalize transition-colors', bar === k ? 'bg-white text-[#111827]' : 'text-white/70 hover:text-white')}
            >
              {k}
            </button>
          ))}
        </>
      )}
    </div>
  )
}

type Bar = 'classic' | 'pill'
const readBar = (): Bar => {
  try {
    return localStorage.getItem('rp-bar') === 'pill' ? 'pill' : 'classic'
  } catch {
    return 'classic'
  }
}


export default function Report({ variant = 'a', detail }: { variant?: 'a' | 'b'; detail?: 'renovation' | 'land' }) {
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'land' ? 'land' : 'home'
  // a room's improvement plan, opened from a "Condition by area" card, takes over the right column
  const room = (PLAN.some((r) => r.key === params.get('room')) ? params.get('room') : null) as Room | null
  const sections = useMemo<readonly Section[]>(() => (room ? [] : variant === 'b' ? (detail ? [] : tab === 'land' ? SECTIONS_LAND : SECTIONS_HOME) : SECTIONS), [variant, detail, tab, room])
  const [picked, setPicked] = useState<Set<OppKey>>(new Set(['lot', 'adu']))
  const [plan, setPlan] = useState<Plan>({ sell: null, budget: null })
  const [planOpen, setPlanOpen] = useState(false)
  const [active, setActive] = useState<SectionId>('condition')
  const [scrolled, setScrolled] = useState(false)
  const [photos, setPhotos] = useState(false)
  // prototype only: which top bar version B uses, remembered in this browser
  const [bar, setBarState] = useState<Bar>(readBar)
  const setBar = (b: Bar) => {
    setBarState(b)
    try {
      localStorage.setItem('rp-bar', b)
    } catch {
      // private windows can refuse storage; the choice then lasts for this visit only
    }
  }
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
      setScrolled(el.scrollTop > 40)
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
      let cur: SectionId = 'overview'
      for (const { id } of sections) {
        const sec = document.getElementById(id)
        if (sec && sec.getBoundingClientRect().top <= line) cur = id
      }
      setActive(cur)
    }
    spy()
    el.addEventListener('scroll', spy, { passive: true })
    return () => el.removeEventListener('scroll', spy)
  }, [sections])

  // switching tabs keeps the reader's place: past the map, they land at the top of the new tab's analysis
  const setTab = (t: Tab) => {
    if (t === tab) return
    setParams(t === 'land' ? { tab: 'land' } : {}, { replace: true })
    const el = scroller.current
    if (el && el.scrollTop > 400) setTimeout(() => document.getElementById(t === 'land' ? 'land' : 'condition')?.scrollIntoView({ block: 'start' }), 60)
  }
  const go = (id: SectionId) => {
    setActive(id)
    lock.current = window.setTimeout(() => (lock.current = null), 120)
    if (id === 'overview') scroller.current?.scrollTo({ top: 0, behavior: 'smooth' })
    else document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const openRoom = (r: Room) =>
    setParams(
      (p) => {
        p.set('room', r)
        return p
      },
      { replace: !!room },
    )
  const closeRoom = () =>
    setParams((p) => {
      p.delete('room')
      return p
    })
  // leaving a room returns to the condition section it came from
  const lastRoom = useRef(room)
  useEffect(() => {
    if (!room && lastRoom.current) setTimeout(() => document.getElementById('condition')?.scrollIntoView({ block: 'start' }), 60)
    lastRoom.current = room
  }, [room])
  const toggle = (k: OppKey) =>
    setPicked((s) => {
      const n = new Set(s)
      if (n.has(k)) n.delete(k)
      else n.add(k)
      return n
    })

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-white print:block print:h-auto print:overflow-visible font-sans text-[var(--ink)]">
      {room && !detail ? (
        <RoomPlan room={room} open={openRoom} close={closeRoom} />
      ) : (
      <main
        ref={scroller}
        className={cn('min-h-0 min-w-0 flex-1 overflow-y-auto print:overflow-visible', variant === 'b' && !detail && '[&_[id]]:scroll-mt-24')}
      >
        {variant === 'b' && !detail && bar === 'pill' ? (
          <PillBar tab={tab} setTab={setTab} compact={scrolled} />
        ) : (
          <TopBar tabs={variant === 'b' && !detail} tab={tab} setTab={setTab} scroller={scroller} />
        )}
        <div className="px-4 pb-6 pt-4 sm:px-10 lg:px-10 lg:pb-10 lg:pt-2">
        <div className="mx-auto grid max-w-[1980px] grid-cols-1 gap-8 lg:grid-cols-[352px_minmax(0,1fr)] lg:gap-12">
          <LeftSummary selected={selected} active={active} go={go} onPhotos={() => setPhotos(true)} sections={sections} scrolled={scrolled} />
          <div className="flex min-w-0 flex-col gap-16 lg:gap-24">
            {detail ? (
              <>
                <button onClick={() => navigate('/report-b')} className="flex items-center gap-1.5 self-start text-[14px] font-medium text-[var(--blue)] hover:underline">
                  <ArrowLeft className="size-4" /> Back to your report
                </button>
                <section className="@container -mt-8 lg:-mt-16">{detail === 'renovation' ? <ConditionAnalysis /> : <LandPotential />}</section>
                <section className="@container pb-24"><ReadyNote /></section>
              </>
            ) : (
              <>
            <section id="overview" className="@container flex scroll-mt-6 flex-col gap-4">
              {/* each tab opens on the map that fits it: the lot in version B's land tab, the comps everywhere else */}
              {variant === 'b' && tab === 'land' ? (
                <>
                  <LandMap />
                  <BillsBanner />
                </>
              ) : (
                <CompsMap home={HOME} comps={COMPS} onOpen={openComps} />
              )}
              {SHOW_AI_SUMMARY && <AiSummary onAsk={() => setPlanOpen(false)} />}
            </section>
            {variant === 'b' ? (
              tab === 'land' ? (
                <section id="land" className="@container scroll-mt-6">
                  <LandPotential map={false} />
                </section>
              ) : (
                <section id="condition" className="@container scroll-mt-6">
                  <ConditionAnalysis />
                </section>
              )
            ) : (
              <>
                <section id="condition" className="@container scroll-mt-6">
                  <ConditionAnalysis />
                </section>
                <section id="land" className="@container scroll-mt-6">
                  <LandPotential />
                </section>
              </>
            )}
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
            {!(variant === 'b' && tab === 'land') && (
            <section id="equity" className="@container flex scroll-mt-6 flex-col gap-6">
              <div className="flex flex-col gap-1">
                <h2 className="text-[22px] font-medium leading-8">Home finances</h2>
                <p className="text-[14px] leading-5 text-[#5b5f6e]">Understand your home equity and what you could take home if you sell after making strategic improvements.</p>
              </div>
              <HomeFinances />
            </section>
            )}
            <section id="projects" className="@container flex scroll-mt-6 flex-col gap-16 pb-24 lg:gap-24">
              <ProjectsNearYou only={variant === 'b' ? tab : 'all'} />
              <ReadyNote steps={variant === 'b' ? tab : undefined} />
            </section>
              </>
            )}
          </div>
        </div>
        </div>
      </main>
      )}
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
      <ChatHelp />
      <VersionSwitch variant={variant} bar={bar} setBar={setBar} />
    </div>
  )
}

