import { ArrowDown, ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, ChevronsLeftRight, Images, Minus, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ScheduleCallDialog } from '@/components/report/ScheduleCall'
import type { Room } from '@/components/report/CompareDialog'
import { PLAN, type PlanRoom } from '@/data/improvePlan'
import { ADDED, ARV, AS_IS, COST, SCALE } from '@/data/renovation'
import { COMPS, HOME, HOME_FACTS } from '@/data/reportHome'
import { cn } from '@/lib/utils'

// One room's improvement plan, a page of its own opened from the report's condition cards. The left side
// stays put: the way back, and the breakdown sheet that lists every room and the plan's totals. The
// right side scrolls: the room's condition and figures, its top opportunities on its own photo, how it
// compares with updated homes nearby, and what the work costs.

const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US')
const short = (n: number) => (n >= 1e6 ? `$${+(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3)}K`)
const roi = (cost: number, value: number) => Math.round(((value - cost) / cost) * 100)
const sqft = (s: string) => parseInt(s.replace(/,/g, ''), 10)
const price = (s: string) => parseFloat(s.replace(/[$M]/g, '')) * 1e6

// the updated homes that sold nearby, best condition first: who this room is compared with
const RANK = { Excellent: 5, Great: 4, Good: 3, Fair: 2, Poor: 1 } as const
const NEIGHBORS = COMPS.filter((c) => c.kind === 'arv')
  .sort((a, b) => RANK[b.condition] - RANK[a.condition] || a.distMi - b.distMi)
  .slice(0, 3)
type Neighbor = (typeof NEIGHBORS)[number]
const HOME_PER_FT = AS_IS / sqft(HOME_FACTS.sqft)
const perFt = (c: Neighbor) => price(c.price) / sqft(c.sqft)

// navy shades for the cost bar, darkest for the biggest line
const SHADES = ['#1b2a52', '#2f4374', '#475b8d', '#6577a6', '#8796bd', '#aab5d2', '#cbd2e5']

function SectionHead({ title, text }: { title: string; text?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h2 className="text-[24px] font-medium leading-8">{title}</h2>
      {text && <p className="max-w-[640px] text-[15px] leading-6 text-[#5b5f6e]">{text}</p>}
    </div>
  )
}

