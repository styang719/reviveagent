import { ArrowLeftRight, ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CompareDialog, type Room } from '@/components/report/CompareDialog'
import { ValueStrip } from '@/components/report/ValueBreakdown'
import { COMPS, HOME, HOME_FACTS } from '@/data/reportHome'
import { cn } from '@/lib/utils'

// Home condition analysis: a renovation score, the home's condition next to the condition that sells best
// nearby, then the same comparison area by area. Sample results from the AI photo analysis.

const SCALE = ['Poor', 'Fair', 'Good', 'Great', 'Excellent'] as const
const SCORE = 82 // renovation score out of 100: how much updates could add to the value

const [front, kitchen, living, bath] = HOME.photos
const dollars = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`
const area = (sqft: string) => parseInt(sqft.replace(/,/g, ''), 10)
// the home's as-is value per ft², and the average for the updated (ARV) homes that sold nearby
const HOME_PER_FT = dollars(3_975_700 / area(HOME_FACTS.sqft))
const ARV_COMPS = COMPS.filter((c) => c.kind === 'arv')
const BEST_PER_FT = dollars(ARV_COMPS.reduce((s, c) => s + (parseFloat(c.price.replace(/[$M]/g, '')) * 1e6) / area(c.sqft), 0) / ARV_COMPS.length)
// what an area needs, from how far it sits below the condition that sells best nearby
const need = (gap: number) => (gap <= 0 ? 'ready' : gap === 1 ? 'refresh' : 'reno')
const NEED = {
  ready: { label: 'Market ready', cls: 'bg-[var(--green)] text-white', dot: 'bg-white' },
  refresh: { label: 'Light refresh', cls: 'bg-white text-[#3e62b6]', dot: 'bg-[#3e62b6]' },
  reno: { label: 'Renovation', cls: 'bg-white text-[#a8641a]', dot: 'bg-[#d08a2e]' },
} as const
const RANK = { Excellent: 4, Good: 3, Fair: 2, Poor: 1 } as const
// the updated homes in the best condition, best first: what each area is compared with
const BEST = COMPS.filter((c) => c.kind === 'arv').sort((a, b) => RANK[b.condition] - RANK[a.condition] || a.distMi - b.distMi).slice(0, 3)
const AREAS: { name: string; room: Room; photo: string; yours: number; best: number; note: string }[] = [
  { name: 'Kitchen', room: 'kitchen', photo: kitchen.src, yours: 2, best: 4, note: 'Original cabinets and laminate counters.' },
  { name: 'Bathrooms', room: 'bath', photo: bath.src, yours: 2, best: 4, note: 'Dated tile, fixtures and vanities.' },
  { name: 'Interiors', room: 'interior', photo: living.src, yours: 3, best: 4, note: 'Hardwood is sound; paint and lighting are worn.' },
  { name: 'Exteriors', room: 'exterior', photo: front.src, yours: 3, best: 3, note: 'Roof and siding are in good shape.' },
]

function Dots({ level, tone, size = 8 }: { level: number; tone: 'navy' | 'teal'; size?: number }) {
  return (
    <span className="flex gap-1" aria-label={`${SCALE[level - 1]}, ${level} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          style={{ width: size, height: size }}
          className={cn('rounded-full', i <= level ? (tone === 'navy' ? 'bg-[#1b2a52]' : 'bg-[var(--green)]') : 'bg-[#e3e7ef]')}
        />
      ))}
    </span>
  )
}

function ScoreRing() {
  const r = 56
  const c = 2 * Math.PI * r
  return (
    <div className="flex w-fit flex-col items-center gap-4 @min-[960px]:flex-row @min-[960px]:gap-6">
      <div className="relative size-[132px]">
        <svg viewBox="0 0 132 132" className="size-full -rotate-90">
          <circle cx="66" cy="66" r={r} fill="none" stroke="#d3ece7" strokeWidth="8" />
          <circle
            cx="66"
            cy="66"
            r={r}
            fill="none"
            stroke="#058071"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - SCORE / 100)}
            className="rp-ring"
            style={{ ['--rp-c' as string]: c }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center pl-2">
          <span className="flex items-start">
            <span className="text-[36px] font-light leading-none tracking-[-0.02em] tabular-nums">{SCORE}</span>
            <span className="ml-0.5 text-[16px] font-light leading-none">%</span>
          </span>
        </div>
      </div>
      <span className="flex flex-col items-center gap-1 @min-[960px]:items-start">
        <span className="text-[15px]">
          <span className="font-semibold">Renovation</span> score
        </span>
        <span className="hidden max-w-[260px] text-[13px] leading-5 text-[#5b5f6e] @min-[960px]:block">How much updating your home could add to its value.</span>
      </span>
    </div>
  )
}

