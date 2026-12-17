import { ArrowRight, Info } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { Room } from '@/components/report/CompareDialog'
import { ValueStrip } from '@/components/report/ValueBreakdown'
import { ADDED, ARV, AS_IS, COST } from '@/data/renovation'
import { COMPS, HOME, HOME_FACTS } from '@/data/reportHome'
import { SCORE } from '@/data/scores'
import { cn } from '@/lib/utils'

// Home condition analysis: a renovation score, the home's condition next to the condition that sells best
// nearby, then the same comparison area by area. Sample results from the AI photo analysis.

const SCALE = ['Poor', 'Fair', 'Good', 'Great', 'Excellent'] as const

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

/** Counts a ring's number up in step with its fill: to 100 while the teal bar closes, then on to the full value
 * while the gradient sweeps round. Only rings past 100% count; the rest show their number at once. */
function useOverCount(value: number, go: boolean) {
  const over = value > 100
  const [n, setN] = useState(over ? 0 : value)
  useEffect(() => {
    if (!over || !go) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const ease = (t: number) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3)
    const t0 = performance.now()
    let raf = 0
    const tick = (t: number) => {
      const e = still ? 1e9 : t - t0
      // the fill runs 0.3s to 1.7s, the deepening 1.7s to 3.4s (see .rp-ring and .rp-deepen)
      setN(e < 1700 ? Math.round(100 * ease((e - 300) / 1400)) : Math.round(100 + (value - 100) * ease((e - 1700) / 1700)))
      if (e < 3400) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [over, value, go])
  return n
}

/** A teal ring with a percentage in the middle and a label under it. Past 100%, the bar fills in a light teal;
 * once it closes, it slowly deepens to the accent teal while the number keeps climbing, to show the return beyond the full circle. */
/** What a ring's hover card says: a title, one line, a few figures and an optional footnote. */
export type RingDetails = { title: string; text: string; rows: [string, ReactNode][]; note?: string }

export function ScoreRing({ value = SCORE, label, size = 132, inside, bare, details }: { value?: number; label?: ReactNode; size?: number; inside?: boolean; bare?: boolean; details?: RingDetails }) {
  const stroke = size > 150 ? 10 : 8
  const r = size / 2 - stroke
  const c = 2 * Math.PI * r
  const text = label ?? (
    <>
      <span className="font-semibold">Renovation</span> score
    </>
  )
  const tipId = `ring-tip-${value}`
  // the fill waits until the ring is well in view, so the reader sees it happen
  const box = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.7 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const play = { animationPlayState: seen ? 'running' : 'paused' } as const
  const shown = useOverCount(value, seen)
  const over = value > 100
  const grad = useId()
  return (
    <div
      className={cn('group/ring relative flex w-fit flex-col items-center gap-4 rounded-2xl outline-none', details && 'cursor-default focus-visible:ring-2 focus-visible:ring-[var(--blue)]/30')}
      tabIndex={details ? 0 : undefined}
      aria-describedby={details ? tipId : undefined}
    >
      <div ref={box} className={cn('relative transition-transform duration-300', details && 'group-hover/ring:scale-[1.03] group-focus-visible/ring:scale-[1.03]')} style={{ width: size, height: size }}>
        <svg viewBox={`0 0 ${size} ${size}`} className="size-full -rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#d3ece7" strokeWidth={stroke} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={over ? '#5fcfc0' : '#058071'}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - Math.min(value, 100) / 100)}
            className="rp-ring"
            style={{ ['--rp-c' as string]: c, ...play }}
          />
          {over && (
            <>
              {/* light teal at the start of the bar, the accent teal at its end */}
              <defs>
                <linearGradient id={grad} x1="1" y1="0.5" x2="0" y2="0.5">
                  <stop offset="0" stopColor="#5fcfc0" />
                  <stop offset="1" stopColor="#058071" />
                </linearGradient>
              </defs>
              <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${grad})`} strokeWidth={stroke} className="rp-deepen" style={play} />
            </>
          )}
        </svg>
        <div className={cn('absolute inset-0 flex flex-col items-center justify-center', !inside && 'pl-2')}>
          <span className={cn('flex items-start', inside && 'pl-2')}>
            <span className={cn('font-light leading-none tracking-[-0.02em] tabular-nums', inside ? 'text-[48px]' : size > 150 ? 'text-[46px]' : 'text-[36px]')}>{shown}</span>
            <span className={cn('ml-0.5 font-light leading-none', inside || size > 150 ? 'text-[20px]' : 'text-[16px]')}>%</span>
          </span>
          {inside && !bare && (label ? <span className="mt-2 text-[13px] leading-4">{label}</span> : <span className="mt-2 flex flex-col items-center text-[13px] leading-4"><span className="font-semibold">Renovation</span><span>score</span></span>)}
        </div>
      </div>
      {!inside && (
        <span className="flex items-center gap-1.5 text-[15px]">
          {text}
          {details && <Info className="size-3.5 text-[#8f94a1] transition-colors group-hover/ring:text-[var(--blue)]" aria-hidden />}
        </span>
      )}
      {details && <RingCard id={tipId} details={details} />}
    </div>
  )
}

/** The card under a ring on hover or focus: what the number means and the figures behind it. */
function RingCard({ id, details }: { id: string; details: RingDetails }) {
  return (
    <div
      id={id}
      role="tooltip"
      className="pointer-events-none invisible absolute left-1/2 top-full z-30 mt-2 w-[300px] -translate-x-1/2 translate-y-1 rounded-2xl border border-[#e3e7ef] bg-white p-5 text-left opacity-0 shadow-[0_12px_32px_rgba(16,24,40,0.12)] transition-[opacity,transform,visibility] duration-200 group-hover/ring:visible group-hover/ring:translate-y-0 group-hover/ring:opacity-100 group-focus-visible/ring:visible group-focus-visible/ring:translate-y-0 group-focus-visible/ring:opacity-100 @min-[820px]:left-0 @min-[820px]:translate-x-0"
    >
      <span className="block text-[15px] font-semibold leading-6 text-[#1b2a52]">{details.title}</span>
      <p className="mt-1 text-[14px] leading-[21px] text-[#5b5f6e]">{details.text}</p>
      <dl className="mt-3 flex flex-col">
        {details.rows.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-4 border-t border-[#eef0f4] py-2 text-[14px]">
            <dt className="text-[#5b5f6e]">{k}</dt>
            <dd className="font-medium tabular-nums text-[var(--ink)]">{v}</dd>
          </div>
        ))}
      </dl>
      {details.note && <p className="mt-1 text-[12px] leading-[18px] text-[#8f94a1]">{details.note}</p>}
    </div>
  )
}

/** One condition: the grade set large and light with its price per ft² beside it, then its dots, a bold title, one grey line and a link. */
function BigCondition({ title, level, tone, text, to, perFt, value, valueTitle, money }: { title: string; level: number; tone: 'navy' | 'teal'; text: string; to: string; perFt: string; value: number; valueTitle: string; money?: boolean }) {
  // with money, the value leads in large type and the condition sits under it
  if (money)
    return (
      <div className="flex min-w-0 flex-col">
        <span className={cn('text-[34px] font-light leading-10 tracking-[-0.01em] tabular-nums', tone === 'navy' ? 'text-[#1b2a52]' : 'text-[var(--green)]')}>{dollars(value)}</span>
        <span className="mt-2.5 flex items-center gap-2.5 text-[14px]">
          <span className="text-[#5b5f6e]">Condition</span>
          <span className="font-medium">{SCALE[level - 1]}</span>
          <Dots level={level} tone={tone} size={7} />
          <span className="text-[#8f94a1]">· {perFt}/ft²</span>
        </span>
        <span className="mt-4 text-[17px] font-semibold leading-6">{valueTitle}</span>
        <p className="mt-1 text-[14px] leading-[22px] text-[#5b5f6e]">{text}</p>
        <Link to={to} className="group mt-auto flex items-center gap-1.5 self-start pt-6 text-[15px] font-medium text-[var(--blue)]">
          See comps <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    )
  return (
    <div className="flex min-w-0 flex-col">
      <span className="flex items-baseline gap-3">
        <span className={cn('text-[32px] font-light leading-9 tracking-[-0.01em]', tone === 'navy' ? 'text-[#1b2a52]' : 'text-[var(--green)]')}>{SCALE[level - 1]}</span>
        <span className="text-[16px] tabular-nums text-[var(--ink)]">
          {perFt}
          <span className="ml-0.5 text-[13px] text-[#8f94a1]">/ft²</span>
        </span>
      </span>
      <span className="mt-2.5">
        <Dots level={level} tone={tone} size={8} />
      </span>
      <span className="mt-4 text-[17px] font-semibold leading-6">{title}</span>
      <p className="mt-1 text-[14px] leading-[22px] text-[#5b5f6e]">{text}</p>
      <Link to={to} className="group mt-auto flex items-center gap-1.5 self-start pt-6 text-[15px] font-medium text-[var(--blue)]">
        See comps <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </div>
  )
}

const SCORE_DETAILS: RingDetails = {
  title: `Renovation score · ${SCORE}%`,
  text: 'How much updating could lift your home’s value, measured against the best-condition homes that sold nearby. Higher means more to gain.',
  rows: [
    ['Photos analyzed', HOME.photoCount],
    ['Nearby sales compared', COMPS.length],
    ['Biggest gains', AREAS.filter((a) => a.best - a.yours >= 2).map((a) => a.name).join(', ')],
    ['Potential value added', <span key="v" className="text-[var(--green)]">+{dollars(ADDED)}</span>],
  ],
}

const TODAY = { title: 'Your home today', valueTitle: 'As-is value today', value: AS_IS, level: 2, tone: 'navy' as const, perFt: HOME_PER_FT, text: `Based on your ${HOME.photoCount} home photos, your home is livable but dated, with worn finishes.`, to: '/report/comps?tab=asis' }
const BEST_COND = { title: 'Sells best nearby', valueTitle: 'After renovation value', value: ARV, level: 4, tone: 'teal' as const, perFt: BEST_PER_FT, text: 'Top sales near you were updated and well kept, ready to move in.', to: '/report/comps?tab=arv' }

/** The score and the two conditions as three open columns, evenly spaced, sharing one top line and one bottom line. */
// what the updates return on what they cost: the gain in value beyond their cost, as a share of the cost
const ROI = Math.round(((ADDED - COST) / COST) * 100)
const ROI_DETAILS: RingDetails = {
  title: `Return on investment · ${ROI}%`,
  text: 'How much the updates could add to your home’s value beyond what they cost, as a share of the cost.',
  rows: [
    ['Cost of the updates', dollars(COST)],
    ['Value they add', <span key="v" className="text-[var(--green)]">+{dollars(ADDED)}</span>],
    ['Gain after costs', <span key="g" className="text-[var(--green)]">+{dollars(ADDED - COST)}</span>],
  ],
}

function ScoreRow({ values }: { values?: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-10 py-6 @min-[480px]:grid-cols-2 @min-[480px]:gap-x-10 @min-[820px]:grid-cols-[auto_1px_minmax(0,1fr)_minmax(0,1fr)] @min-[820px]:gap-x-8 @min-[820px]:px-10 @min-[1200px]:grid-cols-[auto_1px_minmax(0,340px)_minmax(0,1fr)] @min-[1200px]:gap-x-16">
      <div className="flex justify-center @min-[480px]:col-span-2 @min-[820px]:col-span-1">
        {values ? (
          <ScoreRing
            size={176}
            value={ROI}
            details={ROI_DETAILS}
            label={
              <>
                <span className="font-semibold">Return</span> on investment
              </>
            }
          />
        ) : (
          <ScoreRing size={176} details={SCORE_DETAILS} />
        )}
      </div>
      <span aria-hidden className="hidden w-px self-stretch bg-[#e3e7ef] @min-[820px]:block" />
      <BigCondition {...TODAY} money={values} />
      <BigCondition {...BEST_COND} money={values} />
    </div>
  )
}

// values: lead with the home's value today and after renovation (when the left panel no longer shows them)
export function ConditionAnalysis({ values }: { values?: boolean }) {
  const [, setParams] = useSearchParams()
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-[22px] font-medium leading-8">{values ? 'Value potential from home improvements' : 'Home condition analysis'}</h2>
        <p className="text-[14px] leading-5 text-[#5b5f6e]">
          Based on AI analysis of {HOME.photoCount} property photos and 8 comparable home sales nearby.
        </p>
      </div>

      <ScoreRow values={values} />

      <div className="flex flex-col gap-4 pt-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h3 className="text-[18px] font-medium leading-7">{values ? 'Where improvements can add value' : 'Condition by area'}</h3>
            <p className="text-[14px] leading-5 text-[#5b5f6e]">{values ? 'Explore your home’s condition by area and identify improvements that could help unlock its potential.' : 'Open an area to see where the opportunity lies and what it costs.'}</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 @min-[480px]:grid-cols-2 @min-[860px]:grid-cols-4">
          {AREAS.map((a) => {
            const gap = a.best - a.yours
            return (
              <button
                key={a.name}
                onClick={() =>
                  setParams((p) => {
                    p.set('room', a.room)
                    return p
                  })
                }
                className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--brand-primary-border-subtle)] bg-white text-left transition-shadow hover:shadow-[0_8px_24px_rgba(16,24,40,0.08)]"
              >
                <div className="relative aspect-video overflow-hidden">
                  <img src={a.photo} alt={`Your ${a.name.toLowerCase()}`} className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                  <span className={cn('absolute left-3 top-3 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium shadow-sm', NEED[need(gap)].cls)}>
                    <span className={cn('size-1.5 rounded-full', NEED[need(gap)].dot)} />
                    {NEED[need(gap)].label}
                  </span>
                  <span className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-[#1b2a52]/90 px-3 py-1.5 text-[13px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 [@media(hover:none)]:opacity-100">
                    View plan <ArrowRight className="size-3.5" />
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
      <div className="pt-10">
        <ValueStrip />
      </div>
    </div>
  )
}
