import { ArrowRight, CalendarCheck, Check, ChevronLeft, ChevronRight, Clock, Phone, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import avatar from '@/assets/avatar-michelle.jpg'
import { cn } from '@/lib/utils'

const TIMES = ['9:00 AM', '9:30 AM', '10:00 AM', '11:00 AM', '11:30 AM', '1:00 PM', '2:00 PM', '2:30 PM', '3:30 PM', '4:00 PM', '4:30 PM', '5:00 PM']
const PAGE = 5 // days shown at a time

// the next fourteen weekdays, starting tomorrow
function weekdays() {
  const out: Date[] = []
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  while (out.length < 14) {
    d.setDate(d.getDate() + 1)
    if (d.getDay() !== 0 && d.getDay() !== 6) out.push(new Date(d))
  }
  return out
}

// a steady, made-up set of taken slots per day so the picker looks real
const taken = (day: Date, i: number) => (day.getDate() * 7 + i * 3) % 5 === 0

const dayName = (d: Date) => d.toLocaleDateString('en-US', { weekday: 'short' })
const longDate = (d: Date) => d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

/** A simple booking sheet: pick a day, pick a time, confirm. */
export function ScheduleCallDialog({ onClose }: { onClose: () => void }) {
  const days = useMemo(() => weekdays(), [])
  const [page, setPage] = useState(0)
  const [day, setDay] = useState(0)
  const [time, setTime] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeRef.current?.focus()
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])

  const shown = days.slice(page * PAGE, page * PAGE + PAGE)
  const month = shown[0].toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const chosen = days[day]

  return createPortal(
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-[#1b1f4f]/40 backdrop-blur-[2px] sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Schedule a call"
        onClick={(e) => e.stopPropagation()}
        className="rp-menu flex max-h-[92dvh] w-full max-w-[560px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-[0_24px_60px_-12px_rgba(27,31,79,0.35)] sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-4 px-6 pb-4 pt-6">
          <div className="flex items-center gap-3">
            <img src={avatar} alt="" className="size-12 rounded-full object-cover object-top" />
            <div className="flex flex-col">
              <h2 className="text-[20px] font-medium leading-7 text-[#1b2a52]">{done ? 'You’re all set' : 'Schedule a call'}</h2>
              <span className="text-[14px] text-[#5b5f6e]">with Michelle Phillips, your agent</span>
            </div>
          </div>
          <button ref={closeRef} onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full text-[#5b5f6e] transition-colors hover:bg-[var(--line-soft)]">
            <X className="size-5" />
          </button>
        </div>

        {done ? (
          <div className="flex flex-col gap-5 px-6 pb-6">
            <div className="flex items-center gap-4 rounded-2xl bg-[#f6f8fc] p-5">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#dff1ed] text-[#0b4f47]">
                <CalendarCheck className="size-5" />
              </span>
              <div className="flex flex-col">
                <span className="text-[16px] font-semibold text-[#1b2a52]">{longDate(chosen)}</span>
                <span className="text-[15px] text-[#5b5f6e]">{time} Pacific · 30 minutes</span>
              </div>
            </div>
            <p className="text-[15px] leading-6 text-[#5b5f6e]">Michelle will call you at the number on file. You’ll get a confirmation by email with a link to change the time if you need to.</p>
            <button onClick={onClose} className="flex h-12 items-center justify-center rounded-[12px] bg-[#1b2a52] text-[15px] font-medium text-white transition-colors hover:bg-[#24386b]">
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-6 overflow-y-auto px-6 pb-6">
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-[14px] text-[#5b5f6e]">
                <span className="flex items-center gap-1.5"><Clock className="size-4" /> 30 minutes</span>
                <span className="flex items-center gap-1.5"><Phone className="size-4" /> Phone or video</span>
                <span>No cost, no commitment</span>
              </div>

              {/* date */}
              <section className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-[15px] font-semibold text-[#1b2a52]">{month}</span>
                  <span className="flex gap-1">
                    <button aria-label="Earlier dates" disabled={page === 0} onClick={() => setPage(0)} className="grid size-8 place-items-center rounded-full border border-[#e3e7ef] text-[#1b2a52] transition-colors hover:bg-[#f3f5f9] disabled:opacity-35">
                      <ChevronLeft className="size-4" />
                    </button>
                    <button aria-label="Later dates" disabled={(page + 1) * PAGE >= days.length} onClick={() => setPage((p) => p + 1)} className="grid size-8 place-items-center rounded-full border border-[#e3e7ef] text-[#1b2a52] transition-colors hover:bg-[#f3f5f9] disabled:opacity-35">
                      <ChevronRight className="size-4" />
                    </button>
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Day">
                  {shown.map((d, i) => {
                    const idx = page * PAGE + i
                    const on = idx === day
                    return (
                      <button
                        key={d.toISOString()}
                        role="radio"
                        aria-checked={on}
                        aria-label={longDate(d)}
                        onClick={() => { setDay(idx); setTime(null) }}
                        className={cn(
                          'flex flex-col items-center gap-0.5 rounded-xl border py-3 transition-colors',
                          on ? 'border-[#1b2a52] bg-[#1b2a52] text-white' : 'border-[#e3e7ef] text-[#1b2a52] hover:border-[#1b2a52]',
                        )}
                      >
                        <span className={cn('text-[13px]', on ? 'text-white/75' : 'text-[#8f94a1]')}>{dayName(d)}</span>
                        <span className="text-[20px] font-semibold leading-7">{d.getDate()}</span>
                      </button>
                    )
                  })}
                </div>
              </section>

              {/* time */}
              <section className="flex flex-col gap-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[15px] font-semibold text-[#1b2a52]">{longDate(chosen)}</span>
                  <span className="text-[13px] text-[#8f94a1]">Pacific time</span>
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Time">
                  {TIMES.map((t, i) => {
                    const off = taken(chosen, i)
                    const on = t === time
                    return (
                      <button
                        key={t}
                        role="radio"
                        aria-checked={on}
                        disabled={off}
                        onClick={() => setTime(t)}
                        className={cn(
                          'flex h-11 items-center justify-center gap-1 rounded-[12px] border text-[15px] font-medium tabular-nums transition-colors',
                          on && 'border-[var(--green)] bg-[#dff1ed] text-[#0b4f47]',
                          !on && !off && 'border-[#e3e7ef] text-[#1b2a52] hover:border-[#1b2a52]',
                          off && 'border-transparent bg-[#f6f8fc] text-[#b6bac4] line-through',
                        )}
                      >
                        {on && <Check className="size-4" />}
                        {t}
                      </button>
                    )
                  })}
                </div>
              </section>
            </div>

            <div className="flex flex-col gap-2 border-t border-[#eef0f4] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-[14px] text-[#5b5f6e]">{time ? `${dayName(chosen)}, ${chosen.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} at ${time}` : 'Pick a time that suits you'}</span>
              <button
                disabled={!time}
                onClick={() => setDone(true)}
                className="group flex h-12 items-center justify-center gap-2 rounded-[12px] bg-[#1b2a52] px-6 text-[15px] font-medium text-white transition-colors hover:bg-[#24386b] disabled:cursor-not-allowed disabled:bg-[#c9d0dc]"
              >
                Confirm call <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}
