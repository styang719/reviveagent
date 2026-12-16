import { ArrowLeft, ArrowRight, Check, Images } from 'lucide-react'
import { useState } from 'react'
import { ScheduleCallDialog } from '@/components/report/ScheduleCall'
import type { Room } from '@/components/report/CompareDialog'
import { PLAN, type PlanRoom } from '@/data/improvePlan'
import { ADDED, AS_IS, COST, SCALE } from '@/data/renovation'
import { COMPS, HOME, HOME_FACTS } from '@/data/reportHome'
import { cn } from '@/lib/utils'

// One room's improvement plan, a page of its own opened from the report's condition cards. It reads top to
// bottom: the headline (what the room could add), the few figures behind it, where the opportunity lies on
// the room's own photo, how it compares with updated homes nearby, what the work costs, then the whole plan.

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
const HOME_PER_FT = AS_IS / sqft(HOME_FACTS.sqft)

// navy shades for the cost bar, darkest for the biggest line
const SHADES = ['#1b2a52', '#2f4374', '#475b8d', '#6577a6', '#8796bd', '#aab5d2', '#cbd2e5']

function SectionHead({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-[22px] font-medium leading-8">{title}</h3>
      <p className="max-w-[620px] text-[15px] leading-6 text-[#5b5f6e]">{text}</p>
    </div>
  )
}

/* ---------- the headline and its figures ---------- */

function Headline({ room }: { room: PlanRoom }) {
  const ready = room.cost === 0
  return (
    <header className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <span className="text-[13px] font-medium uppercase tracking-[0.08em] text-[#8f94a1]">{HOME.address} · {room.name} plan</span>
        <h1 className="max-w-[900px] text-[30px] font-medium leading-[38px] tracking-[-0.015em] @min-[640px]:text-[38px] @min-[640px]:leading-[48px] @min-[960px]:text-[46px] @min-[960px]:leading-[56px]">
          {ready ? (
            <>Your {room.word} already match the homes that sold best nearby.</>
          ) : (
            <>
              Updating your {room.word} could add <span className="text-[var(--green)]">+{money(room.value)}</span> to your home’s value.
            </>
          )}
        </h1>
        <p className="max-w-[680px] text-[17px] leading-[28px] text-[#5b5f6e]">{room.summary}</p>
      </div>
      {/* the figures behind the headline, as a quiet band rather than boxes */}
      <dl className="grid grid-cols-2 gap-y-6 border-y border-[#e9ecf2] py-6 @min-[720px]:grid-cols-4 @min-[720px]:divide-x @min-[720px]:divide-[#e9ecf2]">
        <Figure label="Estimated cost" value={ready ? '$0' : money(room.cost)} />
        <Figure label="Return on investment" value={ready ? '—' : `${roi(room.cost, room.value)}%`} note={ready ? undefined : `About $${(room.value / room.cost).toFixed(2)} for every $1`} />
        <Figure label="Typical timeline" value={room.weeks} />
        <div className="flex flex-col gap-1.5 @min-[720px]:pl-8">
          <dt className="text-[13px] text-[#8f94a1]">Condition</dt>
          <dd className="flex flex-col gap-1.5">
            <span className="flex items-center gap-2 text-[20px] font-medium leading-7">
              {SCALE[room.from - 1]}
              {!ready && (
                <>
                  <ArrowRight className="size-4 text-[#8f94a1]" />
                  <span className="text-[var(--green)]">{SCALE[room.to - 1]}</span>
                </>
              )}
            </span>
          </dd>
        </div>
      </dl>
    </header>
  )
}

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex flex-col gap-1.5 [&:not(:first-child)]:@min-[720px]:pl-8">
      <dt className="text-[13px] text-[#8f94a1]">{label}</dt>
      <dd className="text-[20px] font-medium leading-7 tabular-nums text-[#1b2a52]">{value}</dd>
      {note && <dd className="text-[13px] leading-5 text-[#8f94a1]">{note}</dd>}
    </div>
  )
}

/* ---------- where the opportunity lies, pinned on the room's photo ---------- */

