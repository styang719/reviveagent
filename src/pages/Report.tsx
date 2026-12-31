import { HouseAdu, HouseExpand, HouseImprove, HouseSplit } from '@/components/report/OppIcons'
import { ArrowLeft, ArrowRight, Ban, Check, ChevronLeft, ChevronRight, Columns2, House, HousePlus, ImagePlus, Images, KeyRound, LandPlot, LayoutGrid, Sofa, TrendingUp, PaintRoller, Sparkles, X } from 'lucide-react'
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CompsMap, Lightbox } from '@/components/property/MapPhotos'
import { CompTile } from '@/components/report/CompTile'
import { cn } from '@/lib/utils'
import { ReportLogo, ShareMenu } from '@/components/report/ReportHeader'
import { ConditionAnalysis } from '@/components/report/ConditionAnalysis'
import { LandPotential } from '@/components/report/LandPotential'
import { LandMap } from '@/components/report/LandMap'
import { HomeFinances } from '@/components/report/HomeFinances'
import { ReadyNote } from '@/components/report/ReadyNote'
import { ChatHelp } from '@/components/report/ChatHelp'
import { ScheduleCallDialog } from '@/components/report/ScheduleCall'
import avatar from '@/assets/avatar-michelle.jpg'
import { AddressPill, DetailsButton, FactsLine } from '@/components/report/PropertyFacts'
import mark from '@/assets/revive-mark.svg'
import lotBefore from '@/assets/report/lot-before.webp'
import lotAfter from '@/assets/report/lot-after.webp'
import aduBefore from '@/assets/report/adu-before.webp'
import aduAfter from '@/assets/report/adu-after.webp'
import renoBefore from '@/assets/report/reno-before.webp'
import renoAfter from '@/assets/report/reno-after.webp'
import { COMPS, HOME, HOME_FACTS, LARGER_COUNT, SIZE_COMPS } from '@/data/reportHome'
import { ALLOWED } from '@/data/scores'
import { PLAN } from '@/data/improvePlan'
import { RoomPlan } from '@/components/report/RoomPlan'
import { AiDefs, RecommendedPlan } from '@/components/report/RecommendedPlan'
import { AduNearbyMap, PropertyOverview } from '@/components/report/PropertyOverview'
import { ExpansionPlan, estimate, financeBase, type Choice, type PlanItem } from '@/data/expansion'
import { ADU_MAX, EXTRA, OPP_NAV, type OppKey as OvOpp, type OvKey } from '@/data/overview'
import { PlanMarks, START, planName, recommend, score, type Goal, type PlanState } from '@/data/recommendedPlan'
import { LotPlan, type LotKind } from '@/components/report/LotPlan'
import { ADDED, COST } from '@/data/renovation'
import { ADU_SIZES, LOT_FT, aduEstimate, splitEstimate } from '@/data/lotPlan'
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
] as const
// the land tab also lists the build guidelines and the build options, which sit inside the land section
type SectionId = (typeof SECTIONS)[number]['id'] | 'guidelines' | 'build'
type Section = { id: SectionId; label: string }
// version B splits the report into two tabs: improving the home, and making the most of the land
const SECTIONS_HOME: Section[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'condition', label: 'Home potential' },
  { id: 'equity', label: 'Home finances' },
]
const SECTIONS_LAND: Section[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'land', label: 'Land potential' },
  { id: 'guidelines', label: 'Build guidelines' },
  { id: 'build', label: 'Customize your build' },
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

/** On short screens, once the section list is open, the value cards and agent card tighten so everything fits. */
function Values({ selected, tight }: { selected: Opp[]; tight?: boolean }) {
  const gain = selected.reduce((s, o) => s + o.value, 0)
  const arv = AS_IS + gain
  return (
    <div className={cn('flex shrink-0 flex-col gap-3', tight && 'lg:[@media(max-height:859px)]:gap-2')}>
      <div className={cn('relative flex flex-col gap-1.5 overflow-hidden rounded-[20px] bg-[linear-gradient(135deg,#14204a_0%,#1f3468_55%,#2c4a8c_100%)] px-5 pb-5 pt-[18px] text-white', tight && 'lg:[@media(max-height:859px)]:gap-1 lg:[@media(max-height:859px)]:py-3')}>
        <span className="pointer-events-none absolute -right-10 -top-14 size-40 rounded-full bg-[#5fd3c3]/15 blur-2xl" />
        <span className="pointer-events-none absolute -bottom-16 -left-8 size-36 rounded-full bg-[#6f8fe0]/20 blur-2xl" />
        <span className="pointer-events-none absolute inset-0 rounded-[20px] ring-1 ring-inset ring-white/10" />
        <span className="relative text-[13px] text-[#aebbdc]">After Renovation Value</span>
        <div className="relative flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span key={arv} className={cn('rp-pop text-[32px] font-medium leading-10 tabular-nums', tight && 'lg:[@media(max-height:859px)]:text-[26px] lg:[@media(max-height:859px)]:leading-8')}>
            {gain > 0 ? fmt(arv) : '—'}
          </span>
          {gain > 0 && <span className="rounded-full bg-[#5fd3c3]/15 px-2 py-0.5 text-[13px] font-medium text-[#7fe3d6]">+{short(gain)}</span>}
        </div>
        <div className="relative">
          {gain > 0 ? <Condition level={4} word="Great" dark /> : <span className="text-[13px] text-[#aebbdc]">Select an opportunity to see this value.</span>}
        </div>
      </div>
      <div className={cn('flex flex-col gap-1.5 rounded-[20px] bg-[#f3f5f9] px-5 pb-5 pt-[18px]', tight && 'lg:[@media(max-height:859px)]:gap-1 lg:[@media(max-height:859px)]:py-3')}>
        <span className="text-[13px] text-[#5b5f6e]">As-is value today</span>
        <span className={cn('text-[32px] font-medium leading-10 tabular-nums', tight && 'lg:[@media(max-height:859px)]:text-[26px] lg:[@media(max-height:859px)]:leading-8')}>{fmt(AS_IS)}</span>
        <Condition level={2} word="Fair" />
      </div>
    </div>
  )
}

/** The land tab's pair: the floor area the lot allows against the home today, each with a bar to the same scale. */
function Sizes({ tight }: { tight?: boolean }) {
  const now = parseInt(HOME_FACTS.sqft.replace(/,/g, ''), 10)
  const T = 'lg:[@media(max-height:859px)]:'
  const card = cn('flex flex-col gap-1.5 px-5 pb-5 pt-[18px]', tight && `${T}gap-1 ${T}py-3`)
  const big = cn('text-[32px] font-medium leading-10 tabular-nums', tight && `${T}text-[26px] ${T}leading-8`)
  const unit = 'text-[16px] font-normal'
  return (
    <div className={cn('flex shrink-0 flex-col gap-3', tight && `${T}gap-2`)}>
      <div className={cn('relative overflow-hidden rounded-[20px] bg-[linear-gradient(135deg,#14204a_0%,#1f3468_55%,#2c4a8c_100%)] text-white', card)}>
        <span className="pointer-events-none absolute -right-10 -top-14 size-40 rounded-full bg-[#5fd3c3]/15 blur-2xl" />
        <span className="pointer-events-none absolute inset-0 rounded-[20px] ring-1 ring-inset ring-white/10" />
        <span className="relative text-[13px] text-[#aebbdc]">Maximum buildable area</span>
        <div className="relative flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className={big}>
            {ALLOWED.toLocaleString('en-US')} <span className={unit}>ft²</span>
          </span>
          <span className="rounded-full bg-[#5fd3c3]/15 px-2 py-0.5 text-[13px] font-medium text-[#7fe3d6]">+{(ALLOWED - now).toLocaleString('en-US')} ft²</span>
        </div>
        <span className="relative text-[14px] leading-5 text-[#c9d3ec]">Potential to expand your living space.</span>
      </div>
      <div className={cn('rounded-[20px] bg-[#f3f5f9]', card)}>
        <span className="text-[13px] text-[#5b5f6e]">Your home today</span>
        <span className={big}>
          {HOME_FACTS.sqft} <span className={unit}>ft²</span>
        </span>
        <span className="text-[14px] leading-5 text-[#5b5f6e]">Existing living space on your property.</span>
      </div>
    </div>
  )
}