/** A condition as a big light word with its dots set like a unit, a bold title and one line under it. */
function BigCondition({ title, level, tone, text, to, perFt }: { title: string; level: number; tone: 'navy' | 'teal'; text: string; to: string; perFt: string }) {
  return (
    <div className="flex flex-col">
      <span className="flex items-baseline gap-3">
        <span className={cn('text-[26px] font-semibold leading-8 tracking-[-0.01em]', tone === 'navy' ? 'text-[#1b2a52]' : 'text-[var(--green)]')}>{SCALE[level - 1]}</span>
        <span className="h-5 w-px self-center bg-[#d8dadf]" />
        <span className="text-[15px] font-medium tabular-nums text-[var(--ink)]">
          {perFt}
          <span className="ml-0.5 text-[13px] font-normal text-[#8f94a1]">/ft²</span>
        </span>
      </span>
      <span className="mt-2">
        <Dots level={level} tone={tone} size={8} />
      </span>
      <span className="mt-4 text-[15px] font-semibold leading-[22px]">{title}</span>
      <p className="mt-1 max-w-[280px] text-[13px] leading-5 text-[#5b5f6e]">{text}</p>
      <Link to={to} className="group mt-5 flex items-center gap-1.5 self-start text-[14px] font-medium text-[var(--blue)]">
        See comps <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </div>
  )
}

export function ConditionAnalysis() {
  const [open, setOpen] = useState<Room | null>(null)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-[22px] font-medium leading-8">Home condition analysis</h2>
        <p className="text-[14px] leading-5 text-[#5b5f6e]">
          Based on AI analysis of {HOME.photoCount} property photos and 8 comparable home sales nearby.
        </p>
      </div>

      <div className="grid max-w-[1180px] grid-cols-1 items-center gap-10 py-6 @min-[960px]:grid-cols-[minmax(0,1fr)_minmax(300px,380px)] @min-[960px]:gap-x-16">
      <div className="grid grid-cols-1 items-center gap-10 @min-[620px]:grid-cols-[150px_minmax(0,1fr)_minmax(0,1fr)] @min-[620px]:gap-x-10 @min-[960px]:grid-cols-2 @min-[960px]:gap-y-8">
        <div className="@min-[960px]:col-span-2">
          <ScoreRing />
        </div>
        <div>
          <BigCondition title="Your home today" level={2} tone="navy" perFt={HOME_PER_FT} text="Solid bones with dated finishes, mostly in the kitchen and baths." to="/report/comps?tab=asis" />
        </div>
        <div>
          <BigCondition title="Sells best nearby" level={4} tone="teal" perFt={BEST_PER_FT} text="6 of the 8 top sales near you were in Great condition." to="/report/comps?tab=arv" />
        </div>
      </div>
      <ValueStrip />
      </div>

      <div className="flex flex-col gap-4 pt-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h3 className="text-[18px] font-medium leading-7">Condition by area</h3>
            <p className="text-[14px] leading-5 text-[#5b5f6e]">Open an area to compare it with the best-condition homes that sold nearby.</p>
          </div>
          <div className="flex items-center gap-4 text-[12px] text-[#5b5f6e]">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[#1b2a52]" /> Your home
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[var(--green)]" /> Sells best nearby
            </span>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 @min-[480px]:grid-cols-2 @min-[860px]:grid-cols-4">
          {AREAS.map((a) => {
            const gap = a.best - a.yours
            return (
              <button
                key={a.name}
                onClick={() => setOpen(a.room)}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--brand-primary-border-subtle)] bg-white text-left transition-shadow hover:shadow-[0_8px_24px_rgba(16,24,40,0.08)]"
              >
                <div className="relative aspect-[4/3] overflow-hidden">
                  <img src={a.photo} alt={`Your ${a.name.toLowerCase()}`} className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                  <span className={cn('absolute left-3 top-3 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium shadow-sm', NEED[need(gap)].cls)}>
                    <span className={cn('size-1.5 rounded-full', NEED[need(gap)].dot)} />
                    {NEED[need(gap)].label}
                  </span>
                  <span className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-[#1b2a52]/90 px-3 py-1.5 text-[13px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 [@media(hover:none)]:opacity-100">
                    <ArrowLeftRight className="size-3.5" /> Compare
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-2.5 p-4">
                  <span className="text-[16px] font-medium">{a.name}</span>
                  <div className="flex flex-col gap-1.5 text-[13px]">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-[#5b5f6e]">Your home</span>
                      <span className="flex items-center gap-2">
                        <span className="font-medium">{SCALE[a.yours - 1]}</span>
                        <Dots level={a.yours} tone="navy" size={7} />
                      </span>
                    </span>
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-[#5b5f6e]">Sells best</span>
                      <span className="flex items-center gap-2">
                        <span className="font-medium text-[var(--green)]">{SCALE[a.best - 1]}</span>
                        <Dots level={a.best} tone="teal" size={7} />
                      </span>
                    </span>
                  </div>
                  <p className="mt-auto pt-1 text-[13px] leading-5 text-[#8f94a1]">{a.note}</p>
                </div>
              </button>
            )
          })}
        </div>
      </div>
      {open && (
        <CompareDialog
          comps={BEST}
          initialTab={open}
          title={`Compare your ${AREAS.find((a) => a.room === open)!.name.toLowerCase()}`}
          subtitle="Side by side with the best-condition homes that sold nearby."
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  )
}
