import { ArrowDown, ArrowLeft, ArrowRight, Check, ChevronsLeftRight, Images, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ReportLogo } from '@/components/report/ReportHeader'
import { ScheduleCallDialog } from '@/components/report/ScheduleCall'
import type { Room } from '@/components/report/CompareDialog'
import { PLAN, type PlanRoom } from '@/data/improvePlan'
import { ADDED, ARV, AS_IS, COST, SCALE } from '@/data/renovation'
import { COMPS, HOME, HOME_FACTS } from '@/data/reportHome'
import { cn } from '@/lib/utils'

// One room's improvement plan, a page of its own opened from the report's condition cards. The left side
// stays put: the logo, the home, and the breakdown sheet that lists every room and the plan's totals. The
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

function SectionHead({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h2 className="text-[24px] font-medium leading-8">{title}</h2>
      <p className="max-w-[640px] text-[15px] leading-6 text-[#5b5f6e]">{text}</p>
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

/* ---------- the room: its condition, then the three figures ---------- */

function Header({ room, toCosts }: { room: PlanRoom; toCosts: () => void }) {
  const ready = room.cost === 0
  const [a, b] = room.appeal
  return (
    <header className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <span className="text-[13px] font-medium uppercase tracking-[0.08em] text-[#8f94a1]">Improvement plan</span>
        <h1 className="text-[34px] font-medium leading-[42px] tracking-[-0.015em] @min-[640px]:text-[40px] @min-[640px]:leading-[48px]">{room.name}</h1>
        <p className="max-w-[680px] text-[17px] leading-[28px] text-[#5b5f6e]">{room.summary}</p>
      </div>

      {/* condition today and after the work, in the same two cards as the report's values */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2 rounded-2xl bg-[#f3f5f9] px-6 pb-6 pt-5">
          <span className="text-[13px] text-[#5b5f6e]">Condition today</span>
          <span className="text-[30px] font-medium leading-9">{SCALE[room.from - 1]}</span>
          <Dots level={room.from} />
        </div>
        <div className="relative flex flex-col gap-2 overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#14204a_0%,#1f3468_55%,#2c4a8c_100%)] px-6 pb-6 pt-5 text-white">
          <span className="pointer-events-none absolute -right-10 -top-14 size-40 rounded-full bg-[#5fd3c3]/15 blur-2xl" />
          <span className="relative text-[13px] text-[#aebbdc]">{ready ? 'Compared with homes nearby' : 'After renovation'}</span>
          <span className="relative text-[30px] font-medium leading-9">{ready ? 'Already in line' : SCALE[room.to - 1]}</span>
          <span className="relative">
            <Dots level={room.to} dark />
          </span>
        </div>
      </div>

      {/* the figures, as a quiet band rather than more boxes */}
      <dl className="grid grid-cols-1 gap-y-6 border-y border-[#e9ecf2] py-6 @min-[720px]:grid-cols-3 @min-[720px]:divide-x @min-[720px]:divide-[#e9ecf2]">
        <div className="flex flex-col gap-1.5">
          <dt className="text-[13px] text-[#8f94a1]">Renovation cost</dt>
          <dd className="text-[24px] font-medium leading-8 tabular-nums text-[#1b2a52]">{money(room.cost)}</dd>
          <dd>
            {ready ? (
              <span className="text-[13px] leading-5 text-[#8f94a1]">No work needed</span>
            ) : (
              <button onClick={toCosts} className="group flex items-center gap-1 text-[13px] font-medium leading-5 text-[var(--blue)] hover:underline">
                See cost breakdown <ArrowDown className="size-3.5 transition-transform group-hover:translate-y-0.5" />
              </button>
            )}
          </dd>
        </div>
        <div className="flex flex-col gap-1.5 @min-[720px]:pl-8">
          <dt className="text-[13px] text-[#8f94a1]">Value impact</dt>
          <dd className={cn('text-[24px] font-medium leading-8 tabular-nums', ready ? 'text-[#1b2a52]' : 'text-[var(--green)]')}>{ready ? '—' : `+${money(room.value)}`}</dd>
          <dd className="text-[13px] leading-5 text-[#8f94a1]">{ready ? 'Already counted in today’s value' : `${roi(room.cost, room.value)}% return on cost`}</dd>
        </div>
        <div className="flex flex-col gap-1.5 @min-[720px]:pl-8">
          <dt className="text-[13px] text-[#8f94a1]">Buyer appeal score</dt>
          <dd className="flex items-baseline gap-2 text-[24px] font-medium leading-8 tabular-nums text-[#1b2a52]">
            {a}
            {b !== a && (
              <>
                <ArrowRight className="size-4 self-center text-[#8f94a1]" />
                <span className="text-[var(--green)]">{b}</span>
              </>
            )}
            <span className="text-[13px] font-normal text-[#8f94a1]">/ 100</span>
          </dd>
          {/* today's score, and how far the work takes it */}
          <dd className="relative mt-1 h-1.5 overflow-hidden rounded-full bg-[#eef0f4]">
            <span className="absolute inset-y-0 left-0 rounded-full bg-[#5fd3c3]" style={{ width: `${b}%` }} />
            <span className="absolute inset-y-0 left-0 rounded-full bg-[#1b2a52]" style={{ width: `${a}%` }} />
          </dd>
        </div>
      </dl>
    </header>
  )
}

/* ---------- top opportunities, on the room's own photo ---------- */

/** The room today, with an updated example behind it: drag to reveal. Pins sit on today's photo. */
function BeforeAfter({ room, hl, setHl }: { room: PlanRoom; hl: number | null; setHl: (i: number | null) => void }) {
  const [pos, setPos] = useState(80)
  const after = room.cost > 0 ? room.neighborPhoto : undefined
  const ready = room.cost === 0
  const pins = room.findings.map((f, i) => (
    <span
      key={f.title}
      style={{ left: `${f.at[0]}%`, top: `${f.at[1]}%` }}
      className={cn(
        'pointer-events-none absolute grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-[13px] font-semibold shadow-[0_4px_14px_rgba(16,24,40,0.28)] ring-4 transition-[transform,background-color,color] duration-200',
        hl === i ? 'scale-110 bg-[#1b2a52] text-white ring-white/70' : 'bg-white text-[#1b2a52] ring-white/35',
      )}
    >
      {ready ? <Check className="size-4" /> : i + 1}
    </span>
  ))
  return (
    <div className="relative aspect-[16/10] select-none overflow-hidden rounded-3xl bg-[#f3f5f9]" onMouseLeave={() => setHl(null)}>
      {after && <img src={after} alt={`An updated ${room.word} nearby`} className="absolute inset-0 size-full object-cover" />}
      <div className="absolute inset-0" style={after ? { clipPath: `inset(0 ${100 - pos}% 0 0)` } : undefined}>
        <img src={room.photo} alt={`Your ${room.word} today`} className="size-full object-cover" />
        {pins}
      </div>
      {after ? (
        <>
          <span className="pointer-events-none absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1.5 text-[12px] font-medium text-[#1b2a52] backdrop-blur-md">Your {room.word} today</span>
          <span className="pointer-events-none absolute right-4 top-4 rounded-full bg-[#1b2a52]/85 px-3 py-1.5 text-[12px] font-medium text-white backdrop-blur-md">Updated example nearby</span>
          {/* the handle */}
          <span className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_12px_rgba(0,0,0,0.3)]" style={{ left: `${pos}%` }}>
            <span className="absolute left-1/2 top-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-[#1b2a52] shadow-[0_6px_20px_rgba(16,24,40,0.3)]">
              <ChevronsLeftRight className="size-5" />
            </span>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={pos}
            onChange={(e) => setPos(+e.target.value)}
            aria-label={`Compare your ${room.word} with an updated example`}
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
      <SectionHead
        title={ready ? 'What’s already working' : 'Top renovation opportunities'}
        text={
          ready
            ? 'From your photos, compared with homes that sold nearby.'
            : room.neighborPhoto
              ? 'From your photos, compared with homes that sold nearby. Drag across the photo to see an updated example.'
              : 'From your photos, compared with homes that sold nearby. Each one is numbered on the room.'
        }
      />
      <BeforeAfter room={room} hl={hl} setHl={setHl} />
      <ol className="grid grid-cols-1 gap-x-12 @min-[720px]:grid-cols-2">
        {room.findings.map((f, i) => (
          <li
            key={f.title}
            onMouseEnter={() => setHl(i)}
            onMouseLeave={() => setHl(null)}
            className={cn('flex gap-4 border-t border-[#eef0f4] py-5 transition-opacity', hl !== null && hl !== i && 'opacity-45')}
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
    </section>
  )
}

/* ---------- homes nearby, opened side by side ---------- */

function Neighbors({ room }: { room: PlanRoom }) {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <section className="flex flex-col gap-8">
      <SectionHead title="Compare with homes nearby" text={`Updated homes that sold recently, best condition first. Open one to see its ${room.word} next to yours.`} />
      <div className="grid grid-cols-1 gap-6 @min-[640px]:grid-cols-3 @min-[640px]:gap-5">
        {NEIGHBORS.map((c, i) => (
          <button key={c.address} onClick={() => setOpen(i)} className="group flex flex-col gap-3.5 text-left">
            <span className="relative block aspect-[4/3] overflow-hidden rounded-2xl bg-[#f3f5f9]">
              <img src={c.photo} alt={c.address} className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
              <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[12px] font-medium text-[#1b2a52] backdrop-blur-md">{c.condition}</span>
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-[16px] font-medium leading-6">{c.address}</span>
              <span className="text-[13px] leading-5 text-[#8f94a1]">
                Sold {c.price} · {c.distMi} mi away
              </span>
            </span>
            <span className="flex items-center justify-between border-t border-[#eef0f4] pt-3 text-[14px]">
              <span className="tabular-nums text-[#5b5f6e]">{money(perFt(c))}/ft²</span>
              <span className="flex items-center gap-1 font-medium text-[var(--blue)] group-hover:underline">
                Compare <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </span>
          </button>
        ))}
      </div>
      <Versus room={room} />
      {open !== null && <CompareModal room={room} start={open} onClose={() => setOpen(null)} />}
    </section>
  )
}

/** What differs, feature by feature, ending with what each sold for per square foot. */
function Versus({ room, c }: { room: PlanRoom; c?: Neighbor }) {
  const avg = NEIGHBORS.reduce((s, n) => s + perFt(n), 0) / NEIGHBORS.length
  return (
    <div className="flex flex-col text-[14px] leading-[22px]">
      <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)] gap-4 pb-3 text-[12px] font-medium uppercase tracking-[0.06em] text-[#8f94a1]">
        <span />
        <span>Your home</span>
        <span>{c ? c.address : 'Updated homes nearby'}</span>
      </div>
      {room.versus.map((v) => (
        <div key={v.feature} className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)] items-start gap-4 border-t border-[#eef0f4] py-3.5">
          <span className="font-medium text-[#1b2a52]">{v.feature}</span>
          <span className="text-[#5b5f6e]">{v.yours}</span>
          <span className="flex items-start gap-2 text-[#1b2a52]">
            <Check className="mt-[3px] size-4 shrink-0 text-[var(--green)]" />
            {v.theirs}
          </span>
        </div>
      ))}
      <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)] items-start gap-4 border-t border-[#eef0f4] py-3.5">
        <span className="font-medium text-[#1b2a52]">Price per ft²</span>
        <span className="tabular-nums text-[#5b5f6e]">About {money(HOME_PER_FT)} today</span>
        <span className="font-medium tabular-nums text-[#1b2a52]">{c ? `${money(perFt(c))} sold` : `About ${money(avg)} on average`}</span>
      </div>
    </div>
  )
}

function CompareModal({ room, start, onClose }: { room: PlanRoom; start: number; onClose: () => void }) {
  const [n, setN] = useState(start)
  const c = NEIGHBORS[n]
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setN((i) => (i + 1) % NEIGHBORS.length)
      if (e.key === 'ArrowLeft') setN((i) => (i + NEIGHBORS.length - 1) % NEIGHBORS.length)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])
  const theirs = room.neighborPhoto ?? c.photo ?? room.photo
  return createPortal(
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-[#1b1f4f]/40 backdrop-blur-[2px] sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Your ${room.word} and ${c.address}`}
        onClick={(e) => e.stopPropagation()}
        className="rp-menu flex max-h-[94dvh] w-full max-w-[1080px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-[0_24px_60px_-12px_rgba(27,31,79,0.35)] sm:rounded-3xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#eef0f4] px-6 py-4">
          <h2 className="text-[18px] font-medium leading-7 text-[#1b2a52]">Compare {room.word}s</h2>
          <div className="flex items-center gap-3">
            <div className="flex gap-1 rounded-full bg-[#f3f5f9] p-1" role="radiogroup" aria-label="Nearby home">
              {NEIGHBORS.map((h, i) => (
                <button
                  key={h.address}
                  role="radio"
                  aria-checked={n === i}
                  onClick={() => setN(i)}
                  className={cn('rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors', n === i ? 'bg-[#1b2a52] text-white' : 'text-[#5b5f6e] hover:text-[#1b2a52]')}
                >
                  {h.address}
                </button>
              ))}
            </div>
            <button onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full text-[#5b5f6e] transition-colors hover:bg-[var(--line-soft)]">
              <X className="size-5" />
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-8 overflow-y-auto p-6">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <figure className="flex flex-col gap-3">
              <img src={room.photo} alt={`Your ${room.word}`} className="aspect-[4/3] w-full rounded-2xl object-cover" />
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
            <figure key={c.address} className="flex flex-col gap-3">
              <img src={theirs} alt={`The ${room.word} at ${c.address}`} className="aspect-[4/3] w-full rounded-2xl object-cover" />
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
          <Versus room={room} c={c} />
        </div>
      </div>
    </div>,
    document.body,
  )
}

/* ---------- what it costs ---------- */

function Costs({ room }: { room: PlanRoom }) {
  const lines = [...room.costs].sort((a, b) => b.cost - a.cost)
  return (
    <section id="room-costs" className="flex scroll-mt-8 flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHead title="Cost breakdown" text="Estimated from local contractor pricing. Your final quote comes after a home visit." />
        <div className="flex flex-col items-start @min-[640px]:items-end">
          <span className="text-[13px] text-[#8f94a1]">Total for your {room.word}</span>
          <span className="text-[30px] font-medium leading-9 tabular-nums text-[#1b2a52]">{money(room.cost)}</span>
        </div>
      </div>
      {/* the whole cost as one bar, each line its share */}
      <div className="flex h-3 gap-[3px] overflow-hidden rounded-full">
        {lines.map((l, i) => (
          <span key={l.item} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(l.cost / room.cost) * 100}%`, background: SHADES[i] }} title={`${l.item}: ${money(l.cost)}`} />
        ))}
      </div>
      <ul className="grid grid-cols-1 gap-x-12 @min-[720px]:grid-cols-2">
        {lines.map((l, i) => (
          <li key={l.item} className="flex items-center gap-3 border-b border-[#eef0f4] py-3.5 text-[15px]">
            <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: SHADES[i] }} />
            <span className="min-w-0 flex-1 truncate">{l.item}</span>
            <span className="text-[13px] tabular-nums text-[#8f94a1]">{Math.round((l.cost / room.cost) * 100)}%</span>
            <span className="w-[76px] text-right font-medium tabular-nums">{money(l.cost)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ---------- the breakdown sheet: every room, then the plan's totals ---------- */

function Sheet({ room, open }: { room: PlanRoom; open: (r: Room) => void }) {
  const [call, setCall] = useState(false)
  return (
    <div className="flex flex-col rounded-2xl ring-1 ring-inset ring-[#e6e9f0]">
      <div className="flex items-baseline justify-between px-5 pb-2 pt-5">
        <span className="text-[16px] font-medium">Renovation breakdown</span>
        <span className="text-[12px] text-[#8f94a1]">Cost · Value</span>
      </div>
      <ul className="flex flex-col gap-0.5 px-2">
        {PLAN.map((r) => {
          const on = r.key === room.key
          return (
            <li key={r.key}>
              <button
                onClick={() => open(r.key)}
                aria-current={on ? 'page' : undefined}
                className={cn('relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors', on ? 'bg-[#f3f5f9]' : 'hover:bg-[#f6f8fc]')}
              >
                {on && <span className="absolute inset-y-3 left-0 w-[3px] rounded-full bg-[#1b2a52]" />}
                <img src={r.photo} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className={cn('text-[15px] leading-[22px]', on ? 'font-medium text-[#1b2a52]' : 'text-[var(--ink)]')}>{r.name}</span>
                  <span className="text-[12px] leading-[18px] text-[#8f94a1]">{r.cost ? `${SCALE[r.from - 1]} → ${SCALE[r.to - 1]}` : `${SCALE[r.from - 1]} · No work needed`}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end tabular-nums">
                  <span className="text-[15px] leading-[22px]">{r.cost ? short(r.cost) : '$0'}</span>
                  <span className="text-[12px] font-medium leading-[18px] text-[var(--green)]">{r.value ? `+${short(r.value)}` : '—'}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {/* the totals, like the bottom of a statement */}
      <dl className="mx-5 mt-3 flex flex-col gap-2.5 border-t border-dashed border-[#dfe3ec] py-4 text-[14px] leading-5">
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
        <div className="flex justify-between gap-4 border-t border-[#eef0f4] pt-2.5">
          <dt className="font-medium text-[var(--ink)]">After renovation value</dt>
          <dd className="font-semibold tabular-nums text-[#1b2a52]">{money(ARV)}</dd>
        </div>
      </dl>
      {/* how Revive helps, and the one way forward */}
      <div className="flex flex-col gap-3.5 rounded-b-2xl bg-[#f6f8fc] px-5 py-5">
        <p className="text-[13px] leading-5 text-[#5b5f6e]">Revive manages design, permits and construction with vetted local teams, and can cover the cost until you sell.</p>
        <button
          onClick={() => setCall(true)}
          className="group flex h-11 items-center justify-center gap-2 rounded-xl bg-white text-[15px] font-medium text-[#1b2a52] ring-1 ring-inset ring-[#cfd6e4] transition-colors hover:bg-[#1b2a52] hover:text-white hover:ring-[#1b2a52]"
        >
          Explore this opportunity <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>
      {call && <ScheduleCallDialog onClose={() => setCall(false)} />}
    </div>
  )
}

function HomeLine() {
  return (
    <div className="flex items-center gap-3.5">
      <img src={HOME.photos[0].src} alt={HOME.photos[0].alt} className="size-14 rounded-xl object-cover" />
      <span className="flex flex-col">
        <span className="text-[16px] font-medium leading-6">{HOME.address}</span>
        <span className="text-[13px] leading-5 text-[#8f94a1]">{HOME_FACTS.city}</span>
      </span>
    </div>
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
  const back = (
    <button onClick={close} className="group flex items-center gap-2 self-start text-[14px] font-medium text-[#5b5f6e] transition-colors hover:text-[#1b2a52]">
      <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" /> Back to your report
    </button>
  )
  return (
    <div ref={page} className="h-dvh overflow-y-auto bg-white font-sans text-[var(--ink)] lg:grid lg:grid-cols-[392px_minmax(0,1fr)] lg:overflow-hidden">
      {/* left: stays in place */}
      <aside className="hidden lg:flex lg:h-dvh lg:flex-col lg:gap-6 lg:overflow-y-auto lg:pb-8 lg:pl-10 lg:[scrollbar-width:none]">
        <div className="flex h-[104px] shrink-0 items-center">
          <div className="flex">
            <ReportLogo />
          </div>
        </div>
        <HomeLine />
        <Sheet room={room} open={open} />
      </aside>
      {/* right: scrolls */}
      <div ref={pane} className="min-w-0 px-4 sm:px-10 lg:h-dvh lg:overflow-y-auto lg:pl-12 lg:pr-10">
        <div className="flex h-[76px] items-center lg:h-[104px]">
          <span className="lg:hidden">
            <ReportLogo />
          </span>
          <span className="hidden lg:block">{back}</span>
        </div>
        <div className="mx-auto flex max-w-[1080px] flex-col gap-6 pb-24 lg:mx-0">
          <div className="flex flex-col gap-4 lg:hidden">
            {back}
            <RoomChips room={room} open={open} />
          </div>
          <div key={room.key} className="@container flex animate-[roomIn_400ms_ease-out] flex-col gap-16 lg:gap-20">
            <Header room={room} toCosts={toCosts} />
            <Opportunities room={room} />
            <Neighbors room={room} />
            {room.cost > 0 && <Costs room={room} />}
          </div>
          <div className="mt-10 flex flex-col gap-6 lg:hidden">
            <HomeLine />
            <Sheet room={room} open={open} />
          </div>
        </div>
      </div>
    </div>
  )
}