/** The agent behind the report: a face, a role and a meeting with her. Questions go to Revive AI, bottom right. */
function AgentCard({ tight, row }: { tight?: boolean; row?: boolean }) {
  const [call, setCall] = useState(false)
  const openPlan = useContext(OpenPlan)
  // row: the face, name and role on one line, the button on its own line under them. On short screens it folds back
  // into one line, with the button beside the name, to save height
  if (row)
    return (
      // with the goal shortcuts above it the panel is taller, so the card folds a step sooner, below 960px
      <div className={cn('flex flex-col gap-4 border-t border-[#e6e9ef] pt-5 lg:[@media(max-height:859px)]:flex-row lg:[@media(max-height:859px)]:items-center lg:[@media(max-height:859px)]:gap-3 lg:[@media(max-height:859px)]:pt-4', INVITE >= 10 && 'lg:[@media(max-height:959px)]:flex-row lg:[@media(max-height:959px)]:items-center lg:[@media(max-height:959px)]:gap-3 lg:[@media(max-height:959px)]:pt-4')}>
        <span className="flex min-w-0 flex-1 items-center gap-3">
          <span className="relative shrink-0">
            <img src={avatar} alt="" className="size-11 rounded-full bg-[#f0f0fb] object-cover object-top lg:[@media(max-height:859px)]:size-10" />
            <span className="absolute bottom-0 right-0 size-2.5 rounded-full border-2 border-white bg-[#22c55e]" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[15px] font-medium leading-5 text-[#1b2a52]">Michelle Phillips</span>
            <span className="truncate text-[13px] leading-5 text-[#5b5f6e]">Real Estate Expert</span>
          </span>
        </span>
        <button
          onClick={() => setCall(true)}
          className={cn('group flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[12px] border border-[#cfd6e3] bg-white px-4 text-[14px] font-medium text-[#1b2a52] transition-colors hover:border-[#1b2a52] hover:bg-[#1b2a52] hover:text-white lg:[@media(max-height:859px)]:h-9 lg:[@media(max-height:859px)]:px-3.5', INVITE >= 10 && 'lg:[@media(max-height:959px)]:h-9 lg:[@media(max-height:959px)]:px-3.5')}
        >
          <House className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          <span className={cn('lg:[@media(max-height:859px)]:hidden', INVITE >= 10 && 'lg:[@media(max-height:959px)]:hidden')}>Discuss your home</span>
          <span className={cn('hidden lg:[@media(max-height:859px)]:inline', INVITE >= 10 && 'lg:[@media(max-height:959px)]:inline')}>Discuss</span>
        </button>
        {INVITE === 9 && openPlan && (
          <button onClick={openPlan} className="group -mt-1.5 flex items-center justify-center gap-1 text-[13.5px] leading-5 text-[#5b5f6e] transition-colors hover:text-[#1b2a52] lg:[@media(max-height:859px)]:hidden">
            or <span className="font-medium text-[#3e62b6] group-hover:text-[#1b2a52]">explore plans for your goals</span>
            <ChevronRight className="size-3.5 text-[#8f94a1] transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
          </button>
        )}
        {call && <ScheduleCallDialog onClose={() => setCall(false)} />}
      </div>
    )
  return (
    <div className={cn('flex flex-col gap-3 rounded-[20px] border border-[var(--brand-primary-border-subtle)] bg-white p-3.5', tight && 'lg:[@media(max-height:859px)]:gap-2.5 lg:[@media(max-height:859px)]:p-3')}>
      <div className="flex items-center gap-3">
        <span className="relative shrink-0">
          <img src={avatar} alt="" className={cn('size-12 rounded-full bg-[#f0f0fb] object-cover object-top', tight && 'lg:[@media(max-height:859px)]:size-10')} />
          <span className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-white bg-[#22c55e]" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[16px] font-medium leading-6 text-[#1b2a52]">Michelle Phillips</span>
          <span className="truncate text-[14px] leading-5 text-[#5b5f6e]">Real Estate Expert</span>
        </span>
      </div>
      <button
        onClick={() => setCall(true)}
        className={cn('h-10 rounded-[12px] border border-[#d5dae5] text-[15px] font-medium text-[#1b2a52] transition-colors hover:bg-[#f6f8fc]', tight && 'lg:[@media(max-height:859px)]:h-9')}
      >
        Discuss my home
      </button>
      {call && <ScheduleCallDialog onClose={() => setCall(false)} />}
    </div>
  )
}

function LeftSummary({ selected, active, go, onPhotos, photoCount = HOME.photoCount, sections, scrolled, land, options }: { selected: Opp[]; active: SectionId; go: (id: SectionId) => void; onPhotos: () => void; photoCount?: number; sections: readonly Section[]; scrolled: boolean; land?: boolean; options?: (tight: boolean) => React.ReactNode }) {
  const thumb = scrolled || !!options
  return (
    // before the reader scrolls, the panel sits below the logo row, so it is that much shorter to keep the agent card in view
    <aside className={cn('flex flex-col gap-5 pb-4 lg:sticky lg:top-6',options && 'lg:gap-4 lg:[@media(max-height:859px)]:gap-3', ' lg:pb-1 lg:[scrollbar-width:none] [&::-webkit-scrollbar]:hidden', options ? 'lg:overflow-hidden' : 'lg:overflow-y-auto', options ? 'lg:top-[124px] lg:h-[calc(100dvh-164px)] lg:[@media(max-height:859px)]:top-[108px] lg:[@media(max-height:859px)]:h-[calc(100dvh-148px)]' : scrolled ? 'lg:h-[calc(100dvh-72px)]' : 'lg:h-[calc(100dvh-140px)]')}>
      {/* once the reader scrolls, the photo becomes a thumbnail beside the address, to make room for the section list;
          with the options in the panel, it starts that way */}
      {options ? (
        // with the options in the panel: just the photo; the address and details live in the top bar on desktop.
        // on screens under 700px tall the photo is cropped wider, so the panel still fits
        <div className="flex flex-col gap-3">
          <div className="relative">
          <button onClick={onPhotos} aria-label={`See all ${photoCount} photos`} className={cn('group relative block aspect-video w-full overflow-hidden rounded-[20px]', OVERVIEW ? 'lg:[@media(max-height:939px)_and_(min-height:860px)]:aspect-[2/1] lg:[@media(max-height:859px)_and_(min-height:700px)]:aspect-[7/2] lg:[@media(max-height:699px)]:aspect-[6/1]' : 'lg:[@media(max-height:859px)_and_(min-height:700px)]:aspect-[2/1] lg:[@media(max-height:699px)]:aspect-[8/3]')}>
            <img src={HOME.photos[0].src} alt={HOME.photos[0].alt} className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
            <span className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-[#25262c8c] px-2.5 py-1 text-[12px] font-medium text-white backdrop-blur-md">
              <Images className="size-3.5" strokeWidth={2} />
              {photoCount} photos
            </span>
          </button>
            {/* add photos sits opposite the photo count, outside the photo button so the two stay separate controls */}
            <label className="absolute bottom-3 left-3 flex cursor-pointer items-center gap-1.5 rounded-full bg-[#25262c8c] px-2.5 py-1 text-[12px] font-medium text-white backdrop-blur-md transition-colors hover:bg-[#25262cb3]">
              <ImagePlus className="size-3.5" strokeWidth={2} />
              Add photos
              <input type="file" accept="image/*" multiple className="sr-only" />
            </label>
          </div>
          <h1 className="sr-only lg:not-sr-only lg:hidden">{HOME.address}</h1>
          <div className="flex min-w-0 flex-col gap-1 lg:hidden">
            <p className="text-[22px] font-medium leading-8" aria-hidden>{HOME.address}</p>
            <p className="text-[14px] leading-5 text-[#5b5f6e]">{HOME_FACTS.city}</p>
            <span className="mt-1">
              <DetailsButton />
            </span>
          </div>
        </div>
      ) : (
        <div className={cn('grid grid-cols-1 gap-3', thumb && 'lg:grid-cols-[72px_minmax(0,1fr)] lg:items-center lg:gap-x-4')}>
          <button
            onClick={onPhotos}
            aria-label={`See all ${HOME.photoCount} photos`}
            className={cn(
              'group relative aspect-video w-full overflow-hidden lg:aspect-auto lg:transition-[height,border-radius] lg:duration-500 lg:ease-out',
              thumb ? 'rounded-[20px] lg:size-[72px] lg:rounded-xl' : 'rounded-[20px] lg:h-[150px]',
            )}
          >
            <img src={HOME.photos[0].src} alt={HOME.photos[0].alt} className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
            <span
              className={cn(
                'absolute bottom-3 right-3 rounded-full bg-[#25262c8c] px-2.5 py-1 text-[12px] font-medium text-white backdrop-blur-md transition-opacity',
                thumb && 'lg:opacity-0',
              )}
            >
              {HOME.photoCount} photos
            </span>
          </button>
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-[22px] font-medium leading-8">{HOME.address}</h1>
            <p className="text-[14px] leading-5 text-[#5b5f6e]">{HOME_FACTS.city}</p>
          </div>
          <div className={cn('flex flex-col gap-2', thumb && 'lg:col-span-2')}>
            <FactsLine />
            <DetailsButton />
          </div>
        </div>
      )}
      <div className={cn(options ? 'mt-2 lg:[@media(max-height:859px)]:mt-0' : 'mt-1', scrolled && !options && 'lg:[@media(max-height:859px)]:mt-0')}>
        {/* the land tab compares sizes; everywhere else the cards show value */}
        {options ? options(scrolled) : land ? <Sizes tight={scrolled} /> : <Values selected={selected} tight={scrolled} />}
      </div>
      <div className="hidden flex-1 lg:block" />
      <AgentCard tight={scrolled} row={!!options} />
      {/* the section list waits below the agent card until the reader scrolls, then opens and pushes the card up */}
      <div
        className={cn(
          '-mt-5 hidden transition-[grid-template-rows] duration-500 ease-out',
          sections.length > 0 && !options && 'lg:grid',
          scrolled ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
      <nav
        inert={!scrolled}
        className={cn(
          'flex min-h-0 flex-col gap-1 overflow-hidden transition-[opacity,transform] duration-500 ease-out',
          scrolled ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0',
        )}
      >
        <span className="mt-5 block border-t border-[var(--brand-primary-border-subtle)] pt-4 lg:[@media(max-height:859px)]:mt-4 lg:[@media(max-height:859px)]:pt-3" />
        {sections.map((s) => (
          <button
            key={s.id}
            onClick={() => go(s.id)}
            className={cn('flex items-center gap-1.5 py-[3px] text-left lg:[@media(max-height:859px)]:py-px text-[14px] leading-5 transition-colors', active === s.id ? 'font-medium text-[var(--ink)]' : 'text-[#8f94a1] hover:text-[var(--ink)]')}
          >
            {active === s.id && <span>→</span>}
            {s.label}
          </button>
        ))}
      </nav>
      </div>
    </aside>
  )
}

/* ---------- right: report ---------- */

function AiSummary({ onAsk }: { onAsk: (q: string) => void }) {
  return (
    <div className="flex flex-col gap-3.5 rounded-[20px] border border-[#6f97f3] bg-white/80 px-6 py-5 backdrop-blur-md">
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
      className={cn('relative h-[340px] cursor-pointer overflow-hidden rounded-[20px] border transition-[border-color,box-shadow]', on ? 'border-[#a9bdf0] shadow-[0_0_0_1px_#a9bdf0]' : 'border-[var(--brand-primary-border-subtle)]')}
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
    <button onClick={onOpen} className="flex h-[340px] flex-col items-center justify-center rounded-[20px] bg-[var(--brand-primary-subtle)] px-7 py-6 text-center transition-colors hover:bg-[#e8edf8]">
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
      <div role="dialog" aria-modal className="relative flex w-full max-w-[520px] flex-col gap-6 rounded-[20px] bg-white p-7 shadow-[0_12px_40px_#0000001f]" onClick={(e) => e.stopPropagation()}>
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
          <button onClick={onClose} className="h-9 rounded-[12px] border border-[#b6b9c3] px-4 text-[14px] font-medium hover:bg-[var(--line-soft)]">
            Cancel
          </button>
          <button onClick={() => onSave(draft)} className="h-9 rounded-[12px] bg-[var(--blue)] px-4 text-[14px] font-medium text-white hover:bg-[var(--blue-hover)]">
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
function TopBar({ tabs, tab, setTab, scroller, head, extra, center, pinned }: { tabs: boolean; tab: Tab; setTab: (t: Tab) => void; scroller: React.RefObject<HTMLElement | null>; head?: (full: boolean) => React.ReactNode; extra?: React.ReactNode; center?: React.ReactNode; pinned?: boolean }) {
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
      {/* pinned: the bar stays at the top, with a divider line under it */}
      <header ref={bar} className={cn('bg-white print:hidden', head && 'sticky top-0 z-[1000] border-b border-[#e6e9f0] bg-white/90 backdrop-blur-md', pinned && 'sticky top-0 z-[1000] border-b border-[#e3e7ef]')}>
        <div className={cn('mx-auto grid h-[76px] max-w-[2060px] grid-cols-[1fr_auto] items-center gap-4 px-4 sm:px-10 lg:h-[104px] lg:grid-cols-[1fr_auto_1fr]', (head || pinned) && 'lg:h-[84px]')}>
          <div className="flex items-center">
            <ReportLogo />
          </div>
          {tabs ? (
            <div className="hidden lg:block">
              <IconTabs tab={tab} setTab={setTab} />
            </div>
          ) : head ? (
            <div className="hidden self-stretch lg:block">{head(false)}</div>
          ) : center ? (
            <div className="hidden lg:block">{center}</div>
          ) : (
            <span className="hidden lg:block" />
          )}
          <div className="flex items-center justify-end gap-3">
            {extra && <span className="hidden lg:block">{extra}</span>}
            <ShareMenu />
          </div>
        </div>
        {head && <div className="flex px-2 sm:px-8 lg:hidden">{head(true)}</div>}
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


/* ---------- version C: the three options as cards that work as tabs ---------- */

type CTab = 'home' | 'adu' | 'split' | 'land'
const ADU_EST = aduEstimate(ADU_SIZES[2], 'standard')
const SPLIT_EST = splitEstimate(0.5, 'sell')
type CardTab = { k: CTab; n: number; icon: typeof House; art: string; title: string; figure: string; label: string; text: string; cost: string; time: string; value: number; valueLabel: string; extra: string }
const CARD_TABS: CardTab[] = [
  { k: 'home', n: 1, icon: PaintRoller, art: renoAfter, title: 'Renovate', figure: `+${short(ADDED)}`, label: 'added value', text: 'Update the kitchen, baths and interiors to match top sales nearby.', cost: short(COST), time: '3–4 months', value: ADDED, valueLabel: 'added value', extra: `For about ${short(COST)} of work` },
  { k: 'adu', n: 2, icon: HousePlus, art: aduAfter, title: 'Add an ADU', figure: `$${ADU_EST.rent.toLocaleString('en-US')}`, label: 'rent a month', text: 'A 2-bedroom backyard home, up to 1,200 ft² on your lot.', cost: short(ADU_EST.cost), time: ADU_EST.months, value: ADU_EST.value, valueLabel: 'added value', extra: `Plus $${ADU_EST.rent.toLocaleString('en-US')} a month in rent` },
  { k: 'split', n: 3, icon: Columns2, art: lotAfter, title: 'Split your lot', figure: `+${short(SPLIT_EST.gain)}`, label: 'net gain', text: 'Two lots under SB 9, with the new one sold as land.', cost: short(SPLIT_EST.cost), time: SPLIT_EST.months, value: SPLIT_EST.gain, valueLabel: 'net gain', extra: `After about ${short(SPLIT_EST.cost)} in costs` },
]
// each preview link is built with one of three card styles, to compare directions
const LOOK = Number(import.meta.env.VITE_CARD_LOOK ?? 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9

type TabProps = { c: CardTab; on: boolean; pick: () => void }
const tabAttrs = (on: boolean, pick: () => void) => ({ role: 'tab', 'aria-selected': on, 'aria-controls': 'option-panel', onClick: pick }) as const

/** 1. Illustration: each option leads with its picture. The chosen one is outlined in navy and marked "Viewing". */
function ArtTab({ c, on, pick }: TabProps) {
  return (
    <button
      {...tabAttrs(on, pick)}
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-[20px] bg-white text-left transition-[box-shadow,transform] duration-300',
        on ? 'shadow-[0_0_0_2px_#1b2a52,0_14px_34px_rgba(27,42,82,0.14)]' : 'shadow-[0_0_0_1px_#e3e7ef] hover:shadow-[0_0_0_1px_#c9d0dc]',
      )}
    >
      <span className={cn('relative flex h-[132px] items-center justify-center overflow-hidden transition-colors duration-300 @min-[640px]:h-[150px]', on ? 'bg-[linear-gradient(160deg,#eef2fb_0%,#e1e8f8_100%)]' : 'bg-[#f6f8fc]')}>
        <img src={c.art} alt="" className={cn('h-[100%] w-auto max-w-none object-contain py-2 transition-[transform,opacity,filter] duration-500', on ? 'scale-100 opacity-100' : 'scale-[0.96] opacity-80 saturate-[0.8] group-hover:scale-100 group-hover:opacity-100')} />
        <span className={cn('absolute right-3 top-3 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium transition-opacity', on ? 'bg-[#1b2a52] text-white opacity-100' : 'opacity-0')}>
          <Check className="size-3.5" strokeWidth={2.5} /> Viewing
        </span>
      </span>
      <span className="flex flex-col gap-1 px-5 pb-5 pt-4">
        <span className="text-[17px] font-medium leading-6 text-[#1b2a52]">{c.title}</span>
        <span className="flex items-baseline gap-1.5">
          <span className="text-[22px] font-medium leading-8 tabular-nums text-[#1b2a52]">{c.figure}</span>
          <span className="text-[14px] text-[#5b5f6e]">{c.label}</span>
        </span>
        <span className="mt-1 hidden text-[14px] leading-5 text-[#5b5f6e] @min-[640px]:block">{c.text}</span>
      </span>
    </button>
  )
}

/** 2. Segmented: the options share one soft band, like a large switch; the chosen one rises as a white card. */
function SegTab({ c, on, pick }: TabProps) {
  const Icon = c.icon
  return (
    <button
      {...tabAttrs(on, pick)}
      className={cn(
        'relative flex flex-col gap-4 rounded-[18px] px-5 py-5 text-left transition-[background-color,box-shadow] duration-300',
        on ? 'bg-white shadow-[0_1px_2px_rgba(27,42,82,0.06),0_10px_28px_rgba(27,42,82,0.12)]' : 'hover:bg-white/60',
      )}
    >
      <span className="flex items-center gap-3">
        <span className={cn('flex size-9 items-center justify-center rounded-full transition-colors duration-300', on ? 'bg-[#1b2a52] text-white' : 'bg-white text-[#5b5f6e] ring-1 ring-inset ring-[#e3e7ef]')}>
          <Icon className="size-[18px]" strokeWidth={1.75} />
        </span>
        <span className={cn('text-[16px] font-medium transition-colors', on ? 'text-[#1b2a52]' : 'text-[#3d4256]')}>{c.title}</span>
      </span>
      <span className="flex flex-col">
        <span className={cn('text-[30px] font-medium leading-9 tracking-[-0.01em] tabular-nums transition-colors', on ? 'text-[#1b2a52]' : 'text-[#5b5f6e]')}>{c.figure}</span>
        <span className="text-[14px] leading-5 text-[#8f94a1]">{c.label}</span>
      </span>
      <span className="hidden text-[14px] leading-5 text-[#5b5f6e] @min-[640px]:block">{c.text}</span>
    </button>
  )
}

/** 3. Proposal: each option reads like a quote, with its number, headline figure, cost and timeline. The chosen one turns navy. */
function ProposalTab({ c, on, pick }: TabProps) {
  return (
    <button
      {...tabAttrs(on, pick)}
      className={cn(
        'relative flex flex-col overflow-hidden rounded-[20px] p-5 text-left transition-[background-color,box-shadow,color] duration-300 @min-[640px]:p-6',
        on ? 'bg-[linear-gradient(145deg,#14204a_0%,#1f3468_60%,#2c4a8c_100%)] text-white shadow-[0_16px_36px_rgba(20,32,74,0.28)]' : 'bg-white text-[#1b2a52] shadow-[0_0_0_1px_#e3e7ef] hover:shadow-[0_0_0_1px_#c9d0dc]',
      )}
    >
      {on && <span aria-hidden className="pointer-events-none absolute -right-12 -top-16 size-44 rounded-full bg-[#5fd3c3]/15 blur-2xl" />}
      <span className="relative flex items-center justify-between">
        <span className={cn('text-[12px] font-medium uppercase tracking-[0.12em]', on ? 'text-[#aebbdc]' : 'text-[#8f94a1]')}>Option {c.n}</span>
        <span className={cn('flex size-6 items-center justify-center rounded-full transition-colors', on ? 'bg-[#5fd3c3] text-[#14204a]' : 'ring-[1.5px] ring-inset ring-[#d5dae5]')}>{on && <Check className="size-3.5" strokeWidth={3} />}</span>
      </span>
      <span className="relative mt-3 text-[18px] font-medium leading-7">{c.title}</span>
      <span className="relative mt-1 flex items-baseline gap-1.5">
        <span className={cn('text-[30px] font-medium leading-10 tracking-[-0.01em] tabular-nums', on ? 'text-white' : 'text-[#1b2a52]')}>{c.figure}</span>
        <span className={cn('text-[14px]', on ? 'text-[#aebbdc]' : 'text-[#5b5f6e]')}>{c.label}</span>
      </span>
      <span className={cn('relative mt-5 grid grid-cols-2 gap-4 border-t pt-4', on ? 'border-white/15' : 'border-[#e3e7ef]')}>
        {[
          ['Cost', c.cost],
          ['Timeline', c.time],
        ].map(([k, v]) => (
          <span key={k} className="flex flex-col">
            <span className={cn('text-[13px]', on ? 'text-[#aebbdc]' : 'text-[#8f94a1]')}>{k}</span>
            <span className="text-[15px] font-medium tabular-nums">{v}</span>
          </span>
        ))}
      </span>
    </button>
  )
}


/** 4. In the header: the options are the report's main navigation, in the top bar that stays pinned while scrolling. */
function HeaderTabs({ tab, setTab, full }: { tab: CTab; setTab: (t: CTab) => void; full?: boolean }) {
  return (
    <div role="tablist" aria-label="Your options" className={cn('flex items-stretch', full ? 'w-full' : 'h-full gap-1')}>
      {CARD_TABS.map((c) => {
        const on = tab === c.k
        const Icon = c.icon
        return (
          <button
            key={c.k}
            {...tabAttrs(on, () => setTab(c.k))}
            className={cn('group relative flex items-center gap-3 px-5 text-left transition-colors', full ? 'h-14 flex-1 justify-center px-2' : 'h-full', on ? 'text-[#1b2a52]' : 'text-[#5b5f6e] hover:text-[#1b2a52]')}
          >
            <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors', on ? 'bg-[#1b2a52] text-white' : 'bg-[#f3f5f9] text-[#5b5f6e] group-hover:bg-[#e9edf4] group-hover:text-[#1b2a52]', full && 'hidden')}>
              <Icon className="size-[18px]" strokeWidth={1.75} />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className={cn('truncate text-[15px] font-medium leading-5', full && 'text-[14px]')}>{c.title}</span>
              {!full && (
                <span className="text-[13px] leading-5 text-[#8f94a1]">
                  <span className={cn('font-medium tabular-nums', on ? 'text-[var(--green)]' : 'text-[#5b5f6e]')}>{c.figure}</span> {c.label}
                </span>
              )}
            </span>
            <span className={cn('absolute inset-x-3 bottom-0 h-[3px] rounded-t-full bg-[#1b2a52] transition-opacity', on ? 'opacity-100' : 'opacity-0')} />
          </button>
        )
      })}
    </div>
  )
}

/** 5. Folder tabs: the options are tabs attached to the framed panel that holds everything they change. */
function FolderTabs({ tab, setTab }: { tab: CTab; setTab: (t: CTab) => void }) {
  return (
    <div role="tablist" aria-label="Your options" className="absolute bottom-full left-0 right-0 flex translate-y-px items-end gap-1.5 px-3 @min-[720px]:right-auto @min-[720px]:px-6">
      {CARD_TABS.map((c) => {
        const on = tab === c.k
        const Icon = c.icon
        return (
          <button
            key={c.k}
            {...tabAttrs(on, () => setTab(c.k))}
            className={cn(
              'group relative flex min-w-0 flex-1 items-center gap-3 rounded-t-[18px] border px-4 text-left transition-[background-color,height] duration-200 @min-[720px]:flex-none @min-[720px]:px-5',
              on ? 'z-10 h-[76px] border-[#dfe3ec] border-b-white bg-white' : 'h-[68px] border-transparent bg-[#f1f3f8] hover:bg-[#e8ebf2]',
            )}
          >
            <span className={cn('hidden size-9 shrink-0 items-center justify-center rounded-xl transition-colors @min-[520px]:flex', on ? 'bg-[#1b2a52] text-white' : 'bg-white text-[#5b5f6e]')}>
              <Icon className="size-[18px]" strokeWidth={1.75} />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className={cn('truncate text-[15px] font-medium leading-5', on ? 'text-[#1b2a52]' : 'text-[#3d4256]')}>{c.title}</span>
              <span className="hidden truncate text-[13px] leading-5 text-[#8f94a1] @min-[720px]:block">
                <span className={cn('font-medium tabular-nums', on ? 'text-[var(--green)]' : 'text-[#5b5f6e]')}>{c.figure}</span> {c.label}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** 6. Pinned switcher: one segmented control whose white thumb slides to the chosen option; it stays pinned above the content. */
function SwitchBand({ tab, setTab }: { tab: CTab; setTab: (t: CTab) => void }) {
  const i = CARD_TABS.findIndex((c) => c.k === tab)
  return (
    <div className="sticky top-0 z-30 -mb-8 bg-white/90 pb-3 pt-3 backdrop-blur-md lg:-mb-16">
      <div role="tablist" aria-label="Your options" className="relative grid grid-cols-3 rounded-[20px] bg-[#f1f3f8] p-1.5 ring-1 ring-inset ring-[#e6e9f0]">
        <span
          aria-hidden
          className="absolute bottom-1.5 left-1.5 top-1.5 rounded-[15px] bg-white shadow-[0_1px_2px_rgba(27,42,82,0.08),0_8px_22px_rgba(27,42,82,0.12)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ width: 'calc((100% - 12px) / 3)', transform: `translateX(${i * 100}%)` }}
        />
        {CARD_TABS.map((c) => {
          const on = tab === c.k
          const Icon = c.icon
          return (
            <button key={c.k} {...tabAttrs(on, () => setTab(c.k))} className="relative z-10 flex min-w-0 items-center justify-center gap-3 rounded-[15px] px-3 py-3 text-left @min-[720px]:justify-start @min-[720px]:px-5">
              <span className={cn('hidden size-10 shrink-0 items-center justify-center rounded-full transition-colors duration-300 @min-[560px]:flex', on ? 'bg-[#1b2a52] text-white' : 'bg-white text-[#5b5f6e]')}>
                <Icon className="size-[18px]" strokeWidth={1.75} />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className={cn('truncate text-[15px] font-medium leading-5 transition-colors', on ? 'text-[#1b2a52]' : 'text-[#5b5f6e]')}>{c.title}</span>
                <span className="hidden truncate text-[13px] leading-5 text-[#8f94a1] @min-[720px]:block">
                  <span className={cn('font-medium tabular-nums', on ? 'text-[var(--green)]' : 'text-[#5b5f6e]')}>{c.figure}</span> {c.label}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}


// the left panel's options: what each one is, the one number that sums it up, and the title its view opens with
const SIDE: Record<CTab, { title: string; figure: string; label: string; head: string; sub: string }> = {
  home: { title: 'Strategic improvements', figure: `+${short(ADDED)}`, label: 'added value', head: 'Strategic improvements', sub: 'Discover how targeted improvements could increase your property’s value.' },
  adu: { title: 'Add an ADU', figure: `Up to ${ADU_SIZES[ADU_SIZES.length - 1].ft.toLocaleString('en-US')} ft²`, label: '', head: LOOK === 7 ? 'Build an ADU' : 'Add an ADU', sub: 'Where a backyard home fits on your lot, what it could cost and what it could earn.' },
  land: { title: 'Build on your land', figure: `${ALLOWED.toLocaleString('en-US')} ft²`, label: 'buildable', head: 'Build on your land', sub: 'See what your lot allows, from a backyard ADU to splitting it in two.' },
  split: { title: 'Split your lot', figure: '2 lots', label: `of about ${(Math.round(LOT_FT / 2 / 25) * 25).toLocaleString('en-US')} ft²`, head: 'Split your lot', sub: 'How your lot could divide in two under SB 9, and what the new lot is worth.' },
}

// version C7's wording for each opportunity: what it is, what its number measures, and the number
const LIST: Record<CTab, { title: string; sub: string; figure: string }> = {
  home: { title: 'Strategic improvements', sub: 'Potential added value', figure: `+$${ADDED.toLocaleString('en-US')}` },
  adu: { title: 'Build an ADU', sub: 'Potential ADU size', figure: `${ADU_SIZES[ADU_SIZES.length - 1].ft.toLocaleString('en-US')} ft²` },
  land: { title: 'Build on your land', sub: 'Maximum buildable area', figure: `${ALLOWED.toLocaleString('en-US')} ft²` },
  split: { title: 'Split your lot', sub: `~${(Math.round(LOT_FT / 2 / 25) * 25).toLocaleString('en-US')} ft² each`, figure: '2 lots' },
}

/** 7. List cards: the opportunity and what its number measures on the left, the number on the right, and a chevron.
 * The chosen one is tinted blue with a blue outline and its number in teal. */
function ListOption({ c, on, pick, soft }: TabProps & { soft?: boolean }) {
  const d = LIST[c.k]
  // on screens under 940px tall, the number moves up beside the title to save height, and the chevron gives way
  return (
    <button
      {...tabAttrs(on, pick)}
      className={cn(
        'group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 rounded-[20px] border py-3 text-left transition-[border-color,background-color] duration-200',
        soft ? 'rounded-[20px] px-6 py-5 lg:[@media(max-height:939px)]:rounded-[20px] lg:[@media(max-height:939px)]:px-5 lg:[@media(max-height:939px)]:py-3' : 'px-5',
        on ? 'border-[#1b2a52] bg-[#1b2a52]' : 'border-[#e3e7ef] bg-white hover:border-[#b9c3d8] hover:bg-[#f8f9fc]',
      )}
    >
      <span className={cn('col-start-1 row-start-1 whitespace-nowrap text-[16px] font-medium leading-6 lg:[@media(max-height:939px)]:text-[15px]', on ? 'text-white' : 'text-[#1b2a52]')}>{d.title}</span>
      <ChevronRight className={cn('col-start-2 row-start-1 size-5 shrink-0 transition-transform group-hover:translate-x-0.5 lg:[@media(max-height:939px)]:hidden', on ? 'text-white' : 'text-[#5b5f6e]')} strokeWidth={2} />
      <span
        className={cn(
          'col-start-1 row-start-2 mt-1 whitespace-nowrap text-[28px] font-medium leading-9 tracking-[-0.01em] tabular-nums lg:[@media(max-height:939px)]:col-start-2 lg:[@media(max-height:939px)]:row-start-2 lg:[@media(max-height:939px)]:self-end lg:[@media(max-height:939px)]:mt-0 lg:[@media(max-height:939px)]:text-[18px] lg:[@media(max-height:939px)]:leading-7',
          on ? 'text-[#7fe3d6]' : 'text-[#1b2a52]',
        )}
      >
        {d.figure}
      </span>
      <span className={cn('col-start-1 row-start-3 whitespace-nowrap text-[14px] leading-5 lg:[@media(max-height:939px)]:row-start-2', on ? 'text-[#aebbdc]' : 'text-[#5b5f6e]')}>{d.sub}</span>
    </button>
  )
}

/** 8. Stacked switch: the options share one soft panel, like a switch on its side. The chosen row rises as a white card. */
function StackOption({ c, on, pick }: TabProps) {
  const d = SIDE[c.k]
  return (
    <button
      {...tabAttrs(on, pick)}
      className={cn(
        'group flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-[background-color,box-shadow] duration-200 lg:[@media(max-height:859px)]:py-2.5',
        on ? 'bg-white shadow-[0_1px_2px_rgba(27,42,82,0.06),0_6px_16px_rgba(27,42,82,0.10)]' : 'hover:bg-white/70',
      )}
    >
      <span className="flex min-w-0 flex-col">
        <span className={cn('text-[15px] font-medium leading-5 transition-colors', on ? 'text-[#1b2a52]' : 'text-[#3d4256]')}>{d.title}</span>
        {d.label && <span className="mt-0.5 truncate text-[13px] leading-4 text-[#8f94a1]">{d.label}</span>}
      </span>
      <span className={cn('whitespace-nowrap text-[22px] font-medium leading-8 tracking-[-0.01em] tabular-nums transition-colors lg:[@media(max-height:859px)]:text-[20px]', on ? 'text-[var(--green)]' : 'text-[#1b2a52]')}>{d.figure}</span>
    </button>
  )
}

/** 9. Accent tiles: the number leads each tile. The chosen tile takes a soft teal tint and a teal bar down its edge. */
function AccentOption({ c, on, pick }: TabProps) {
  const d = SIDE[c.k]
  return (
    <button
      {...tabAttrs(on, pick)}
      className={cn(
        'group relative flex items-center gap-3 overflow-hidden rounded-[20px] border py-3 pl-5 pr-4 text-left transition-[border-color,background-color] duration-200 lg:[@media(max-height:859px)]:py-2',
        on ? 'border-[#a8dcd3] bg-[#eff8f6]' : 'border-[#e3e7ef] bg-white hover:border-[#c9cfdc] hover:bg-[#fafbfd]',
      )}
    >
      <span aria-hidden className={cn('absolute inset-y-0 left-0 w-1 bg-[var(--green)] transition-opacity', on ? 'opacity-100' : 'opacity-0')} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn('whitespace-nowrap text-[24px] font-medium leading-8 tracking-[-0.01em] tabular-nums lg:[@media(max-height:859px)]:text-[22px] lg:[@media(max-height:859px)]:leading-7', on ? 'text-[var(--green)]' : 'text-[#1b2a52]')}>{d.figure}</span>
        <span className="truncate text-[14px] leading-5 text-[#5b5f6e]">
          <span className="font-medium text-[#3d4256]">{d.title}</span>
          {d.label && <span className="text-[#8f94a1]"> · {d.label}</span>}
        </span>
      </span>
      <ChevronRight className={cn('size-5 shrink-0 transition-[transform,color,opacity]', on ? 'text-[var(--green)]' : 'text-[#c9cfdc] group-hover:translate-x-0.5 group-hover:text-[#1b2a52]')} strokeWidth={2} />
    </button>
  )
}

// C7 offers two options: improve the home, or build on the land (the ADU and the lot split together)
const C7_TABS: CardTab[] = [CARD_TABS[0], { ...CARD_TABS[1], k: 'land' }]

/** In the left panel: the options take the place of the summary cards, under a heading that says what they do. */
// which treatment the recommended plan gets under the opportunities (C7 only), picked at build time
const PLAN_LOOK = Number(import.meta.env.VITE_PLAN_LOOK ?? 1)
// a separate preview marks what's in the owner's plan across the report, and the plan card names the plan
const PLAN_MARKS = import.meta.env.VITE_PLAN_MARKS === '1'

/**
 * The recommended plan: what we suggest across the home and the land together. Where it sits is picked at build time:
 * 1: a quiet row under the opportunities. 4: a button in the header beside Share. 5: a button beside the right column's
 * title. 6: a slim text link under the opportunities.
 */
const PlanMark = ({ size = 'size-9' }: { size?: string }) => (
  <span className={cn('grid shrink-0 place-items-center rounded-full', size)} style={{ backgroundImage: AI_GRADIENT }}>
    <Sparkles className="size-[55%] text-white" strokeWidth={1.75} />
  </span>
)

/** The plan as a button that matches Share: white, a grey edge, a small AI mark. */
function PlanPill({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] border border-[#d5dae3] bg-white pl-2 pr-3.5 text-[14px] font-medium text-[#1b2a52] transition-colors hover:bg-[#f6f8fc]"
    >
      <PlanMark size="size-6" />
      Your recommended plan
    </button>
  )
}

function PlanOption({ onClick, flush, small }: { onClick: () => void; flush?: boolean; small?: boolean }) {
  if (PLAN_LOOK === 6)
    return (
      <button onClick={onClick} className="group mt-1 flex items-center gap-2 self-start text-[14px] font-medium text-[#1b2a52]">
        <PlanMark size="size-5" />
        <span className="decoration-[#c3c9d6] underline-offset-4 group-hover:underline">See your recommended plan</span>
        <ArrowRight className="size-4 text-[#5b5f6e] transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
      </button>
    )
  // 1: a quiet row with no box, a step below the cards
  return (
    <button onClick={onClick} className={cn('group -mx-1 flex items-center gap-3 rounded-xl px-1 py-1 text-left', flush ? 'mt-2' : 'mt-4 lg:[@media(max-height:859px)]:mt-2')}>
      <PlanMark size={small ? 'size-8' : 'size-9'} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn('whitespace-nowrap font-medium text-[#1b2a52] decoration-[#c3c9d6] underline-offset-4 group-hover:underline', small ? 'text-[14px] leading-5' : 'text-[15px] leading-5')}>See your recommended plan</span>
        <span className={cn('whitespace-nowrap text-[#5b5f6e]', small ? 'text-[12px] leading-4' : 'text-[13px] leading-5')}>For your home and land, together</span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-[#5b5f6e] transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
    </button>
  )
}

// how the opportunities section is framed in C7, picked at build time: 0 plain, 1 soft panel, 2 navy anchor, 3 editorial index
const OPP_LOOK = Number(import.meta.env.VITE_OPP_LOOK ?? 0)

const Overline = ({ children, dark }: { children: React.ReactNode; dark?: boolean }) => (
  <span className={cn('text-[13px] font-medium leading-5', dark ? 'text-[#7fe3d6]' : 'text-[#8f94a1]')}>{children}</span>
)

/** 1. Quiet overview: no box around the section. It earns its weight from type and space instead: a small overline,
 * a larger title, roomy cards with a hairline edge, and the plan set apart under a rule. */
function PanelOptions({ tab, setTab, onPlan }: { tab: CTab; setTab: (t: CTab) => void; onPlan?: () => void }) {
  return (
    // roomy on taller screens; on screens under 860px tall it tightens so the panel still fits
    <div className="mt-3 flex flex-col gap-5 lg:[@media(max-height:939px)]:mt-1 lg:[@media(max-height:859px)]:mt-0 lg:[@media(max-height:859px)]:gap-2.5">
      <div className="flex flex-col gap-1.5 lg:[@media(max-height:859px)]:gap-0.5">
        <Overline>Your property’s potential</Overline>
        <h2 className="whitespace-nowrap text-[20px] font-medium leading-7 tracking-[-0.01em] text-[#1b2a52] lg:[@media(max-height:859px)]:text-[18px] lg:[@media(max-height:859px)]:leading-6">Explore property opportunities</h2>
      </div>
      <div role="tablist" aria-orientation="vertical" aria-label="Your options" className="flex flex-col gap-3 lg:[@media(max-height:859px)]:gap-2">
        {C7_TABS.map((c) => (
          <ListOption key={c.k} c={c} on={tab === c.k} pick={() => setTab(c.k)} soft />
        ))}
      </div>
      {onPlan && <PlanInvite onClick={onPlan} />}
    </div>
  )
}

/** The recommended plan as its own kind of card: a pale wash of the AI colours with a thin gradient edge, so it draws
 * the eye without reading as a third option beside the two white-and-navy cards above. */
const PlanSummary = createContext<PlanState | null>(null)
/** opens the plan page; read by the agent card when the strategy link sits under it (INVITE 9) */
const OpenPlan = createContext<(() => void) | null>(null)
/** opens the plan page set to a goal; read by the goal shortcuts under the opportunity tiles (INVITE 10–12) */
const OpenGoal = createContext<((g: Goal) => void) | null>(null)
const GOALS: { g: Goal; label: string; short: string; icon: typeof TrendingUp }[] = [
  { g: 'sell', label: 'Maximize value', short: 'Sell', icon: TrendingUp },
  { g: 'rent', label: 'Rental income', short: 'Rent', icon: KeyRound },
  { g: 'live', label: 'Better living', short: 'Live', icon: Sofa },
]
/** The goal shortcuts: the three goals from "What matters most to you?", one tap from the panel.
 *  10 pills under a small heading, 11 three square buttons with the icon over the word, 12 a list in one box. */
function GoalShortcuts() {
  const onGoal = useContext(OpenGoal)
  if (!onGoal) return null
  const head = <span className="px-1 text-[13px] font-medium leading-5 text-[#8f94a1]">Plan around your goal</span>
  if (INVITE === 11)
    return (
      <div className="mt-2 flex flex-col gap-2.5 lg:[@media(max-height:859px)]:mt-0">
        {head}
        <div className="grid grid-cols-3 gap-2">
          {GOALS.map((r) => (
            <button key={r.g} onClick={() => onGoal(r.g)} className="group flex flex-col items-center gap-1.5 rounded-[12px] border border-[#e3e7ef] bg-white py-3 text-[13.5px] font-medium text-[#1b2a52] transition-colors hover:border-[#1b2a52] hover:bg-[#1b2a52] hover:text-white">
              <r.icon className="size-[18px] text-[#3e62b6] transition-colors group-hover:text-white" strokeWidth={1.75} aria-hidden />
              {r.short}
            </button>
          ))}
        </div>
      </div>
    )
  if (INVITE === 12)
    return (
      <div className="mt-1 flex flex-col gap-2 lg:[@media(max-height:859px)]:mt-0">
        {head}
        <div className="flex flex-col divide-y divide-[#eef0f4] overflow-hidden rounded-[20px] border border-[#e3e7ef] bg-white">
          {GOALS.map((r) => (
            <button key={r.g} onClick={() => onGoal(r.g)} className="group flex h-10 items-center gap-3 px-[11px] text-left text-[14.5px] font-medium text-[#1b2a52] transition-colors hover:bg-[#f6f8fb] lg:[@media(max-height:859px)]:h-10">
              <r.icon className="size-[18px] shrink-0 text-[#3e62b6]" strokeWidth={1.75} aria-hidden />
              <span className="flex-1">{r.label}</span>
              <ChevronRight className="size-4 text-[#a3a8b4] transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
            </button>
          ))}
        </div>
      </div>
    )
  return (
    <div className="mt-2 flex flex-col gap-2.5 lg:[@media(max-height:859px)]:mt-0">
      {head}
      <div className="flex flex-wrap gap-2">
        {GOALS.map((r) => (
          <button key={r.g} onClick={() => onGoal(r.g)} className="group flex h-10 items-center gap-2 rounded-full bg-white pl-3.5 pr-4 text-[14px] font-medium text-[#1b2a52] ring-1 ring-[#dfe5f2] transition-colors hover:bg-[#1b2a52] hover:text-white hover:ring-[#1b2a52]">
            <r.icon className="size-4 text-[#3e62b6] transition-colors group-hover:text-white" strokeWidth={1.75} aria-hidden />
            {r.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/** How the strategy invite under the opportunity tiles looks, picked at build time while we compare: 1 a full-width tile
 *  in the tiles' own style, so it reads as the last of the set; 2 a white row with a navy round button; 3 a pale blue
 *  row with a patch of the goal section's grid. 0 keeps the ghost link. */
const INVITE = Number(import.meta.env.VITE_INVITE ?? 0)
function PlanInvite({ onClick }: { onClick: () => void }) {
  const plan = useContext(PlanSummary)
  const sc = plan && score(plan.mix, plan.goal)
  const title = plan && sc ? planName(plan.mix) : 'Find your strategy'
  const sub = plan && sc ? <><span className="font-medium text-[var(--green)]">×{sc.roi.toFixed(2)}</span> return · {short(sc.cost)} investment</> : 'Plans tailored to your goals'
  if (INVITE === 1)
    return (
      <button onClick={onClick} className={cn('group relative mt-1 flex flex-col rounded-[20px] border px-2.5 py-3.5 text-left transition-colors duration-200 lg:[@media(max-height:859px)]:mt-0 lg:[@media(max-height:859px)]:p-3', TILE_OFF)}>
        <ChevronRight className="absolute top-4 right-2.5 size-4 text-[#a3a8b4] transition-colors duration-200 group-hover:text-white/70 lg:[@media(max-height:859px)]:top-3.5" strokeWidth={2} />
        <span className="pr-5 text-[13px] font-medium leading-5 text-[#7a7f8e] transition-colors group-hover:text-[#aebbdc]">{plan && sc ? 'Your plan' : 'Not sure where to start?'}</span>
        <span className="mt-1.5 truncate text-[17px] font-medium leading-6 text-[#1b2a52] transition-colors group-hover:text-white">{title}</span>
        <span className="text-[12px] leading-4 text-[#7a7f8e] tabular-nums transition-colors group-hover:text-[#aebbdc]">{sub}</span>
      </button>
    )
  if (INVITE === 2)
    return (
      <button onClick={onClick} className="group flex items-center gap-3 rounded-[20px] border border-[#e3e7ef] bg-white py-3 pl-4 pr-3 text-left transition-colors hover:border-[#1b2a52]">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[15px] font-medium leading-6 text-[#1b2a52]">{title}</span>
          <span className="truncate text-[13px] leading-5 text-[#5b5f6e] tabular-nums lg:[@media(max-height:699px)]:hidden">{sub}</span>
        </span>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#1b2a52] text-white transition-colors group-hover:bg-[#24386b]">
          <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
        </span>
      </button>
    )
  // 4–6 build on 2: text lines up with the tiles' text, and the button is quieter or squarer
  if (INVITE === 4)
    return (
      <button onClick={onClick} className="group mt-1 flex items-center gap-3 rounded-[20px] border border-[#e3e7ef] bg-white py-3 pl-[11px] pr-3 text-left transition-colors hover:border-[#1b2a52] lg:[@media(max-height:859px)]:mt-0">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[15px] font-medium leading-6 text-[#1b2a52]">{title}</span>
          <span className="truncate text-[13px] leading-5 text-[#5b5f6e] tabular-nums lg:[@media(max-height:699px)]:hidden">{sub}</span>
        </span>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#eef2fa] text-[#1b2a52] transition-colors group-hover:bg-[#1b2a52] group-hover:text-white">
          <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
        </span>
      </button>
    )
  if (INVITE === 5)
    return (
      <button onClick={onClick} className="group mt-1 flex items-center gap-3 rounded-[20px] border border-[#e3e7ef] bg-white py-3.5 pl-[11px] pr-3 text-left transition-colors hover:border-[#1b2a52] lg:[@media(max-height:859px)]:mt-0">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[13px] font-medium leading-5 text-[#7a7f8e]">{plan && sc ? 'Your plan' : 'Not sure where to start?'}</span>
          <span className="truncate text-[15px] font-medium leading-6 text-[#1b2a52]">{title}</span>
          <span className="truncate text-[13px] leading-5 text-[#5b5f6e] tabular-nums lg:[@media(max-height:699px)]:hidden">{sub}</span>
        </span>
        <span className="grid size-8 shrink-0 place-items-center self-center rounded-full bg-[#1b2a52] text-white">
          <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
        </span>
      </button>
    )
  if (INVITE === 6)
    return (
      <button onClick={onClick} className="group mt-1 flex items-center gap-3 rounded-[20px] border border-[#e3e7ef] bg-white py-3 pl-[11px] pr-3 text-left transition-colors hover:border-[#1b2a52] lg:[@media(max-height:859px)]:mt-0">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[15px] font-medium leading-6 text-[#1b2a52]">{title}</span>
          <span className="truncate text-[13px] leading-5 text-[#5b5f6e] tabular-nums lg:[@media(max-height:699px)]:hidden">{sub}</span>
        </span>
        <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[#1b2a52] text-white transition-colors group-hover:bg-[#24386b]">
          <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
        </span>
      </button>
    )
  if (INVITE === 3)
    return (
      <button onClick={onClick} className="group relative isolate flex items-center gap-3 overflow-hidden rounded-[20px] bg-[#eef2fa] py-3.5 pl-4 pr-3.5 text-left transition-colors hover:bg-[#e6ecf8]">
        <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[size:22px_22px] bg-[position:right_top] [background-image:linear-gradient(to_right,rgba(62,98,182,0.12)_1px,transparent_1px),linear-gradient(to_bottom,rgba(62,98,182,0.12)_1px,transparent_1px)] [mask-image:radial-gradient(45%_100%_at_100%_0%,black_0%,transparent_100%)]" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[15px] font-medium leading-6 text-[#1b2a52]">{title}</span>
          <span className="truncate text-[13px] leading-5 text-[#5b5f6e] tabular-nums lg:[@media(max-height:699px)]:hidden">{sub}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-[#3e62b6] transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
      </button>
    )
  return (
    <button
      onClick={onClick}
      className="group mt-1 flex flex-col items-start px-1 py-2 text-left lg:[@media(max-height:859px)]:mt-0 lg:[@media(max-height:859px)]:py-1"
    >
      <span className="flex min-w-0 flex-col">
        {plan && sc ? (
          <>
            <span className="text-[12px] leading-4 text-[#5b5f6e] lg:[@media(max-height:859px)]:hidden">Your plan</span>
            <span className="flex items-center gap-1.5 text-[15px] font-medium leading-6 text-[#3e62b6] group-hover:text-[#1b2a52]">
              <span className="truncate">{planName(plan.mix)}</span>
              <ChevronRight className="size-4 shrink-0 text-[#8f94a1] transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
            </span>
            <span className="whitespace-nowrap text-[13px] leading-5 text-[#5b5f6e] tabular-nums lg:[@media(max-height:699px)]:hidden">
              <span className="font-medium text-[var(--green)]">×{sc.roi.toFixed(2)}</span> return · {short(sc.cost)} investment
            </span>
          </>
        ) : (
          <>
            <span className="flex items-center gap-1.5 whitespace-nowrap text-[15px] font-medium leading-6 text-[#3e62b6] transition-colors group-hover:text-[#1b2a52]">
              Find your strategy
              <ChevronRight className="size-4 shrink-0 text-[#3e62b6] transition-[color,transform] group-hover:text-[#1b2a52] group-hover:translate-x-0.5" strokeWidth={2} />
            </span>
            <span className="mt-0.5 whitespace-nowrap text-[13.5px] leading-5 text-[#5b5f6e] lg:[@media(max-height:699px)]:hidden">Combine opportunities to fit your goals.</span>
          </>
        )}
      </span>
    </button>
  )
}

/** 2. Navy anchor: the section is one deep navy card with a faint teal glow, the anchor of the panel; options are rows inside it. */
function NavyOptions({ tab, setTab, onPlan }: { tab: CTab; setTab: (t: CTab) => void; onPlan?: () => void }) {
  return (
    <div
      className="flex flex-col gap-1.5 rounded-[20px] bg-[#1b2a52] p-1.5 text-white"
      style={{ backgroundImage: 'radial-gradient(120% 70% at 100% 0%, rgba(127,227,214,0.16), transparent 60%)' }}
    >
      <div className="flex flex-col gap-1 px-3.5 pb-1.5 pt-3 lg:[@media(max-height:859px)]:pt-2">
        <Overline dark>Your property’s potential</Overline>
        <h2 className="text-[18px] font-medium leading-6 text-white">Explore property opportunities</h2>
      </div>
      <div role="tablist" aria-orientation="vertical" aria-label="Your options" className="flex flex-col gap-1">
        {C7_TABS.map((c) => {
          const on = tab === c.k
          const d = LIST[c.k]
          return (
            <button
              key={c.k}
              {...tabAttrs(on, () => setTab(c.k))}
              className={cn(
                'group flex items-center gap-3 rounded-[20px] px-3.5 py-3 text-left transition-colors duration-200 lg:[@media(max-height:859px)]:py-2',
                on ? 'bg-white/[0.09] ring-1 ring-inset ring-white/15' : 'hover:bg-white/[0.05]',
              )}
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={cn('whitespace-nowrap text-[15px] font-medium leading-5', on ? 'text-white' : 'text-white/80')}>{d.title}</span>
                <span className="mt-0.5 text-[13px] leading-5 text-[#aebbdc]">{d.sub}</span>
              </span>
              <span className={cn('whitespace-nowrap text-[20px] font-medium leading-7 tracking-[-0.01em] tabular-nums', on ? 'text-[#7fe3d6]' : 'text-white/85')}>{d.figure}</span>
            </button>
          )
        })}
      </div>
      {onPlan && (
        <button onClick={onPlan} className="group mx-3.5 mb-2 mt-0.5 flex items-center gap-3 border-t border-white/10 pt-2.5 text-left">
          <PlanMark size="size-8" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="whitespace-nowrap text-[14px] font-medium leading-5 text-white decoration-white/40 underline-offset-4 group-hover:underline">See your recommended plan</span>
            <span className="whitespace-nowrap text-[12px] leading-4 text-[#aebbdc]">For your home and land, together</span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-white/70 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
        </button>
      )}
    </div>
  )
}

/** 3. Editorial index: no boxes. A small overline and a larger title, then the options as numbered rows between hairlines,
 * like the contents page of a report. The chosen row gets a navy bar and a teal number. */
function IndexOptions({ tab, setTab, onPlan }: { tab: CTab; setTab: (t: CTab) => void; onPlan?: () => void }) {
  return (
    <div className="flex flex-col gap-3 lg:[@media(max-height:859px)]:gap-2">
      <div className="flex flex-col gap-1">
        <Overline>Your property’s potential</Overline>
        <h2 className="text-[20px] font-medium leading-7 tracking-[-0.01em] text-[#1b2a52]">Explore property opportunities</h2>
      </div>
      <div role="tablist" aria-orientation="vertical" aria-label="Your options" className="flex flex-col divide-y divide-[#e3e7ef] border-y border-[#e3e7ef]">
        {C7_TABS.map((c, i) => {
          const on = tab === c.k
          const d = LIST[c.k]
          return (
            <button
              key={c.k}
              {...tabAttrs(on, () => setTab(c.k))}
              className="group relative grid grid-cols-[22px_minmax(0,1fr)_auto] items-center gap-x-2 py-4 pl-4 text-left transition-colors lg:[@media(max-height:859px)]:py-3"
            >
              <span aria-hidden className={cn('absolute inset-y-3 left-0 w-[3px] rounded-full bg-[#1b2a52] transition-opacity', on ? 'opacity-100' : 'opacity-0')} />
              <span className={cn('self-start pt-0.5 text-[12px] font-medium tabular-nums', on ? 'text-[#1b2a52]' : 'text-[#8f94a1]')}>0{i + 1}</span>
              <span className="flex min-w-0 flex-col">
                <span className={cn('whitespace-nowrap text-[15px] leading-5 transition-colors', on ? 'font-semibold text-[#1b2a52]' : 'font-medium text-[#3d4256] group-hover:text-[#1b2a52]')}>{d.title}</span>
                <span className="mt-0.5 text-[13px] leading-5 text-[#5b5f6e]">{d.sub}</span>
              </span>
              <span className={cn('whitespace-nowrap text-[20px] font-medium leading-7 tracking-[-0.01em] tabular-nums transition-colors', on ? 'text-[var(--green)]' : 'text-[#1b2a52]')}>{d.figure}</span>
            </button>
          )
        })}
      </div>
      {onPlan && <PlanOption onClick={onPlan} flush />}
    </div>
  )
}

// the overview build: the report opens on a property overview, and the four opportunities sit under it in the panel
const OVERVIEW = import.meta.env.VITE_OVERVIEW === '1'

/** One page in the panel: its name and, for an opportunity, the one number that sums it up. The open page fills navy. */
function NavRow({ on, pick, title, metric, icon: Icon, sub }: { on: boolean; pick: () => void; title: string; metric?: string; icon?: typeof House; sub?: boolean }) {
  return (
    <button
      onClick={pick}
      aria-current={on ? 'page' : undefined}
      className={cn(
        'relative flex items-center gap-3 rounded-xl px-3.5 text-left transition-colors duration-200',
        sub ? 'py-2' : 'py-3 lg:[@media(max-height:859px)]:py-2.5 lg:[@media(max-height:699px)]:py-2',
        on ? 'bg-[#eef1f7] text-[#1b2a52]' : 'text-[#3d4357] hover:bg-[#f6f8fc] hover:text-[#1b2a52]',
      )}
    >
      {Icon && <Icon className={cn('size-[18px] shrink-0', on ? 'text-[#1b2a52]' : 'text-[#8f94a1]')} strokeWidth={1.75} />}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn('truncate text-[15px] leading-6', on ? 'font-semibold' : 'font-medium')}>{title}</span>
        {metric && <span className="truncate text-[13px] leading-5 tabular-nums text-[#5b5f6e]">{metric}</span>}
      </span>
    </button>
  )
}

/** The report's pages as one flat list: the overview, then the four opportunities, each with its icon. */
const NAV_ICONS = { improve: HouseImprove, expand: HouseExpand, adu: HouseAdu, split: HouseSplit } as const
function OverviewNav({ page, go, onPlan }: { page: OvKey; go: (k: OvKey) => void; onPlan: () => void }) {
  return (
    <div className="mt-1 flex flex-col gap-5 lg:[@media(max-height:859px)]:mt-0 lg:[@media(max-height:859px)]:gap-3 lg:[@media(max-height:699px)]:gap-2">
      <nav aria-label="Report pages" className="flex flex-col gap-1">
        <NavRow on={page === 'overview'} pick={() => go('overview')} title="Property overview" icon={LayoutGrid} />
        {OPP_NAV.map((o) => (
          <NavRow key={o.k} on={page === o.k} pick={() => go(o.k)} title={o.title} icon={NAV_ICONS[o.k]} />
        ))}
      </nav>
      {INVITE < 7 && <PlanInvite onClick={onPlan} />}
      {INVITE >= 10 && <GoalShortcuts />}
    </div>
  )
}

/** Three looks for the page switcher, each on its own link (0 is the plain list above):
 *  1 tiles (the default): the opportunities as four number tiles, like a property scorecard
 *  2 tabs: the switcher leaves the panel and runs as tabs across the top of the content
 *  3 steps: the report as five numbered parts, with the parts already read ticked */
const OVNAV = Number(import.meta.env.VITE_OVNAV ?? 1)
const SHORT: Record<OvOpp, { t: string; v: string; sub: string; line: string }> = {
  improve: { t: 'Improve home', v: OPP_NAV[0].metric.split(' ')[0], sub: 'Est. added value', line: `${OPP_NAV[0].metric.split(' ')[0]} est. value` },
  expand: { t: 'Expand home', v: `+${EXTRA.toLocaleString('en-US')} ft²`, sub: 'More room to live', line: `+${EXTRA.toLocaleString('en-US')} ft² of space` },
  adu: { t: 'Add an ADU', v: `${ADU_MAX.toLocaleString('en-US')} ft²`, sub: 'Space to live or rent', line: `Up to ${ADU_MAX.toLocaleString('en-US')} ft²` },
  split: { t: 'Split your lot', v: '2 lots', sub: 'Build another home', line: 'Into 2 lots' },
}
// why an opportunity can't be done on a home, in a few words. Every opportunity is open to this home; a preview can mark
// some closed with ?ineligible=split,adu to show how such a tile reads
const WHY_NOT: Record<OvOpp, string> = { improve: 'Already fully updated', expand: 'At the zoning limit', adu: 'No room on the lot', split: 'Lot too small to split' }
const INELIGIBLE = new Set((typeof window === 'undefined' ? '' : (new URLSearchParams(window.location.search).get('ineligible') ?? '')).split(',').filter((k): k is OvOpp => k in WHY_NOT))
const PAGES: { k: OvKey; title: string }[] = [{ k: 'overview', title: 'Property overview' }, ...OPP_NAV.map((o) => ({ k: o.k, title: o.title }))]

/** How the overview sits with the tiles, each on its own link:
 *  1 a wide tile built like the others: icon, label, one number
 *  2 one scorecard: the overview and the four opportunities as cells of a single card
 *  3 no overview tile: a heading over the tiles, and a back link to the overview from each opportunity */
const OVTOP = Number(import.meta.env.VITE_OVTOP ?? 3)
const TILE_ON = 'border-[#1b2a52] bg-[#1b2a52]'
const TILE_OFF = 'border-transparent bg-[#f0f3fa] hover:border-[#1b2a52] hover:bg-[#1b2a52]'
// an opportunity the home can't do: a paler tile that only deepens a little on hover
const TILE_SHUT = 'border-[#e8ebf1] bg-[#f8f9fb] hover:bg-[#f0f2f6]'

function TileBody({ k, on }: { k: OvKey; on: boolean }) {
  const Icon = k === 'overview' ? LayoutGrid : NAV_ICONS[k]
  const t = k === 'overview' ? 'Property overview' : SHORT[k].t
  const v = k === 'overview' ? `$${AS_IS.toLocaleString('en-US')}` : SHORT[k].v
  if (k !== 'overview' && INELIGIBLE.has(k))
    // one this home can't do: the same tile, quieter, with the reason in place of the figure; it still opens its page,
    // which explains why
    return (
      <>
        <span className="flex w-full min-w-0 flex-col gap-1">
          <span className={cn('text-[16px] font-medium leading-5 tracking-[-0.01em]', on ? 'text-white' : 'text-[#8f94a1] transition-colors group-hover:text-[#5b5f6e]')}>{t}</span>
          <span className={cn('flex items-center gap-1.5 text-[13px] leading-5', on ? 'text-[#aebbdc]' : 'text-[#8f94a1]')}>
            <Ban aria-hidden className="size-3.5 shrink-0" strokeWidth={2} />
            Not eligible
          </span>
          <span className={cn('text-[12px] leading-4', on ? 'text-[#aebbdc]' : 'text-[#a3a8b4]')}>{WHY_NOT[k]}</span>
        </span>
        <ArrowRight aria-hidden className={cn('size-[18px] shrink-0 transition-transform duration-200 group-hover:translate-x-0.5', on ? 'text-[#aebbdc]' : 'text-[#a3a8b4]')} strokeWidth={1.75} />
      </>
    )
  if (k !== 'overview')
    // an opportunity: its name as the headline, and the one figure that matters in small type under it
    return (
      <>
        <span className="flex w-full min-w-0 flex-col gap-1">
          <span className={cn('text-[16px] font-medium leading-5 tracking-[-0.01em]', on ? 'text-white' : 'text-[#1b2a52] transition-colors group-hover:text-white')}>{t}</span>
          <span className={cn('truncate text-[13px] leading-5 tabular-nums', on ? 'text-[#aebbdc]' : 'text-[#5b5f6e] transition-colors group-hover:text-[#aebbdc]')}>{SHORT[k].line}</span>
        </span>
        <ArrowRight aria-hidden className={cn('size-[18px] shrink-0 transition-[color,transform] duration-200 group-hover:translate-x-0.5', on ? 'text-[#aebbdc]' : 'text-[#3e62b6] group-hover:text-white')} strokeWidth={1.75} />
      </>
    )
  // the overview tile: icon, label and the home's value
  return (
    <>
      <Icon className={cn('size-5 shrink-0', on ? 'text-[#aebbdc]' : 'text-[#8f94a1] transition-colors group-hover:text-[#aebbdc]')} strokeWidth={1.75} />
      {/* an arrow in the corner says the tile opens a page */}
      {!on && (
        <ChevronRight
          className="absolute top-4 right-2.5 size-4 text-[#a3a8b4] lg:[@media(max-height:859px)]:top-3.5 transition-colors duration-200 group-hover:text-white/70"
          strokeWidth={2}
        />
      )}
      <span className="flex w-full min-w-0 flex-col">
        <span className={cn('truncate pr-5 text-[13px] font-medium leading-5', on ? 'text-[#aebbdc]' : 'text-[#7a7f8e] transition-colors group-hover:text-[#aebbdc]')}>{t}</span>
        <span className={cn('truncate text-[22px] font-medium leading-7 tracking-[-0.02em] tabular-nums', on ? 'text-white' : 'text-[#1b2a52] transition-colors group-hover:text-white')}>{v}</span>
      </span>
    </>
  )
}

function TileNav({ page, go, onPlan }: { page: OvKey; go: (k: OvKey) => void; onPlan: () => void }) {
  const ov = page === 'overview'
  const tile = (k: OvKey, cls: string, onCls: string, offCls: string) => (
    <button
      key={k}
      onClick={() => go(k)}
      aria-current={page === k ? 'page' : undefined}
      aria-label={k === 'overview' ? 'Property overview' : `${OPP_NAV.find((o) => o.k === k)!.title}: ${OPP_NAV.find((o) => o.k === k)!.metric}`}
      className={cn('group relative text-left transition-colors duration-200', cls, page === k ? onCls : offCls)}
    >
      <TileBody k={k} on={page === k} />
    </button>
  )
  const stack = 'flex flex-col items-start gap-3 px-2.5 py-3.5 lg:[@media(max-height:859px)]:gap-1 lg:[@media(max-height:859px)]:p-3'
  const wide = 'flex items-center gap-3 px-3.5 py-3 lg:[@media(max-height:859px)]:py-2'
  // an opportunity tile: a little taller than wide-and-short, name and figure at the top, a small arrow at the foot that
  // says it opens a page
  const opp = 'flex min-h-[128px] flex-col justify-between gap-3 p-4 lg:[@media(max-height:859px)]:min-h-[108px] lg:[@media(max-height:859px)]:p-3'
  return (
    <div className="mt-1 flex flex-col gap-5 lg:[@media(max-height:859px)]:mt-0 lg:[@media(max-height:859px)]:gap-3 lg:[@media(max-height:699px)]:gap-2">
      <nav aria-label="Report pages" className="flex flex-col gap-2.5 lg:[@media(max-height:859px)]:gap-2">
        {OVTOP === 2 ? (
          // one card; the open cell tints and its icon fills navy
          <div className="overflow-hidden rounded-[20px] border border-[#e3e7ef]">
            {tile('overview', cn(wide, 'w-full border-b border-[#e3e7ef]'), 'bg-[#f2f4f9]', 'hover:bg-[#fafbfd]')}
            <div className="grid grid-cols-2">
              {OPP_NAV.map((o, n) => tile(o.k, cn(stack, n % 2 === 0 && 'border-r border-[#e3e7ef]', n < 2 && 'border-b border-[#e3e7ef]'), 'bg-[#f2f4f9]', 'hover:bg-[#fafbfd]'))}
            </div>
          </div>
        ) : (
          <>
            {OVTOP === 3 ? (
              ov ? (
                <span className="flex items-center justify-between">
                  <span className="flex h-9 items-center text-[16px] font-medium text-[#1b2a52] lg:[@media(max-height:859px)]:h-8">Your opportunities</span>
                  {INVITE === 7 && onPlan && (
                    <button onClick={onPlan} className="group flex items-center gap-1 text-[13px] font-medium leading-5 text-[#3e62b6] transition-colors hover:text-[#1b2a52]">
                      Compare plans
                      <ChevronRight className="size-3.5 text-[#8f94a1] transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
                    </button>
                  )}
                </span>
              ) : (
                // a plain back link: an arrow and the page it goes back to, no fill
                <button onClick={() => go('overview')} className="group -ml-0.5 flex h-9 items-center gap-2.5 self-start text-[16px] font-medium text-[#1b2a52] lg:[@media(max-height:859px)]:h-8">
                  <ChevronLeft className="size-4 text-[#8f94a1] transition-transform group-hover:-translate-x-0.5" strokeWidth={2} />
                  Property overview
                </button>
              )
            ) : (
              tile('overview', cn(wide, 'rounded-[20px] border'), TILE_ON, TILE_OFF)
            )}
            <div className="grid grid-cols-2 gap-2.5 lg:[@media(max-height:859px)]:gap-2">
              {OPP_NAV.map((o) => tile(o.k, cn(OVTOP === 3 ? opp : stack, 'rounded-[20px] border'), TILE_ON, INELIGIBLE.has(o.k) ? TILE_SHUT : TILE_OFF))}
            </div>
          </>
        )}
      </nav>
      {INVITE < 7 && <PlanInvite onClick={onPlan} />}
      {INVITE >= 10 && <GoalShortcuts />}
    </div>
  )
}

/** Tabs across the top of the content: each page's short name with its one number under it. */
function PageTabs({ page, go }: { page: OvKey; go: (k: OvKey) => void }) {
  return (
    <nav aria-label="Report pages" className="-mb-8 -mt-2 overflow-x-auto [scrollbar-width:none] lg:-mb-14 [&::-webkit-scrollbar]:hidden">
      <div className="flex min-w-max border-b border-[#e3e7ef]">
        {PAGES.map((p) => {
          const on = page === p.k
          const Icon = p.k === 'overview' ? LayoutGrid : NAV_ICONS[p.k]
          return (
            <button
              key={p.k}
              onClick={() => go(p.k)}
              aria-current={on ? 'page' : undefined}
              className={cn(
                'group relative flex flex-1 items-start gap-2.5 px-4 pb-3.5 pt-1 text-left transition-colors first:pl-0',
                on ? 'text-[#1b2a52]' : 'text-[#5b5f6e] hover:text-[#1b2a52]',
              )}
            >
              <Icon className={cn('mt-[3px] size-[18px] shrink-0', on ? 'text-[#1b2a52]' : 'text-[#8f94a1] group-hover:text-[#5b5f6e]')} strokeWidth={1.75} />
              <span className="flex flex-col">
                <span className={cn('whitespace-nowrap text-[15px] leading-6', on ? 'font-semibold' : 'font-medium')}>{p.k === 'overview' ? 'Overview' : SHORT[p.k].t}</span>
                <span className="whitespace-nowrap text-[13px] leading-5 tabular-nums text-[#8f94a1]">{p.k === 'overview' ? 'Your property' : SHORT[p.k].v}</span>
              </span>
              <span className={cn('absolute inset-x-0 -bottom-px h-[2px] rounded-full transition-colors group-first:left-0', on ? 'bg-[#1b2a52]' : 'bg-transparent group-hover:bg-[#d5dae4]')} />
            </button>
          )
        })}
      </div>
    </nav>
  )
}

/** The panel with no switcher in it: just the plan, so the photo, plan and agent breathe. */
function TabsPanel({ onPlan }: { onPlan: () => void }) {
  return (
    <div className="mt-1 lg:[@media(max-height:859px)]:mt-0">
      <PlanInvite onClick={onPlan} />
    </div>
  )
}

/** The report as five numbered parts on a thin line. The open part fills navy; parts already read get a tick. */
function StepNav({ page, go, onPlan }: { page: OvKey; go: (k: OvKey) => void; onPlan: () => void }) {
  const [seen, setSeen] = useState<Set<OvKey>>(() => new Set([page]))
  if (!seen.has(page)) setSeen(new Set(seen).add(page))
  const at = PAGES.findIndex((p) => p.k === page)
  return (
    <div className="mt-1 flex flex-col gap-5 lg:[@media(max-height:859px)]:mt-0 lg:[@media(max-height:859px)]:gap-3 lg:[@media(max-height:699px)]:gap-2">
      <nav aria-label="Report pages" className="flex flex-col gap-2 lg:[@media(max-height:859px)]:gap-1">
        <div className="flex items-baseline justify-between px-1">
          <Overline>Your report</Overline>
          <span className="text-[13px] tabular-nums text-[#8f94a1]">
            Part {at + 1} of {PAGES.length}
          </span>
        </div>
        <ol className="relative flex flex-col">
          <span aria-hidden className="absolute bottom-6 left-[19px] top-6 w-px bg-[#d5dae4]" />
          {PAGES.map((p, i) => {
            const on = page === p.k
            const done = !on && seen.has(p.k)
            return (
              <li key={p.k} className="relative">
                <button
                  onClick={() => go(p.k)}
                  aria-current={on ? 'page' : undefined}
                  className="group flex w-full items-center gap-3.5 rounded-xl px-1 py-2.5 text-left lg:[@media(max-height:859px)]:py-1.5 lg:[@media(max-height:699px)]:py-1"
                >
                  <span
                    className={cn(
                      'grid size-8 shrink-0 place-items-center rounded-full border text-[13px] font-semibold tabular-nums transition-colors',
                      on ? 'border-[#1b2a52] bg-[#1b2a52] text-white' : done ? 'border-[#bfe0db] bg-[#eaf5f3] text-[var(--green)]' : 'border-[#d5dae4] bg-white text-[#5b5f6e] group-hover:border-[#8f94a1]',
                    )}
                  >
                    {done ? <Check className="size-4" strokeWidth={2.25} /> : i + 1}
                  </span>
                  <span className={cn('text-[15px] leading-6 transition-colors', on ? 'font-semibold text-[#1b2a52]' : 'font-medium text-[#3d4357] group-hover:text-[#1b2a52]')}>{p.title}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </nav>
      {INVITE < 7 && <PlanInvite onClick={onPlan} />}
      {INVITE >= 10 && <GoalShortcuts />}
    </div>
  )
}

/** Steps only: the end of each part hands the reader to the next one. */
function NextPart({ page, go }: { page: OvKey; go: (k: OvKey) => void }) {
  const at = PAGES.findIndex((p) => p.k === page)
  const next = PAGES[at + 1]
  if (!next) return null
  return (
    <button
      onClick={() => go(next.k)}
      className="group -mt-12 mb-16 flex items-center gap-4 self-stretch rounded-[20px] border border-[#e3e7ef] px-6 py-5 text-left transition-colors hover:border-[#c9cfdb] hover:bg-[#fafbfd] lg:-mt-32"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-full border border-[#d5dae4] text-[14px] font-semibold tabular-nums text-[#5b5f6e]">{at + 2}</span>
      <span className="flex flex-1 flex-col">
        <span className="text-[13px] leading-5 text-[#8f94a1]">Next part</span>
        <span className="text-[18px] font-medium leading-7 text-[#1b2a52]">{next.title}</span>
      </span>
      <ArrowRight className="size-5 shrink-0 text-[#1b2a52] transition-transform group-hover:translate-x-0.5" />
    </button>
  )
}

function LeftOptions({ tab, setTab, onPlan }: { tab: CTab; setTab: (t: CTab) => void; tight?: boolean; onPlan?: () => void }) {
  if (LOOK === 7 && OPP_LOOK === 1) return <PanelOptions tab={tab} setTab={setTab} onPlan={onPlan} />
  if (LOOK === 7 && OPP_LOOK === 2) return <NavyOptions tab={tab} setTab={setTab} onPlan={onPlan} />
  if (LOOK === 7 && OPP_LOOK === 3) return <IndexOptions tab={tab} setTab={setTab} onPlan={onPlan} />
  const Option = LOOK === 8 ? StackOption : LOOK === 9 ? AccentOption : ListOption
  return (
    <div className={cn('flex flex-col', LOOK === 7 ? 'gap-4 lg:[@media(max-height:859px)]:gap-3' : 'gap-3 lg:[@media(max-height:859px)]:gap-2.5')}>
      <div className="flex flex-col">
        <h2 className={cn('font-medium text-[#1b2a52]', LOOK === 7 ? 'text-[17px] leading-6' : 'text-[20px] leading-8')}>{LOOK === 7 ? 'Explore property opportunities' : 'Explore your options'}</h2>
        {LOOK !== 7 && <p className="mt-0.5 text-[14px] leading-5 text-[#5b5f6e] lg:[@media(max-height:859px)]:hidden">Choose one to see it on the right.</p>}
      </div>
      <div role="tablist" aria-orientation="vertical" aria-label="Your options" className={cn('flex flex-col', LOOK === 8 ? 'gap-1 rounded-[20px] bg-[#f1f3f8] p-1.5' : LOOK === 7 ? 'gap-3 lg:[@media(max-height:859px)]:gap-2' : 'gap-2 lg:[@media(max-height:859px)]:gap-1.5')}>
        {(LOOK === 7 ? C7_TABS : CARD_TABS).map((c) => (
          <Option key={c.k} c={c} on={tab === c.k} pick={() => setTab(c.k)} />
        ))}
      </div>
      {onPlan && (PLAN_LOOK <= 1 || PLAN_LOOK === 6) && <PlanOption onClick={onPlan} />}
    </div>
  )
}

/** The right column's title for the chosen option, matching its card on the left, so the change on the right reads as the card's doing. */
function OptionHead({ tab, action, over }: { tab: CTab; action?: React.ReactNode; over?: { head: string; sub: string } }) {
  const d = over ?? SIDE[tab]
  return (
    <div className="-mb-10 flex items-end justify-between gap-6 lg:-mb-16">
      <div key={d.head} className="rp-pop flex flex-col gap-1 [transform-origin:0_0]">
        <h2 className="text-[26px] font-medium leading-9 text-[#1b2a52]">{d.head}</h2>
        <p className="text-[15px] leading-6 text-[#5b5f6e]">{d.sub}</p>
      </div>
      {action && <span className="hidden pb-0.5 lg:block">{action}</span>}
    </div>
  )
}


/** Version C's tabs: the three ways to add value, as cards above the map. */
function CardTabs({ tab, setTab }: { tab: CTab; setTab: (t: CTab) => void }) {
  const Tab = LOOK === 2 ? SegTab : LOOK === 3 ? ProposalTab : ArtTab
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-[22px] font-medium leading-8">Your options</h2>
        <p className="text-[14px] leading-5 text-[#5b5f6e]">Three ways to add value to this home. Choose one to see its analysis.</p>
      </div>
      <div
        role="tablist"
        aria-label="Your options"
        className={cn('grid grid-cols-1 @min-[640px]:grid-cols-3', LOOK === 2 ? 'gap-1 rounded-[20px] bg-[#f3f5f9] p-1.5' : 'gap-3 @min-[640px]:gap-4')}
      >
        {CARD_TABS.map((c) => (
          <Tab key={c.k} c={c} on={tab === c.k} pick={() => setTab(c.k)} />
        ))}
      </div>
    </div>
  )
}

export default function Report({ variant = 'a', detail }: { variant?: 'a' | 'b' | 'c'; detail?: 'renovation' | 'land' }) {
  const [params, setParams] = useSearchParams()
  const ptab = params.get('tab')
  const page: OvKey = OVERVIEW ? (ptab === 'improve' || ptab === 'expand' || ptab === 'adu' || ptab === 'split' ? ptab : ptab === 'land' ? 'expand' : 'overview') : 'overview'
  const ctab: CTab = OVERVIEW ? (page === 'improve' ? 'home' : 'land') : LOOK === 7 ? (ptab === 'land' || ptab === 'adu' || ptab === 'split' ? 'land' : 'home') : ptab === 'adu' ? 'adu' : ptab === 'split' ? 'split' : 'home'
  const tab: Tab = variant === 'c' ? (ctab === 'home' ? 'home' : 'land') : params.get('tab') === 'land' ? 'land' : 'home'
  // versions B and C split the report by what the reader chose; A shows it all on one page
  const tabbed = variant !== 'a'
  const look = variant === 'c' && !detail ? LOOK : 0
  // a room's improvement plan, opened from a "Condition by area" card, takes over the right column
  const room = (PLAN.some((r) => r.key === params.get('room')) ? params.get('room') : null) as Room | null
  // the land plan (ADU or lot split), opened from a "What can you build" card, takes over the page the same way
  const lot = (['adu', 'split', 'rules'].includes(params.get('lot') ?? '') ? params.get('lot') : null) as LotKind | null
  const sections = useMemo<readonly Section[]>(() => (room || lot ? [] : tabbed ? (detail ? [] : tab === 'land' ? SECTIONS_LAND : SECTIONS_HOME) : SECTIONS), [tabbed, detail, tab, room, lot])
  const [picked, setPicked] = useState<Set<OppKey>>(new Set(['lot', 'adu']))
  const [plan, setPlan] = useState<Plan>({ sell: null, budget: null })
  const [planOpen, setPlanOpen] = useState(false)
  const [planState, setPlanState] = useState<PlanState>(START)
  // the expand page's plan: the additions picked in its calculator, which its Home finances sells
  const [expItems, setExpItems] = useState<PlanItem[]>([])
  const expansion = useMemo(
    () => ({
      items: expItems,
      add: (c: Choice) => setExpItems((xs) => [...xs, { ...c, ...estimate(c), id: Date.now() }]),
      remove: (id: number) => setExpItems((xs) => xs.filter((x) => x.id !== id)),
      replace: setExpItems,
    }),
    [expItems],
  )
  const [active, setActive] = useState<SectionId>('condition')
  const [scrolled, setScrolled] = useState(false)
  const [photos, setPhotos] = useState<false | number>(false)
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
  // the recommended plan is a page of its own in the same frame: the report stays the record, the plan is what to do
  const planView = LOOK === 7 && variant === 'c' && params.get('plan') === '1'
  const openPlan = () => setParams((p) => (p.set('plan', '1'), p))
  // a goal chosen on the overview opens the plan on that route
  const openGoal = (g: Goal) => {
    setPlanState((s) => ({ goal: g, when: s.when, mix: recommend(g, s.when) }))
    openPlan()
  }
  const closePlan = () =>
    setParams((p) => {
      p.delete('plan')
      return p
    })
  // "See in your report" leaves the plan for the section that holds the evidence
  const planToReport = (where: 'condition' | 'land') => {
    setParams(OVERVIEW ? { tab: where === 'land' ? 'expand' : 'improve' } : where === 'land' ? { tab: 'land' } : {})
    setTimeout(() => document.getElementById(where)?.scrollIntoView({ block: 'start' }), 80)
  }
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
  }, [planView])
  const setCTab = (t: CTab) => {
    if (t === ctab) return
    setParams(t === 'home' ? {} : { tab: t }, { replace: true })
    const el = scroller.current
    if (el && el.scrollTop > 300) el.scrollTo({ top: 0, behavior: 'smooth' })
  }
  // the overview build's pages: each opens at the top
  const setPage = (k: OvKey) => {
    if (k !== page) setParams(k === 'overview' ? {} : { tab: k })
    scroller.current?.scrollTo({ top: 0 })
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
  const openLot = (k: LotKind) =>
    setParams(
      (p) => {
        p.set('lot', k)
        return p
      },
      { replace: !!lot },
    )
  const closeLot = () =>
    setParams((p) => {
      p.delete('lot')
      return p
    })
  const lastLot = useRef(lot)
  useEffect(() => {
    if (!lot && lastLot.current) setTimeout(() => document.getElementById('land')?.scrollIntoView({ block: 'start' }), 60)
    lastLot.current = lot
  }, [lot])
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
    <ExpansionPlan.Provider value={expansion}>
    <PlanMarks.Provider value={PLAN_MARKS && look === 7 ? planState.mix : null}>
    <PlanSummary.Provider value={PLAN_MARKS && look === 7 ? planState : null}>
    <OpenPlan.Provider value={openPlan}>
    <OpenGoal.Provider value={openGoal}>
    {PLAN_MARKS && <AiDefs />}
    <div className="flex h-dvh flex-col overflow-hidden bg-white print:block print:h-auto print:overflow-visible font-sans text-[var(--ink)]">
      {lot ? (
        <LotPlan kind={lot} open={openLot} close={closeLot} />
      ) : room && !detail ? (
        <RoomPlan room={room} open={openRoom} close={closeRoom} />
      ) : planView ? (
        <RecommendedPlan state={planState} setState={setPlanState} onBack={closePlan} toReport={planToReport} />
      ) : (
      <main
        ref={scroller}
        className={cn('min-h-0 min-w-0 flex-1 overflow-y-auto print:overflow-visible', ((variant === 'b' && !detail) || look === 6) && '[&_[id]]:scroll-mt-24', look === 4 && '[&_[id]]:scroll-mt-28', look === 7 && '[&_[id]]:scroll-mt-32')}
      >
        <TopBar tabs={variant === 'b' && !detail} tab={tab} setTab={setTab} scroller={scroller} head={look === 4 ? (full) => <HeaderTabs tab={ctab} setTab={setCTab} full={full} /> : undefined} extra={look === 7 && PLAN_LOOK === 4 ? <PlanPill onClick={openPlan} /> : undefined} center={look === 7 ? <AddressPill /> : undefined} pinned={look === 7} />
        <div className={cn('px-4 pb-6 pt-4 sm:px-10 lg:px-10 lg:pb-10 lg:pt-2', look === 7 && 'pt-6 lg:pt-10 lg:[@media(max-height:859px)]:pt-6')}>
        <div className={cn('mx-auto grid max-w-[1980px] grid-cols-1 gap-8 lg:grid-cols-[352px_minmax(0,1fr)] lg:gap-12', LOOK === 7 && variant === 'c' && 'lg:grid-cols-[320px_minmax(0,1fr)] xl:gap-16')}>
          <LeftSummary selected={selected} active={active} go={go} onPhotos={() => setPhotos(0)} sections={sections} scrolled={scrolled} land={(tabbed && tab === 'land') || detail === 'land'} options={look >= 7 ? (tight) => OVERVIEW ? (OVNAV === 1 ? <TileNav page={page} go={setPage} onPlan={openPlan} /> : OVNAV === 2 ? <TabsPanel onPlan={openPlan} /> : OVNAV === 3 ? <StepNav page={page} go={setPage} onPlan={openPlan} /> : <OverviewNav page={page} go={setPage} onPlan={openPlan} />) : (
                  <LeftOptions
                    tab={ctab}
                    setTab={setCTab}
                    tight={tight}
                    onPlan={LOOK === 7 ? openPlan : undefined}
                  />
                ) : undefined} />
          <div className={cn('@container relative flex min-w-0 flex-col gap-16 lg:gap-24', look === 5 && 'mt-[76px] rounded-[20px] border border-[#dfe3ec] bg-white p-5 shadow-[0_1px_2px_rgba(27,42,82,0.04)] @min-[720px]:p-8')}>
            {look === 5 && <FolderTabs tab={ctab} setTab={setCTab} />}
            {OVERVIEW && OVNAV === 2 && <PageTabs page={page} go={setPage} />}
            {look >= 7 && !OVERVIEW && <OptionHead tab={ctab} over={OVERVIEW ? OPP_NAV.find((o) => o.k === page) : undefined} action={look === 7 && PLAN_LOOK === 5 ? <PlanPill onClick={openPlan} /> : undefined} />}
            {look === 6 && <SwitchBand tab={ctab} setTab={setCTab} />}
            {look === 7 && OVERVIEW && page === 'overview' ? (
              // the closing block keeps the overview's own section rhythm, not the page's wider gap
              <div className="flex flex-col gap-14 lg:[@media(max-height:859px)]:gap-10">
                <PropertyOverview open={setPage} onPlan={openPlan} onGoal={openGoal} />
                <section className="@container pb-24 lg:pb-1"><ReadyNote overview /></section>
              </div>
            ) : detail ? (
              <>
                <button onClick={() => navigate('/report-b')} className="flex items-center gap-1.5 self-start text-[14px] font-medium text-[var(--blue)] hover:underline">
                  <ArrowLeft className="size-4" /> Back to your report
                </button>
                <section className="@container -mt-8 lg:-mt-16">{detail === 'renovation' ? <ConditionAnalysis /> : <LandPotential />}</section>
                <section className="@container pb-24 lg:pb-1"><ReadyNote /></section>
              </>
            ) : (
              <>
            <section id="overview" className={cn('@container flex scroll-mt-6 flex-col', variant === 'c' ? 'gap-6' : 'gap-4')}>
              {/* each tab opens on the map that fits it: the lot in version B's land tab, the comps everywhere else */}
              {look >= 1 && look <= 3 && <CardTabs tab={ctab} setTab={setCTab} />}
              {/* the expand page uses the comps map, each sale tagged with its size instead of its price */}
              {tabbed && tab === 'land' && !(OVERVIEW && (page === 'expand' || page === 'adu')) ? (
                <LandMap key={`${ctab}-${page}`} />
              ) : OVERVIEW && page === 'adu' ? (
                // the ADU page: the home page map on its ADU finding, homes nearby that added an ADU
                <AduNearbyMap />
              ) : OVERVIEW && page === 'expand' ? (
                <CompsMap
                  home={HOME}
                  comps={SIZE_COMPS}
                  onOpen={openComps}
                  legend={
                    <>
                      <span className="flex items-center gap-1.5">
                        <span className="size-2.5 rounded-full bg-[var(--green)]" /> Larger homes ({LARGER_COUNT})
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="size-2.5 rounded-full bg-[#8f94a1]" /> Similar or smaller ({SIZE_COMPS.length - LARGER_COUNT})
                      </span>
                    </>
                  }
                />
              ) : (
                <CompsMap home={HOME} comps={COMPS} onOpen={openComps} />
              )}
              {SHOW_AI_SUMMARY && <AiSummary onAsk={() => setPlanOpen(false)} />}
            </section>
            {tabbed ? (
              tab === 'land' ? (
                <section id="land" className="@container -mt-6 scroll-mt-6 lg:-mt-12">
                  <LandPotential map={false} head={OVERVIEW ? OPP_NAV.find((o) => o.k === page) : undefined} focus={OVERVIEW ? (page === 'adu' || page === 'split' ? page : undefined) : variant === 'c' && (ctab === 'adu' || ctab === 'split') ? ctab : undefined} />
                </section>
              ) : (
                <section id="condition" className="@container -mt-6 scroll-mt-6 lg:-mt-12">
                  <ConditionAnalysis values={look >= 7} head={OVERVIEW ? OPP_NAV.find((o) => o.k === page) : undefined} />
                </section>
              )
            ) : (
              <>
                <section id="condition" className="@container -mt-6 scroll-mt-6 lg:-mt-12">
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
            {/* the expand page ends on what Revive does for you, set under its calculator, not on Home finances */}
            {!(tabbed && tab === 'land') && !(OVERVIEW && page === 'expand') && (
            <section id="equity" className="@container flex scroll-mt-6 flex-col gap-6">
              <div className="flex flex-col gap-1">
                <h2 className="text-[20px] font-medium leading-7">{OVERVIEW && page === 'improve' ? 'What your improvements could be worth' : 'Home finances'}</h2>
                {/* the improve page's heading stands alone */}
                {!(OVERVIEW && page === 'improve') && (
                  <p className="text-[14px] leading-5 text-[#5b5f6e]">
                    {OVERVIEW && page === 'expand' ? 'What you could take home with your expansion plan, depending on what matters most to you.' : 'Compare what you could take home, depending on what matters most to you.'}
                  </p>
                )}
              </div>
              {OVERVIEW && page === 'expand' ? (
                expItems.length ? (
                  <HomeFinances base={financeBase(expItems)} />
                ) : (
                  // nothing to sell with yet: point back up to the calculator
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-[#e3e7ef] bg-white px-6 py-6 @min-[560px]:px-8">
                    <span className="flex flex-col gap-1">
                      <span className="text-[16px] font-medium text-[#1b2a52]">Add an expansion to your plan</span>
                      <span className="text-[14px] text-[#5b5f6e]">Your sale price, costs and what you could take home will show here.</span>
                    </span>
                    <a href="#build" className="flex h-10 items-center rounded-[12px] border border-[#d5dae3] bg-white px-4 text-[14px] font-medium text-[#1b2a52] transition-colors hover:border-[#1b2a52]">
                      Plan your expansion
                    </a>
                  </div>
                )
              ) : (
                <HomeFinances />
              )}
            </section>
            )}
            <section id="projects" className="@container flex scroll-mt-6 flex-col gap-16 pb-24 lg:gap-24">
              <ReadyNote steps={OVERVIEW && page === 'expand' ? 'expand' : tabbed ? tab : undefined} />
            </section>
              </>
            )}
            {OVERVIEW && OVNAV === 3 && <NextPart page={page} go={setPage} />}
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
      {photos !== false && <Lightbox photos={HOME.photos} start={photos} onClose={() => setPhotos(false)} />}
      <ChatHelp raised={planView} />
    </div>
    </OpenGoal.Provider>
    </OpenPlan.Provider>
    </PlanSummary.Provider>
    </PlanMarks.Provider>
    </ExpansionPlan.Provider>
  )
}