/** Condition dots on the five-step scale, as on the report's value cards. */
function Dots({ level, dark }: { level: number; dark?: boolean }) {
  return (
    <span className="flex gap-1.5" aria-label={`${level} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={cn('size-2 rounded-full', i <= level ? (dark ? 'bg-[#5fd3c3]' : 'bg-[#1b2a52]') : dark ? 'bg-white/20' : 'bg-[#dfe3ec]')} />
      ))}
    </span>
  )
}

/* ---------- the room: its condition, then the three figures, in one panel ---------- */

function Stat({ label, children, sub }: { label: string; children: React.ReactNode; sub: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 px-6 py-6 @min-[640px]:px-7">
      <dt className="text-[13px] text-[#8f94a1]">{label}</dt>
      <dd className="flex items-center gap-2 text-[28px] font-medium leading-9 tabular-nums">{children}</dd>
      <dd className="text-[13px] leading-5 text-[#8f94a1]">{sub}</dd>
    </div>
  )
}

function Header({ room, toCosts }: { room: PlanRoom; toCosts: () => void }) {
  const ready = room.cost === 0
  const [a, b] = room.appeal
  return (
    <header className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[28px] font-medium leading-9 tracking-[-0.01em]">{room.name}</h1>
        {ready ? (
          <span className="flex items-center gap-1.5 rounded-full bg-[#dff1ed] px-3 py-1 text-[13px] font-medium text-[#0b4f47]">
            <span className="size-1.5 rounded-full bg-[var(--green)]" /> Market ready
          </span>
        ) : (
          <span className="flex items-center gap-1.5 rounded-full bg-[#fdf1e3] px-3 py-1 text-[13px] font-medium text-[#8a4f0e]">
            <span className="size-1.5 rounded-full bg-[#e08a2c]" /> Renovation recommended
          </span>
        )}
      </div>

      {/* one panel: where the room is today, where the work takes it, and what that means in numbers */}
      <div className="overflow-hidden rounded-3xl ring-1 ring-[#e6e9f0]">
        <div className="relative grid grid-cols-1 @min-[640px]:grid-cols-2">
          <div className="flex flex-col gap-2 bg-[#f3f5f9] px-6 pb-7 pt-6 @min-[640px]:px-7 @min-[640px]:pr-12">
            <span className="text-[13px] text-[#5b5f6e]">Your {room.word} today</span>
            <span className="flex items-center gap-3">
              <span className="text-[30px] font-medium leading-9">{SCALE[room.from - 1]}</span>
              <Dots level={room.from} />
            </span>
            <p className="text-[14px] leading-[22px] text-[#5b5f6e]">{room.today}</p>
          </div>
          <div className="relative flex flex-col gap-2 overflow-hidden bg-[linear-gradient(135deg,#14204a_0%,#1f3468_55%,#2c4a8c_100%)] px-6 pb-7 pt-6 text-white @min-[640px]:pl-12 @min-[640px]:pr-7">
            <span className="pointer-events-none absolute -right-10 -top-14 size-40 rounded-full bg-[#5fd3c3]/15 blur-2xl" />
            <span className="relative text-[13px] text-[#aebbdc]">{ready ? 'Homes that sold best nearby' : 'After renovation'}</span>
            <span className="relative flex items-center gap-3">
              <span className="text-[30px] font-medium leading-9">{SCALE[room.to - 1]}</span>
              <Dots level={room.to} dark />
            </span>
            <p className="relative text-[14px] leading-[22px] text-white/75">{room.best}</p>
          </div>
          {/* the step from one to the other */}
          <span className="absolute left-1/2 top-1/2 z-10 hidden size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-[#1b2a52] shadow-[0_6px_18px_rgba(16,24,40,0.18)] @min-[640px]:grid">
            <ArrowRight className="size-4" />
          </span>
        </div>
        <dl className="grid grid-cols-1 divide-y divide-[#eef0f4] bg-white @min-[720px]:grid-cols-3 @min-[720px]:divide-x @min-[720px]:divide-y-0">
          <Stat
            label="Renovation cost"
            sub={
              ready ? (
                'No work needed'
              ) : (
                <button onClick={toCosts} className="group flex items-center gap-1 font-medium text-[var(--blue)] hover:underline">
                  See cost breakdown <ArrowDown className="size-3.5 transition-transform group-hover:translate-y-0.5" />
                </button>
              )
            }
          >
            <span className="text-[#1b2a52]">{money(room.cost)}</span>
          </Stat>
          <Stat label="Value impact" sub={ready ? 'Already counted in today’s value' : `${roi(room.cost, room.value)}% return on cost`}>
            <span className={ready ? 'text-[#1b2a52]' : 'text-[var(--green)]'}>{ready ? '—' : `+${money(room.value)}`}</span>
          </Stat>
          <Stat
            label="Buyer appeal score"
            sub={
              <span className="relative mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[#eef0f4]">
                <span className="absolute inset-y-0 left-0 rounded-full bg-[#5fd3c3]" style={{ width: `${b}%` }} />
                <span className="absolute inset-y-0 left-0 rounded-full bg-[#1b2a52]" style={{ width: `${a}%` }} />
              </span>
            }
          >
            <span className="text-[#1b2a52]">{a}</span>
            {b !== a && (
              <>
                <ArrowRight className="size-4 text-[#8f94a1]" />
                <span className="text-[var(--green)]">{b}</span>
              </>
            )}
            <span className="self-end pb-1 text-[13px] font-normal text-[#8f94a1]">/ 100</span>
          </Stat>
        </dl>
      </div>
    </header>
  )
}

/* ---------- top opportunities, on the room's own photo ---------- */

/** The room today over an AI preview of it after the work: drag to reveal. Pins sit on today's photo.
 *  On first view the handle nudges back and forth once, to show it can be dragged. */
function BeforeAfter({ room, hl }: { room: PlanRoom; hl: number | null }) {
  const after = room.cost > 0 ? room.neighborPhoto : undefined
  const ready = room.cost === 0
  const [pos, setPos] = useState(72)
  const [drag, setDrag] = useState(false)
  const touchedRef = useRef(false)
  // a small left-right nudge every few seconds, until the reader drags it
  useEffect(() => {
    if (!after) return
    const ts: number[] = []
    const wiggle = () => {
      ;[[0, 69], [450, 75], [900, 72]].forEach(([t, v]) => ts.push(window.setTimeout(() => !touchedRef.current && setPos(v), t)))
    }
    const first = window.setTimeout(wiggle, 900)
    const loop = window.setInterval(() => !touchedRef.current && wiggle(), 4000)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(loop)
      ts.forEach((t) => window.clearTimeout(t))
    }
  }, [after])
  // pointing at a finding slides the photo fully to today, so its marker is visible
  const at = hl !== null ? 100 : pos
  const glide = !drag && 'transition-[clip-path,left,opacity] duration-[450ms] ease-in-out'
  return (
    <div className="relative aspect-[4/3] select-none overflow-hidden rounded-3xl bg-[#f3f5f9]">
      {after && <img src={after} alt={`AI preview of your ${room.word} after the work`} className="absolute inset-0 size-full object-cover" />}
      <div className={cn('absolute inset-0', glide)} style={after ? { clipPath: `inset(0 ${100 - at}% 0 0)` } : undefined}>
        <img src={room.photo} alt={`Your ${room.word} today`} className="size-full object-cover" />
        {room.findings.map((f, i) => (
          // a marker shows only for the item the reader points at in the list
          <span
            key={f.title}
            style={{ left: `${f.at[0]}%`, top: `${f.at[1]}%` }}
            className={cn(
              'pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-[opacity,scale] duration-200',
              hl === i ? 'scale-100 opacity-100' : 'scale-75 opacity-0',
            )}
          >
            <span className="absolute -inset-3 rounded-full bg-white/30 ring-2 ring-white/80" />
            <span className="relative grid size-8 place-items-center rounded-full bg-[#1b2a52] text-[13px] font-semibold text-white shadow-[0_4px_14px_rgba(16,24,40,0.35)]">
              {ready ? <Check className="size-4" /> : i + 1}
            </span>
          </span>
        ))}
      </div>
      {after ? (
        <>
          {/* each label shows only over its own side of the handle */}
          <div className={cn('pointer-events-none absolute inset-0', glide)} style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }}>
            <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1.5 text-[12px] font-medium text-[#1b2a52] backdrop-blur-md">Today</span>
          </div>
          <div className={cn('pointer-events-none absolute inset-0', glide)} style={{ clipPath: `inset(0 0 0 ${at}%)` }}>
            <span className="absolute right-4 top-4 flex items-center gap-1.5 rounded-full bg-[#1b2a52]/85 px-3 py-1.5 text-[12px] font-medium text-white backdrop-blur-md">
              <Sparkles className="size-3.5" /> AI preview
            </span>
          </div>
          {/* the handle */}
          <span className={cn('pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_12px_rgba(0,0,0,0.3)] transition-opacity', glide, hl !== null && 'opacity-0')} style={{ left: `${at}%` }}>
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <span className="relative grid size-11 place-items-center rounded-full bg-white text-[#1b2a52] shadow-[0_6px_20px_rgba(16,24,40,0.3)]">
                <ChevronsLeftRight className="size-5" />
              </span>
            </span>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={pos}
            onPointerDown={() => {
              touchedRef.current = true
              setDrag(true)
            }}
            onPointerUp={() => setDrag(false)}
            onChange={(e) => {
              touchedRef.current = true
              setPos(+e.target.value)
            }}
            aria-label={`Compare your ${room.word} today with an AI preview after the work`}
            className="absolute inset-0 size-full cursor-ew-resize appearance-none bg-transparent opacity-0"
          />
        </>
      ) : (
        <span className="absolute bottom-4 right-4 flex items-center gap-1.5 rounded-full bg-[#25262c8c] px-3 py-1.5 text-[12px] font-medium text-white backdrop-blur-md">
          <Images className="size-3.5" /> {room.photos} photos
        </span>
      )}
    </div>
  )
}

function Opportunities({ room }: { room: PlanRoom }) {
  const [hl, setHl] = useState<number | null>(null)
  const ready = room.cost === 0
  return (
    <section className="flex flex-col gap-8">
      <SectionHead title={ready ? 'What’s already working' : 'Top renovation opportunities'} />
      <div className="grid grid-cols-1 items-start gap-8 @min-[900px]:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] @min-[900px]:gap-12">
        <BeforeAfter room={room} hl={hl} />
        <ol className="flex flex-col">
          {room.findings.map((f, i) => (
            <li
              key={f.title}
              onMouseEnter={() => setHl(i)}
              onMouseLeave={() => setHl(null)}
              onClick={() => setHl((h) => (h === i ? null : i))}
              className={cn('flex gap-4 border-b border-[#eef0f4] py-5 transition-opacity first:pt-0 last:border-0', hl !== null && hl !== i && 'opacity-45')}
            >
              <span
                className={cn(
                  'grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-semibold transition-colors',
                  ready ? 'bg-[#dff1ed] text-[var(--green)]' : hl === i ? 'bg-[#1b2a52] text-white' : 'bg-[#eef1f6] text-[#1b2a52]',
                )}
              >
                {ready ? <Check className="size-3.5" /> : i + 1}
              </span>
              <span className="flex flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-[16px] font-medium leading-6">{f.title}</span>
                  {!ready && i === 0 && <span className="rounded-full bg-[#dff1ed] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#0b4f47]">Largest gap</span>}
                </span>
                <span className="text-[14px] leading-[22px] text-[#5b5f6e]">{f.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ---------- homes nearby, opened side by side ---------- */

function Neighbors({ room }: { room: PlanRoom }) {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <section className="flex flex-col gap-8">
      <SectionHead title="Compare with homes nearby" text={`The ${room.word}s of the best-selling homes nearby, and which of your top opportunities they already have.`} />
      <div className="grid grid-cols-1 gap-5 @min-[720px]:grid-cols-3">
        {NEIGHBORS.map((c, i) => {
          const n = room.nearby[i]
          const ft = perFt(c)
          return (
            <article key={c.address} className="flex flex-col overflow-hidden rounded-3xl ring-1 ring-[#e6e9f0]">
              <div className="relative aspect-[4/3] overflow-hidden bg-[#f3f5f9]">
                <img src={n.photos?.[0] ?? c.photo} alt={`The ${room.word} at ${c.address}`} className={cn('size-full object-cover', n.flip && '-scale-x-100')} />
                <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[12px] font-medium text-[#1b2a52] backdrop-blur-md">{c.condition}</span>
              </div>
              <div className="flex flex-1 flex-col gap-5 p-5">
                <div className="flex flex-col gap-0.5">
                  <h3 className="text-[17px] font-medium leading-6">{c.address}</h3>
                  <span className="text-[13px] leading-5 text-[#8f94a1]">
                    Sold {c.price} · {c.distMi} mi away
                  </span>
                </div>
                {/* which of the room's top opportunities this home already has */}
                <ul className="flex flex-col gap-2.5 text-[14px] leading-5">
                  {room.versus.map((v, k) => (
                    <li key={v.feature} className={cn('flex items-start gap-2.5', n.has[k] ? 'text-[#1b2a52]' : 'text-[#a3a8b4]')}>
                      {n.has[k] ? <Check className="mt-px size-4 shrink-0 text-[var(--green)]" /> : <Minus className="mt-px size-4 shrink-0" />}
                      {n.has[k] ? v.theirs : `${v.feature}: not updated`}
                    </li>
                  ))}
                </ul>
                {/* price per square foot, next to yours */}
                <div className="mt-auto flex items-baseline justify-between gap-3 border-t border-[#eef0f4] pt-4">
                  <span className="text-[16px] font-medium tabular-nums text-[#1b2a52]">
                    {money(ft)}
                    <span className="text-[13px] font-normal text-[#8f94a1]">/ft²</span>
                  </span>
                  <span className="text-[13px] font-medium tabular-nums text-[var(--green)]">
                    +{Math.round((ft / HOME_PER_FT - 1) * 100)}% vs. your {money(HOME_PER_FT)}
                  </span>
                </div>
                <button
                  onClick={() => setOpen(i)}
                  className="group flex h-11 items-center justify-center gap-2 rounded-xl text-[15px] font-medium text-[#1b2a52] ring-1 ring-inset ring-[#cfd6e4] transition-colors hover:bg-[#1b2a52] hover:text-white hover:ring-[#1b2a52]"
                >
                  Compare in detail <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </button>
              </div>
            </article>
          )
        })}
      </div>
      {open !== null && <CompareModal room={room} start={open} onClose={() => setOpen(null)} />}
    </section>
  )
}

/** What differs, feature by feature, ending with what the home sold for per square foot. */
function Versus({ room, c, n }: { room: PlanRoom; c: Neighbor; n: number }) {
  const has = room.nearby[n].has
  return (
    <div className="flex flex-col text-[14px] leading-[22px]">
      <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)] gap-4 pb-3 text-[12px] font-medium uppercase tracking-[0.06em] text-[#8f94a1]">
        <span />
        <span>Your home</span>
        <span>{c.address}</span>
      </div>
      {room.versus.map((v, k) => (
        <div key={v.feature} className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)] items-start gap-4 border-t border-[#eef0f4] py-3.5">
          <span className="font-medium text-[#1b2a52]">{v.feature}</span>
          <span className="text-[#5b5f6e]">{v.yours}</span>
          {has[k] ? (
            <span className="flex items-start gap-2 text-[#1b2a52]">
              <Check className="mt-[3px] size-4 shrink-0 text-[var(--green)]" />
              {v.theirs}
            </span>
          ) : (
            <span className="flex items-start gap-2 text-[#a3a8b4]">
              <Minus className="mt-[3px] size-4 shrink-0" />
              Not updated
            </span>
          )}
        </div>
      ))}
      <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)] items-start gap-4 border-t border-[#eef0f4] py-3.5">
        <span className="font-medium text-[#1b2a52]">Price per ft²</span>
        <span className="tabular-nums text-[#5b5f6e]">About {money(HOME_PER_FT)} today</span>
        <span className="font-medium tabular-nums text-[#1b2a52]">{money(perFt(c))} sold</span>
      </div>
    </div>
  )
}

/** A room's photos, one at a time, with arrows and a count when there is more than one. */
function Gallery({ photos, flip, alt }: { photos: string[]; flip?: boolean; alt: string }) {
  const [i, setI] = useState(0)
  const many = photos.length > 1
  const go = (d: number) => setI((k) => (k + d + photos.length) % photos.length)
  const arrow = 'absolute top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#1b2a52] shadow-[0_4px_14px_rgba(16,24,40,0.2)] transition-opacity hover:bg-white sm:opacity-0 sm:group-hover:opacity-100'
  return (
    <div className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-[#f3f5f9]">
      <img src={photos[i]} alt={`${alt}, photo ${i + 1} of ${photos.length}`} className={cn('size-full object-cover', flip && '-scale-x-100')} />
      {many && (
        <>
          <button onClick={() => go(-1)} aria-label="Previous photo" className={cn(arrow, 'left-3')}>
            <ChevronLeft className="size-5" />
          </button>
          <button onClick={() => go(1)} aria-label="Next photo" className={cn(arrow, 'right-3')}>
            <ChevronRight className="size-5" />
          </button>
          <span className="absolute bottom-3 right-3 rounded-full bg-[#25262c8c] px-2.5 py-1 text-[12px] font-medium tabular-nums text-white backdrop-blur-md">
            {i + 1} / {photos.length}
          </span>
        </>
      )}
    </div>
  )
}

function CompareModal({ room, start, onClose }: { room: PlanRoom; start: number; onClose: () => void }) {
  const [n, setN] = useState(start)
  const c = NEIGHBORS[n]
  const step = (d: number) => setN((i) => (i + d + NEIGHBORS.length) % NEIGHBORS.length)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])
  const theirs = room.nearby[n]
  const next = NEIGHBORS[(n + 1) % NEIGHBORS.length]
  const round = 'grid size-9 shrink-0 place-items-center rounded-full text-[#1b2a52] ring-1 ring-inset ring-[#e3e7ef] transition-colors hover:bg-[#f3f5f9]'
  return createPortal(
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-[#1b1f4f]/40 backdrop-blur-[2px] sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Your ${room.word} and ${c.address}`}
        onClick={(e) => e.stopPropagation()}
        className="rp-menu flex max-h-[94dvh] w-full max-w-[1080px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-[0_24px_60px_-12px_rgba(27,31,79,0.35)] sm:rounded-3xl"
      >
        {/* which home, and the way to the others */}
        <div className="flex items-center justify-between gap-4 border-b border-[#eef0f4] px-6 py-4">
          <div className="flex min-w-0 flex-col">
            <span className="text-[13px] text-[#8f94a1]">Your {room.word} compared with</span>
            <h2 className="truncate text-[20px] font-medium leading-7 text-[#1b2a52]">{c.address}</h2>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button onClick={() => step(-1)} aria-label="Previous home" className={round}>
              <ChevronLeft className="size-4" />
            </button>
            <span className="w-12 text-center text-[13px] font-medium tabular-nums text-[#5b5f6e]">
              {n + 1} of {NEIGHBORS.length}
            </span>
            <button onClick={() => step(1)} aria-label="Next home" className={round}>
              <ChevronRight className="size-4" />
            </button>
            <span className="mx-1 h-6 w-px bg-[#eef0f4]" />
            <button onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full text-[#5b5f6e] transition-colors hover:bg-[var(--line-soft)]">
              <X className="size-5" />
            </button>
          </div>
        </div>
        <div key={c.address} className="flex animate-[roomIn_300ms_ease-out] flex-col gap-8 overflow-y-auto p-6">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <figure className="flex flex-col gap-3">
              <Gallery photos={[room.photo]} alt={`Your ${room.word}`} />
              <figcaption className="flex items-center justify-between gap-3">
                <span className="flex flex-col">
                  <span className="text-[16px] font-medium leading-6">Your {room.word}</span>
                  <span className="text-[13px] text-[#8f94a1]">{HOME.address}</span>
                </span>
                <span className="flex items-center gap-2 text-[13px] font-medium text-[#1b2a52]">
                  {SCALE[room.from - 1]} <Dots level={room.from} />
                </span>
              </figcaption>
            </figure>
            <figure className="flex flex-col gap-3">
              <Gallery photos={theirs.photos ?? [c.photo ?? room.photo]} flip={theirs.flip} alt={`The ${room.word} at ${c.address}`} />
              <figcaption className="flex items-center justify-between gap-3">
                <span className="flex flex-col">
                  <span className="text-[16px] font-medium leading-6">{c.address}</span>
                  <span className="text-[13px] text-[#8f94a1]">
                    Sold {c.price} on {c.sold} · {c.distMi} mi away
                  </span>
                </span>
                <span className="flex items-center gap-2 text-[13px] font-medium text-[#1b2a52]">
                  {c.condition} <Dots level={RANK[c.condition]} />
                </span>
              </figcaption>
            </figure>
          </div>
          <Versus room={room} c={c} n={n} />
          <button onClick={() => step(1)} className="group flex items-center gap-1.5 self-end text-[15px] font-medium text-[var(--blue)] hover:underline">
            Next home: {next.address} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/* ---------- what it costs ---------- */

function Costs({ room }: { room: PlanRoom }) {
  const [hl, setHl] = useState<number | null>(null)
  const lines = [...room.costs].sort((a, b) => b.cost - a.cost)
  // the ring: one arc per line, each its share of the total, with a small gap between
  const R = 50
  const C = 2 * Math.PI * R
  const GAP = 1.6
  const arcs = lines.map((l, i) => {
    const before = lines.slice(0, i).reduce((sum, x) => sum + x.cost, 0)
    return { len: Math.max((l.cost / room.cost) * C - GAP, 0.5), offset: -(before / room.cost) * C }
  })
  const shown = hl === null ? null : lines[hl]
  return (
    <section id="room-costs" className="flex scroll-mt-8 flex-col gap-8">
      <SectionHead title="Cost breakdown" text="Estimated from local contractor pricing. Your final quote comes after a home visit." />
      <div className="grid grid-cols-1 items-center gap-10 @min-[720px]:grid-cols-2 @min-[720px]:gap-14">
        <div className="relative mx-auto aspect-square w-full max-w-[280px] @min-[720px]:max-w-[380px]" onMouseLeave={() => setHl(null)}>
          <svg viewBox="0 0 120 120" className="size-full -rotate-90">
            {lines.map((l, i) => (
              <circle
                key={l.item}
                cx="60"
                cy="60"
                r={R}
                fill="none"
                stroke={SHADES[i]}
                strokeWidth={hl === i ? 12 : 10}
                strokeDasharray={`${arcs[i].len} ${C}`}
                strokeDashoffset={arcs[i].offset}
                onMouseEnter={() => setHl(i)}
                className={cn('cursor-default transition-[stroke-width,opacity] duration-200', hl !== null && hl !== i && 'opacity-35')}
              />
            ))}
          </svg>
          {/* the total, or the line being pointed at */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 px-10 text-center">
            <span className="text-[14px] leading-5 text-[#8f94a1]">{shown ? shown.item : `Total for your ${room.word}`}</span>
            <span className="text-[30px] font-medium leading-10 tabular-nums text-[#1b2a52] @min-[720px]:text-[36px] @min-[720px]:leading-[44px]">{money(shown ? shown.cost : room.cost)}</span>
            {shown && <span className="text-[13px] tabular-nums text-[#8f94a1]">{Math.round((shown.cost / room.cost) * 100)}% of the total</span>}
          </div>
        </div>
        <ul className="flex flex-col" onMouseLeave={() => setHl(null)}>
          {lines.map((l, i) => (
            <li
              key={l.item}
              onMouseEnter={() => setHl(i)}
              className={cn('flex items-center gap-3 border-b border-[#eef0f4] py-3.5 text-[15px] transition-opacity first:pt-0 last:border-0', hl !== null && hl !== i && 'opacity-45')}
            >
              <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: SHADES[i] }} />
              <span className="min-w-0 flex-1 truncate">{l.item}</span>
              <span className="text-[13px] tabular-nums text-[#8f94a1]">{Math.round((l.cost / room.cost) * 100)}%</span>
              <span className="w-[76px] text-right font-medium tabular-nums">{money(l.cost)}</span>
            </li>
          ))}
          <li className="flex items-center justify-between border-t border-[#dfe3ec] pt-4 text-[15px]">
            <span className="font-medium">Total</span>
            <span className="font-semibold tabular-nums text-[#1b2a52]">{money(room.cost)}</span>
          </li>
        </ul>
      </div>
    </section>
  )
}

/* ---------- the breakdown sheet: every room, then the plan's totals ---------- */

function Sheet({ room, open }: { room: PlanRoom; open: (r: Room) => void }) {
  const [call, setCall] = useState(false)
  return (
    <div className="flex flex-col rounded-3xl ring-1 ring-inset ring-[#e6e9f0]">
      <div className="px-6 pb-3 pt-6">
        <span className="text-[18px] font-medium">Renovation breakdown</span>
      </div>
      <ul className="flex flex-col gap-1 px-3">
        {PLAN.map((r) => {
          const on = r.key === room.key
          return (
            <li key={r.key}>
              <button
                onClick={() => open(r.key)}
                aria-current={on ? 'page' : undefined}
                className={cn(
                  'group flex w-full items-center gap-4 rounded-2xl px-3 py-3 text-left transition-colors',
                  on ? 'bg-[#eef1f7] ring-1 ring-inset ring-[#1b2a52]/15' : 'hover:bg-[#f6f8fc]',
                )}
              >
                <img src={r.photo} alt="" className="size-14 shrink-0 rounded-xl object-cover" />
                <span className={cn('min-w-0 flex-1 text-[17px] leading-6', on ? 'font-medium text-[#1b2a52]' : 'text-[var(--ink)]')}>{r.name}</span>
                <span className="flex shrink-0 flex-col items-end tabular-nums">
                  <span className="text-[17px] font-medium leading-6">{r.cost ? short(r.cost) : '$0'}</span>
                  <span className={cn('text-[14px] leading-5', r.value ? 'font-medium text-[var(--green)]' : 'text-[#8f94a1]')}>{r.value ? `+${short(r.value)}` : 'No work needed'}</span>
                </span>
                <ChevronRight className={cn('size-4 shrink-0 transition-transform group-hover:translate-x-0.5', on ? 'text-[#1b2a52]' : 'text-[#b6b9c3]')} />
              </button>
            </li>
          )
        })}
      </ul>
      {/* the totals, like the bottom of a statement */}
      <dl className="mx-6 mt-4 flex flex-col gap-3 border-t border-dashed border-[#dfe3ec] py-5 text-[15px] leading-6">
        <div className="flex justify-between gap-4">
          <dt className="text-[#5b5f6e]">Total renovation cost</dt>
          <dd className="font-medium tabular-nums text-[#1b2a52]">{money(COST)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-[#5b5f6e]">Value impact</dt>
          <dd className="font-medium tabular-nums text-[var(--green)]">+{money(ADDED)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-[#5b5f6e]">Return on cost</dt>
          <dd className="font-medium tabular-nums text-[#1b2a52]">{roi(COST, ADDED)}%</dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-[#eef0f4] pt-3">
          <dt className="font-medium text-[var(--ink)]">After renovation value</dt>
          <dd className="font-semibold tabular-nums text-[#1b2a52]">{money(ARV)}</dd>
        </div>
      </dl>
      {/* how Revive helps, and the one way forward */}
      <div className="flex flex-col gap-4 rounded-b-3xl bg-[#f6f8fc] px-6 py-6">
        <p className="text-[14px] leading-[22px] text-[#5b5f6e]">Revive manages design, permits and construction with vetted local teams, and can cover the cost until you sell.</p>
        <button
          onClick={() => setCall(true)}
          className="group flex h-12 items-center justify-center gap-2 rounded-xl bg-white text-[16px] font-medium text-[#1b2a52] ring-1 ring-inset ring-[#cfd6e4] transition-colors hover:bg-[#1b2a52] hover:text-white hover:ring-[#1b2a52]"
        >
          Explore this opportunity <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>
      {call && <ScheduleCallDialog onClose={() => setCall(false)} />}
    </div>
  )
}

/** The way back to the report: a clear button, always in view. */
function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group inline-flex h-11 items-center gap-2.5 rounded-full bg-[#f3f5f9] pl-1.5 pr-5 text-[15px] font-medium text-[#1b2a52] ring-1 ring-inset ring-[#e3e7ef] transition-colors hover:bg-[#e8ecf5]"
    >
      <span className="grid size-8 place-items-center rounded-full bg-white shadow-[0_1px_3px_rgba(16,24,40,0.12)]">
        <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
      </span>
      Back to your report
    </button>
  )
}

/** On small screens the sheet moves below the plan, so rooms switch from chips at the top. */
function RoomChips({ room, open }: { room: PlanRoom; open: (r: Room) => void }) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-10 sm:px-10 lg:hidden">
      {PLAN.map((r) => (
        <button
          key={r.key}
          onClick={() => open(r.key)}
          className={cn('flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-3.5 text-[14px] font-medium transition-colors', r.key === room.key ? 'bg-[#1b2a52] text-white' : 'bg-[#f3f5f9] text-[#5b5f6e]')}
        >
          <img src={r.photo} alt="" className="size-7 rounded-full object-cover" />
          {r.name}
        </button>
      ))}
    </div>
  )
}

export function RoomPlan({ room: key, open, close }: { room: Room; open: (r: Room) => void; close: () => void }) {
  const room = PLAN.find((r) => r.key === key) ?? PLAN[0]
  const page = useRef<HTMLDivElement>(null)
  const pane = useRef<HTMLDivElement>(null)
  // a new room starts at its top
  useEffect(() => {
    page.current?.scrollTo({ top: 0 })
    pane.current?.scrollTo({ top: 0 })
  }, [key])
  const toCosts = () => document.getElementById('room-costs')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  return (
    <div ref={page} className="h-dvh overflow-y-auto bg-white font-sans text-[var(--ink)] lg:grid lg:grid-cols-[432px_minmax(0,1fr)] lg:overflow-hidden">
      {/* left: stays in place, with the way back on top */}
      <aside className="hidden lg:flex lg:h-dvh lg:flex-col lg:pl-10">
        <div className="flex h-[104px] shrink-0 items-center">
          <BackButton onClick={close} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto pb-8 [scrollbar-width:none]">
          <Sheet room={room} open={open} />
        </div>
      </aside>
      {/* right: scrolls */}
      <div ref={pane} className="min-w-0 px-4 sm:px-10 lg:h-dvh lg:overflow-y-auto lg:pl-12 lg:pr-10 lg:pt-[104px]">
        <div className="sticky top-0 z-20 -mx-4 flex flex-col gap-3 bg-white/95 px-4 py-3 backdrop-blur-md sm:-mx-10 sm:px-10 lg:hidden">
          <span className="self-start">
            <BackButton onClick={close} />
          </span>
          <RoomChips room={room} open={open} />
        </div>
        <div className="mx-auto flex max-w-[1120px] flex-col gap-6 pb-24 pt-4 lg:mx-0 lg:pt-0">
          <div key={room.key} className="@container flex animate-[roomIn_400ms_ease-out] flex-col gap-16 lg:gap-20">
            <Header room={room} toCosts={toCosts} />
            <Opportunities room={room} />
            {room.cost > 0 && <Costs room={room} />}
            <Neighbors room={room} />
          </div>
          <div className="mt-10 lg:hidden">
            <Sheet room={room} open={open} />
          </div>
        </div>
      </div>
    </div>
  )
}
