import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Images } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ReportHeader } from '@/components/report/ReportHeader'
import { ScheduleCallDialog } from '@/components/report/ScheduleCall'
import { PLAN, type PlanRoom } from '@/data/improvePlan'
import { ADDED, COST, SCALE } from '@/data/renovation'
import { HOME } from '@/data/reportHome'
import { cn } from '@/lib/utils'

// The improvement plan as its own page, opened from a "Condition by area" card: the chosen room's condition,
// where its opportunity lies and what the work costs, with the other rooms and the whole plan's total beside it.

const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US')
const short = (n: number) => (n >= 1e6 ? `$${+(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3)}K`)
const roi = (cost: number, value: number) => Math.round(((value - cost) / cost) * 100)

function Dots({ level, tone }: { level: number; tone: 'navy' | 'teal' }) {
  return (
    <span className="flex gap-1" aria-label={`${SCALE[level - 1]}, ${level} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={cn('size-2 rounded-full', i <= level ? (tone === 'navy' ? 'bg-[#1b2a52]' : 'bg-[var(--green)]') : 'bg-[#e3e7ef]')} />
      ))}
    </span>
  )
}

/* ---------- left: the rooms, and the whole plan ---------- */

function RoomList({ room, go }: { room: PlanRoom; go: (r: PlanRoom) => void }) {
  return (
    <nav aria-label="Rooms" className="grid grid-cols-2 gap-2 lg:grid-cols-1">
      {PLAN.map((r) => {
        const on = r.key === room.key
        return (
          <button
            key={r.key}
            onClick={() => go(r)}
            aria-current={on ? 'page' : undefined}
            className={cn(
              'flex items-center gap-3 rounded-2xl p-2.5 text-left transition-colors lg:gap-4 lg:p-3',
              on ? 'bg-[#1b2a52] text-white shadow-[0_6px_16px_rgba(27,42,82,0.18)]' : 'hover:bg-[#f3f5f9]',
            )}
          >
            <img src={r.photo} alt="" className="size-11 shrink-0 rounded-xl object-cover lg:size-14" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[15px] font-medium leading-6 lg:text-[16px]">{r.name}</span>
              <span className={cn('truncate text-[13px] leading-5', on ? 'text-white/65' : 'text-[#8f94a1]')}>{r.cost ? 'Needs updates' : 'Market ready'}</span>
            </span>
            <span className="hidden shrink-0 flex-col items-end lg:flex">
              <span className="text-[15px] font-medium tabular-nums">{r.cost ? short(r.cost) : '$0'}</span>
              <span className={cn('text-[13px] font-medium tabular-nums', on ? 'text-[#7fe0d0]' : 'text-[var(--green)]')}>{r.value ? `+${short(r.value)}` : '—'}</span>
            </span>
          </button>
        )
      })}
    </nav>
  )
}

function PlanTotal() {
  const [call, setCall] = useState(false)
  return (
    <div className="flex flex-col gap-5 rounded-3xl bg-[#f3f5f9] p-5 lg:p-6">
      <div className="flex flex-col gap-1">
        <span className="text-[13px] font-medium uppercase tracking-[0.06em] text-[#8f94a1]">Your whole plan</span>
        <span className="text-[14px] leading-5 text-[#5b5f6e]">All {PLAN.filter((r) => r.cost).length} rooms that need work, together.</span>
      </div>
      <dl className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-[14px] text-[#5b5f6e]">Estimated investment</dt>
          <dd className="text-[22px] font-medium tabular-nums text-[#1b2a52]">{money(COST)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-[14px] text-[#5b5f6e]">Potential value increase</dt>
          <dd className="text-[18px] font-medium tabular-nums text-[var(--green)]">+{money(ADDED)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-t border-[#e3e7ef] pt-3">
          <dt className="text-[14px] text-[#5b5f6e]">Return on investment</dt>
          <dd className="text-[16px] font-semibold tabular-nums text-[#1b2a52]">{roi(COST, ADDED)}%</dd>
        </div>
      </dl>
      <div className="flex flex-col gap-2.5">
        <button
          onClick={() => setCall(true)}
          className="group flex h-12 items-center justify-center gap-2 rounded-xl bg-[#1b2a52] px-5 text-[15px] font-medium text-white transition-colors hover:bg-[#24366a]"
        >
          Schedule a home visit <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </button>
        <span className="text-center text-[13px] text-[#8f94a1]">Flexible funding, including deferring costs until you sell.</span>
      </div>
      {call && <ScheduleCallDialog onClose={() => setCall(false)} />}
    </div>
  )
}

/* ---------- right: the chosen room ---------- */

function Stat({ label, value, note, tone }: { label: string; value: string; note: string; tone?: 'teal' }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-2xl border border-[#e3e7ef] p-5">
      <span className="text-[13px] text-[#5b5f6e]">{label}</span>
      <span className={cn('text-[26px] font-medium leading-8 tabular-nums', tone === 'teal' ? 'text-[var(--green)]' : 'text-[#1b2a52]')}>{value}</span>
      <span className="text-[13px] leading-5 text-[#8f94a1]">{note}</span>
    </div>
  )
}

function RoomDetail({ room }: { room: PlanRoom }) {
  const ready = room.cost === 0
  const top = Math.max(...room.costs.map((c) => c.cost), 1)
  return (
    <div className="flex flex-col gap-12">
      {/* the room, its condition and what updating it is worth */}
      <section className="grid grid-cols-1 gap-6 @min-[760px]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] @min-[760px]:gap-10">
        <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-[#f3f5f9]">
          <img src={room.photo} alt={`Your ${room.word}`} className="size-full object-cover" />
          <span className="absolute bottom-4 right-4 flex items-center gap-1.5 rounded-full bg-[#25262c8c] px-3 py-1.5 text-[12px] font-medium text-white backdrop-blur-md">
            <Images className="size-3.5" /> {room.photos} photos
          </span>
        </div>
        <div className="flex flex-col justify-center gap-6">
          <div className="flex flex-col gap-2">
            <h2 className="text-[30px] font-medium leading-10">{room.name}</h2>
            <p className="text-[15px] leading-6 text-[#5b5f6e]">{room.summary}</p>
          </div>
          <dl className="flex flex-col gap-3 rounded-2xl bg-[#f6f8fc] p-5">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[14px] text-[#5b5f6e]">Your {room.word} today</dt>
              <dd className="flex items-center gap-2.5">
                <span className="text-[15px] font-medium">{SCALE[room.from - 1]}</span>
                <Dots level={room.from} tone="navy" />
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[14px] text-[#5b5f6e]">Sells best nearby</dt>
              <dd className="flex items-center gap-2.5">
                <span className="text-[15px] font-medium text-[var(--green)]">{SCALE[room.to - 1]}</span>
                <Dots level={room.to} tone="teal" />
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {ready ? (
        <section className="flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-full bg-[#dff1ed] text-[var(--green)]">
              <Check className="size-[18px]" />
            </span>
            <h3 className="text-[20px] font-medium leading-7">Already market ready</h3>
          </div>
          <ul className="grid grid-cols-1 gap-4 @min-[760px]:grid-cols-3">
            {room.findings.map((f) => (
              <li key={f.title} className="flex flex-col gap-1.5 rounded-2xl border border-[#e3e7ef] p-5">
                <span className="text-[16px] font-medium">{f.title}</span>
                <span className="text-[14px] leading-[22px] text-[#5b5f6e]">{f.text}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <>
          <section className="grid grid-cols-1 gap-4 @min-[640px]:grid-cols-3">
            <Stat label="Estimated cost" value={money(room.cost)} note="Design, permits and work" />
            <Stat label="Potential value increase" value={`+${money(room.value)}`} note="From updated homes that sold nearby" tone="teal" />
            <Stat label="Return on investment" value={`${roi(room.cost, room.value)}%`} note={`About $${(room.value / room.cost).toFixed(2)} for every $1`} />
          </section>

          {/* where the opportunity lies */}
          <section className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <h3 className="text-[20px] font-medium leading-7">Where the opportunity lies</h3>
              <p className="text-[14px] leading-5 text-[#5b5f6e]">What we found in your photos, next to the homes that sold best nearby.</p>
            </div>
            <ol className="grid grid-cols-1 gap-4 @min-[760px]:grid-cols-2">
              {room.findings.map((f, i) => (
                <li key={f.title} className="flex gap-4 rounded-2xl border border-[#e3e7ef] p-5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#f3f5f9] text-[13px] font-semibold text-[#1b2a52]">{i + 1}</span>
                  <span className="flex flex-col gap-1 pt-1">
                    <span className="text-[16px] font-medium leading-6">{f.title}</span>
                    <span className="text-[14px] leading-[22px] text-[#5b5f6e]">{f.text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {/* what the work costs */}
          <section className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <h3 className="text-[20px] font-medium leading-7">Cost breakdown</h3>
              <p className="text-[14px] leading-5 text-[#5b5f6e]">Estimated from local contractor pricing. Your final quote comes after a home visit.</p>
            </div>
            <div className="rounded-2xl border border-[#e3e7ef] p-2">
              <ul className="flex flex-col">
                {room.costs.map((c) => (
                  <li key={c.item} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2 px-4 py-3.5 @min-[640px]:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto]">
                    <span className="text-[15px]">{c.item}</span>
                    <span className="order-last col-span-2 h-1.5 overflow-hidden rounded-full bg-[#eef0f4] @min-[640px]:order-none @min-[640px]:col-span-1">
                      <span className="block h-full rounded-full bg-[#1b2a52]" style={{ width: `${(c.cost / top) * 100}%` }} />
                    </span>
                    <span className="w-[84px] text-right text-[15px] font-medium tabular-nums">{money(c.cost)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-1 flex items-center justify-between gap-4 rounded-xl bg-[#f6f8fc] px-4 py-4">
                <span className="text-[15px] font-semibold text-[#1b2a52]">Total for your {room.word}</span>
                <span className="text-[18px] font-semibold tabular-nums text-[#1b2a52]">{money(room.cost)}</span>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  )
}

function Pager({ room, go }: { room: PlanRoom; go: (r: PlanRoom) => void }) {
  const i = PLAN.findIndex((r) => r.key === room.key)
  const prev = PLAN[i - 1]
  const next = PLAN[i + 1]
  const btn = 'group flex min-w-0 flex-1 flex-col gap-0.5 rounded-2xl border border-[#e3e7ef] px-5 py-4 transition-colors hover:border-[#c9ced9] hover:bg-[#f6f8fc]'
  return (
    <div className="flex gap-4 border-t border-[#eef0f4] pt-8">
      {prev ? (
        <button onClick={() => go(prev)} className={cn(btn, 'items-start text-left')}>
          <span className="flex items-center gap-1 text-[13px] text-[#8f94a1]">
            <ChevronLeft className="size-4" /> Previous
          </span>
          <span className="text-[16px] font-medium">{prev.name}</span>
        </button>
      ) : (
        <span className="flex-1" />
      )}
      {next ? (
        <button onClick={() => go(next)} className={cn(btn, 'items-end text-right')}>
          <span className="flex items-center gap-1 text-[13px] text-[#8f94a1]">
            Next <ChevronRight className="size-4" />
          </span>
          <span className="text-[16px] font-medium">{next.name}</span>
        </button>
      ) : (
        <span className="flex-1" />
      )}
    </div>
  )
}

export default function ReportImprove() {
  const { room: key } = useParams()
  const navigate = useNavigate()
  const scroller = useRef<HTMLDivElement>(null)
  const room = PLAN.find((r) => r.key === key)
  // switching rooms replaces the page in history, so Back always returns to the report
  const go = (r: PlanRoom) => navigate(`/report/improve/${r.key}`, { replace: true })
  const back = () => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate('/report'))
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
  }, [key])
  if (!room) return <Navigate to="/report/improve/kitchen" replace />

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-white font-sans text-[var(--ink)] print:block print:h-auto print:overflow-visible">
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto print:overflow-visible">
        <ReportHeader />
        <div className="mx-auto flex max-w-[1980px] flex-col gap-8 px-4 pb-16 pt-2 sm:px-10 lg:gap-10 lg:pt-4">
          <div className="flex items-start gap-4">
            <button onClick={back} aria-label="Back to report" className="mt-1 grid size-10 shrink-0 place-items-center rounded-lg border border-[#b6b9c3] transition-colors hover:bg-[var(--line-soft)]">
              <ArrowLeft className="size-[18px]" />
            </button>
            <div className="flex min-w-0 flex-col gap-1">
              <h1 className="text-[26px] font-medium leading-9">Your home improvement plan</h1>
              <p className="text-[14px] leading-5 text-[#5b5f6e]">
                Based on AI analysis of {HOME.photoCount} photos of {HOME.address}.{' '}
                <Link to="/report" className="font-medium text-[var(--blue)] hover:underline">
                  Back to your report
                </Link>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-14">
            <aside className="flex flex-col gap-6 lg:sticky lg:top-6 lg:self-start">
              <RoomList room={room} go={go} />
              <div className="hidden lg:block">
                <PlanTotal />
              </div>
            </aside>
            <main className="@container flex min-w-0 flex-col gap-12">
              <RoomDetail key={room.key} room={room} />
              <Pager room={room} go={go} />
              <div className="lg:hidden">
                <PlanTotal />
              </div>
            </main>
          </div>
        </div>
      </div>
    </div>
  )
}
