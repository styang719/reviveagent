import { HOME } from '@/data/reportHome'
import { cn } from '@/lib/utils'

// Home condition analysis: a renovation score, the home's condition next to the condition that sells best
// nearby, then the same comparison area by area. Sample results from the AI photo analysis.

const SCALE = ['Poor', 'Fair', 'Good', 'Great', 'Excellent'] as const
const SCORE = 82 // renovation score out of 100: how much updates could add to the value

const [front, kitchen, living, bath] = HOME.photos
const AREAS = [
  { name: 'Kitchen', photo: kitchen.src, yours: 2, best: 4, note: 'Original cabinets and laminate counters.' },
  { name: 'Bathrooms', photo: bath.src, yours: 2, best: 4, note: 'Dated tile, fixtures and vanities.' },
  { name: 'Interior and floors', photo: living.src, yours: 3, best: 4, note: 'Hardwood is sound; paint and lighting are worn.' },
  { name: 'Exterior and roof', photo: front.src, yours: 3, best: 3, note: 'Roof and siding are in good shape.' },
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
  const r = 58
  const c = 2 * Math.PI * r
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <div className="relative size-[148px]">
        <svg viewBox="0 0 148 148" className="size-full -rotate-90">
          <defs>
            <linearGradient id="rp-score" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3e62b6" />
              <stop offset="100%" stopColor="#058071" />
            </linearGradient>
          </defs>
          <circle cx="74" cy="74" r={r} fill="none" stroke="#eef1f6" strokeWidth="10" />
          <circle
            cx="74"
            cy="74"
            r={r}
            fill="none"
            stroke="url(#rp-score)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - SCORE / 100)}
            className="rp-ring"
            style={{ ['--rp-c' as string]: c }}
          />
        </svg>
        <div className="absolute inset-0 flex items-baseline justify-center pt-[50px]">
          <span className="text-[40px] font-medium leading-none tabular-nums">{SCORE}</span>
          <span className="ml-0.5 text-[14px] text-[#8f94a1]">/100</span>
        </div>
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="text-[15px] font-medium">Renovation score</span>
        <span className="text-[13px] leading-5 text-[#5b5f6e]">High upside from updates</span>
      </div>
    </div>
  )
}

function BigCondition({ eyebrow, level, tone, text }: { eyebrow: string; level: number; tone: 'navy' | 'teal'; text: string }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#8f94a1]">{eyebrow}</span>
      <span className={cn('text-[44px] font-medium leading-[48px]', tone === 'navy' ? 'text-[#1b2a52]' : 'text-[var(--green)]')}>{SCALE[level - 1]}</span>
      <Dots level={level} tone={tone} size={9} />
      <p className="mt-1 max-w-[300px] text-[14px] leading-[22px] text-[#5b5f6e]">{text}</p>
    </div>
  )
}

export function ConditionAnalysis() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-[22px] font-medium leading-8">Home condition analysis</h2>
        <p className="text-[14px] leading-5 text-[#5b5f6e]">
          Based on AI analysis of {HOME.photoCount} property photos and 8 comparable home sales nearby.
        </p>
      </div>

      <div className="grid grid-cols-1 items-center gap-8 rounded-2xl border border-[var(--brand-primary-border-subtle)] p-6 @min-[820px]:grid-cols-[200px_1fr_1fr] @min-[820px]:gap-0 @min-[820px]:p-8">
        <ScoreRing />
        <div className="border-t border-[#eef0f4] pt-8 @min-[820px]:ml-8 @min-[820px]:pr-8 @min-[820px]:border-l @min-[820px]:border-t-0 @min-[820px]:py-2 @min-[820px]:pl-10 @min-[820px]:pt-2">
          <BigCondition eyebrow="Your home today" level={2} tone="navy" text="Solid bones with dated finishes, mostly in the kitchen and baths." />
        </div>
        <div className="border-t border-[#eef0f4] pt-8 @min-[820px]:border-l @min-[820px]:border-t-0 @min-[820px]:py-2 @min-[820px]:pl-10 @min-[820px]:pt-2">
          <BigCondition eyebrow="Sells best nearby" level={4} tone="teal" text="6 of the 8 top sales near you were in Great condition." />
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--brand-primary-border-subtle)] p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[16px] font-medium">Condition by area</h3>
          <div className="flex items-center gap-4 text-[12px] text-[#5b5f6e]">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[#1b2a52]" /> Your home
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[var(--green)]" /> Sells best nearby
            </span>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-x-10 @min-[820px]:grid-cols-2">
          {AREAS.map((a) => {
            const gap = a.best - a.yours
            return (
              <div key={a.name} className="flex items-center gap-4 border-t border-[#eef0f4] py-4">
                <img src={a.photo} alt="" className="size-14 shrink-0 rounded-xl object-cover" />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[15px] font-medium">{a.name}</span>
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2 py-0.5 text-[12px] font-medium',
                        gap > 0 ? 'bg-[#eef2fb] text-[#3e62b6]' : 'bg-[#e8f5f2] text-[var(--green)]',
                      )}
                    >
                      {gap > 0 ? `${gap} ${gap === 1 ? 'step' : 'steps'} to Great` : 'On par'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
                    <span className="flex items-center gap-2">
                      <Dots level={a.yours} tone="navy" size={7} />
                      <span className="text-[var(--ink)]">{SCALE[a.yours - 1]}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <Dots level={a.best} tone="teal" size={7} />
                      <span className="text-[#5b5f6e]">{SCALE[a.best - 1]}</span>
                    </span>
                  </div>
                  <p className="text-[13px] leading-5 text-[#8f94a1]">{a.note}</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