function Opportunities({ room }: { room: PlanRoom }) {
  const [hl, setHl] = useState<number | null>(null)
  const ready = room.cost === 0
  return (
    <section className="flex flex-col gap-8">
      <SectionHead
        title={ready ? 'What’s already working' : 'Where the opportunity lies'}
        text={ready ? 'What we saw in your photos that buyers nearby look for.' : 'What we found in your photos, numbered on the room so you can see each one.'}
      />
      <div className="grid grid-cols-1 items-start gap-8 @min-[900px]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] @min-[900px]:gap-12">
        <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-[#f3f5f9]" onMouseLeave={() => setHl(null)}>
          <img src={room.photo} alt={`Your ${room.word}`} className="size-full object-cover" />
          {room.findings.map((f, i) => (
            <button
              key={f.title}
              onMouseEnter={() => setHl(i)}
              onFocus={() => setHl(i)}
              onBlur={() => setHl(null)}
              aria-label={f.title}
              style={{ left: `${f.at[0]}%`, top: `${f.at[1]}%` }}
              className={cn(
                'absolute grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-[13px] font-semibold shadow-[0_4px_14px_rgba(16,24,40,0.28)] ring-4 transition-[transform,background-color,color] duration-200',
                hl === i ? 'scale-110 bg-[#1b2a52] text-white ring-white/70' : 'bg-white text-[#1b2a52] ring-white/35',
              )}
            >
              {ready ? <Check className="size-4" /> : i + 1}
            </button>
          ))}
          <span className="absolute bottom-4 right-4 flex items-center gap-1.5 rounded-full bg-[#25262c8c] px-3 py-1.5 text-[12px] font-medium text-white backdrop-blur-md">
            <Images className="size-3.5" /> {room.photos} photos
          </span>
        </div>
        <ol className="flex flex-col">
          {room.findings.map((f, i) => (
            <li
              key={f.title}
              onMouseEnter={() => setHl(i)}
              onMouseLeave={() => setHl(null)}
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
                  {!ready && i === 0 && <span className="rounded-full bg-[#dff1ed] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#0b4f47]">Biggest impact</span>}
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

/* ---------- next to the neighbors ---------- */

function Neighbors({ room }: { room: PlanRoom }) {
  const [n, setN] = useState(0)
  const c = NEIGHBORS[n]
  const theirPerFt = price(c.price) / sqft(c.sqft)
  const ready = room.cost === 0
  return (
    <section className="flex flex-col gap-8 rounded-[28px] bg-[#f6f8fc] p-6 @min-[640px]:p-10">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <SectionHead title="Compare with your neighbors" text={`Your ${room.word} next to updated homes that sold nearby.`} />
        {/* which neighbor: the best-condition updated homes, closest first */}
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Nearby home">
          {NEIGHBORS.map((h, i) => (
            <button
              key={h.address}
              role="radio"
              aria-checked={n === i}
              onClick={() => setN(i)}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors',
                n === i ? 'bg-[#1b2a52] text-white' : 'bg-white text-[#5b5f6e] ring-1 ring-inset ring-[#e3e7ef] hover:text-[#1b2a52]',
              )}
            >
              {h.address}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 @min-[640px]:gap-5">
        <Photo src={room.photo} label={`Your ${room.word}`} sub={SCALE[room.from - 1]} />
        <Photo key={c.address} src={room.neighborPhoto ?? c.photo ?? room.photo} label={c.address} sub={`${c.condition} · Sold ${c.price}`} teal />
      </div>

      {/* what differs, row by row */}
      <div className="flex flex-col">
        <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)] gap-4 pb-3 text-[12px] font-medium uppercase tracking-[0.06em] text-[#8f94a1]">
          <span />
          <span>Your home</span>
          <span>Updated homes nearby</span>
        </div>
        {room.versus.map((v) => (
          <div key={v.feature} className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)] items-start gap-4 border-t border-[#e6e9f0] py-3.5 text-[14px] leading-[22px]">
            <span className="font-medium text-[#1b2a52]">{v.feature}</span>
            <span className="text-[#5b5f6e]">{v.yours}</span>
            <span className="flex items-start gap-2 text-[#1b2a52]">
              <Check className="mt-[3px] size-4 shrink-0 text-[var(--green)]" />
              {v.theirs}
            </span>
          </div>
        ))}
      </div>

      {/* the money side of the comparison, as one sentence */}
      <p className="border-t border-[#e6e9f0] pt-6 text-[16px] leading-[26px] text-[#1b2a52]">
        {ready ? (
          <>Updated homes nearby sold for about </>
        ) : (
          <>{c.address} sold for </>
        )}
        <span className="font-semibold tabular-nums">{money(theirPerFt)}/ft²</span>, compared with about{' '}
        <span className="font-semibold tabular-nums">{money(HOME_PER_FT)}/ft²</span> for your home as it is today.
      </p>
    </section>
  )
}

function Photo({ src, label, sub, teal }: { src: string; label: string; sub: string; teal?: boolean }) {
  return (
    <figure className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-white">
      <img src={src} alt={label} className="size-full object-cover" />
      <figcaption className="absolute inset-x-0 bottom-0 flex flex-col gap-0.5 bg-gradient-to-t from-black/65 via-black/25 to-transparent px-4 pb-3.5 pt-10 text-white">
        <span className="truncate text-[14px] font-medium leading-5">{label}</span>
        <span className={cn('flex items-center gap-1.5 text-[12px] leading-4', teal ? 'text-[#8ff0de]' : 'text-white/75')}>{sub}</span>
      </figcaption>
    </figure>
  )
}

/* ---------- what it costs ---------- */

function Costs({ room }: { room: PlanRoom }) {
  const lines = [...room.costs].sort((a, b) => b.cost - a.cost)
  return (
    <section className="flex flex-col gap-8">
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

/* ---------- the whole plan, and on to the next room ---------- */

function WholePlan({ room, open }: { room: PlanRoom; open: (r: Room) => void }) {
  const [call, setCall] = useState(false)
  const next = PLAN[(PLAN.findIndex((r) => r.key === room.key) + 1) % PLAN.length]
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-8 rounded-[28px] bg-[#1b2a52] p-6 text-white @min-[640px]:p-10">
        <div className="flex flex-col gap-6 @min-[900px]:flex-row @min-[900px]:items-end @min-[900px]:justify-between">
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium uppercase tracking-[0.08em] text-white/55">Your whole plan</span>
            <h3 className="max-w-[560px] text-[24px] font-medium leading-8">
              {PLAN.filter((r) => r.cost).length} rooms, one team, about <span className="tabular-nums">{money(COST)}</span> in all.
            </h3>
          </div>
          <button
            onClick={() => setCall(true)}
            className="group flex h-12 shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-white px-6 text-[15px] font-medium text-[#1b2a52] transition-colors hover:bg-[#eef1f7] @min-[900px]:self-auto"
          >
            Schedule a home visit <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
        {/* each room's share of the plan */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-5 border-t border-white/15 pt-6 @min-[720px]:grid-cols-4">
          {PLAN.map((r) => (
            <button key={r.key} onClick={() => open(r.key)} className="group flex flex-col gap-1 text-left">
              <span className={cn('flex items-center gap-1.5 text-[13px]', r.key === room.key ? 'text-white' : 'text-white/55 group-hover:text-white')}>
                {r.key === room.key && <span className="size-1.5 rounded-full bg-[#7fe0d0]" />}
                {r.name}
              </span>
              <span className="text-[18px] font-medium tabular-nums">{r.cost ? short(r.cost) : '$0'}</span>
              <span className="text-[13px] tabular-nums text-[#7fe0d0]">{r.value ? `+${short(r.value)} value` : 'Market ready'}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-x-10 gap-y-2 text-[14px] text-white/70">
          <span>
            Potential value increase <span className="font-semibold tabular-nums text-white">+{money(ADDED)}</span>
          </span>
          <span>
            Return on investment <span className="font-semibold tabular-nums text-white">{roi(COST, ADDED)}%</span>
          </span>
          <span>Flexible funding, including deferring costs until you sell.</span>
        </div>
      </div>
      <button onClick={() => open(next.key)} className="group flex items-center justify-end gap-4 self-end text-right">
        <span className="flex flex-col">
          <span className="text-[13px] text-[#8f94a1]">Next room</span>
          <span className="text-[20px] font-medium leading-7 group-hover:underline">{next.name}</span>
        </span>
        <img src={next.photo} alt="" className="size-14 rounded-2xl object-cover" />
        <ArrowRight className="size-5 text-[#1b2a52] transition-transform group-hover:translate-x-1" />
      </button>
      {call && <ScheduleCallDialog onClose={() => setCall(false)} />}
    </section>
  )
}

/** The page's own bar: the way back on the left, the rooms on the right. It stays at the top while reading. */
function RoomBar({ room, open, close }: { room: PlanRoom; open: (r: Room) => void; close: () => void }) {
  return (
    <div className="sticky top-0 z-20 -mx-4 flex flex-col gap-3 bg-white px-4 py-3 sm:-mx-10 sm:px-10 md:flex-row md:items-center md:justify-between">
      <button onClick={close} className="group flex shrink-0 items-center gap-2 self-start text-[14px] font-medium text-[#5b5f6e] transition-colors hover:text-[#1b2a52] md:self-auto">
        <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" /> Back to your report
      </button>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0">
        {PLAN.map((r) => (
          <button
            key={r.key}
            onClick={() => open(r.key)}
            aria-current={r.key === room.key ? 'page' : undefined}
            className={cn(
              'flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-3.5 text-[14px] font-medium transition-colors',
              r.key === room.key ? 'bg-[#1b2a52] text-white' : 'bg-[#f3f5f9] text-[#5b5f6e] hover:bg-[#e9ecf2] hover:text-[#1b2a52]',
            )}
          >
            <img src={r.photo} alt="" className="size-7 rounded-full object-cover" />
            {r.name}
          </button>
        ))}
      </div>
    </div>
  )
}

export function RoomPlan({ room: key, open, close }: { room: Room; open: (r: Room) => void; close: () => void }) {
  const room = PLAN.find((r) => r.key === key) ?? PLAN[0]
  return (
    <div className="@container">
      <RoomBar room={room} open={open} close={close} />
      <div key={room.key} className="mt-8 flex animate-[roomIn_400ms_ease-out] flex-col gap-16 pb-24 lg:mt-10 lg:gap-20">
        <Headline room={room} />
        <Opportunities room={room} />
        <Neighbors room={room} />
        {room.cost > 0 && <Costs room={room} />}
        <WholePlan room={room} open={open} />
      </div>
    </div>
  )
}
