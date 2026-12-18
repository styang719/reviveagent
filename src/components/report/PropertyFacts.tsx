import { Bath, BedDouble, ChevronRight, Home as HomeIcon, MapPin, Trees, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { HOME, HOME_FACTS } from '@/data/reportHome'
import { AS_IS } from '@/data/renovation'
import { cn } from '@/lib/utils'

/** The home's key facts on one line, each with a small icon. */
export function FactsLine({ className, compact }: { className?: string; compact?: boolean }) {
  const f = HOME_FACTS
  const items = [
    { Icon: BedDouble, text: `${f.beds} bd` },
    { Icon: Bath, text: `${f.baths} ba` },
    { Icon: HomeIcon, text: `${f.sqft} ft²` },
    { Icon: Trees, text: `${f.lot} ft² lot` },
  ]
  // compact: text only, on one line, with dots between
  if (compact)
    return (
      <p className={cn('whitespace-nowrap text-[13px] leading-5 text-[#3d4256]', className)}>
        {items.map(({ text }, i) => (
          <span key={text}>
            {i > 0 && <span className="px-1.5 text-[#b4b9c6]">·</span>}
            {text}
          </span>
        ))}
      </p>
    )
  return (
    <ul className={cn('flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] leading-5 text-[var(--ink)]', className)}>
      {items.map(({ Icon, text }) => (
        <li key={text} className="flex items-center gap-1.5 whitespace-nowrap">
          <Icon className="size-4 text-[#8f94a1]" strokeWidth={1.75} />
          {text}
        </li>
      ))}
    </ul>
  )
}

/** A small text button that opens the full property details. */
export function DetailsButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)} className="flex items-center gap-0.5 self-start text-[13px] font-medium text-[var(--blue)] hover:underline">
        See all property details <ChevronRight className="size-4" />
      </button>
      {open && createPortal(<DetailsDialog onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}

/** The address as a pill in the top bar; it opens the property details. */
// It stays pinned at the top centre while the page scrolls; once scrolled it turns to frosted glass.
export function AddressPill({ glass }: { glass?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <span className="block h-10" aria-hidden />
      <button
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={cn(
          'group fixed left-1/2 top-8 z-[1000] flex h-10 -translate-x-1/2 items-center gap-2 rounded-full border pl-3.5 pr-4 text-[14px] text-[#1b2a52] transition-[background-color,border-color,box-shadow] duration-300',
          glass ? 'border-white/60 bg-white/60 shadow-[0_8px_24px_rgba(16,24,40,0.10)] backdrop-blur-xl backdrop-saturate-150' : 'border-transparent bg-[#f3f5f9] hover:bg-[#e9edf4]',
        )}
      >
        <MapPin className="size-4 text-[#5b5f6e]" strokeWidth={1.75} aria-hidden />
        <span className="font-medium">{HOME.address}</span>
        <span className="text-[#5b5f6e]">{HOME_FACTS.city.split(',')[0]}</span>
        <span className="mx-0.5 h-4 w-px bg-[#d5dae3]" aria-hidden />
        <span className="font-medium text-[var(--blue)] group-hover:underline">Property details</span>
      </button>
      {open && createPortal(<DetailsDialog onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}

const fmt = (n: number) => '$' + Math.round(n).toLocaleString('en-US')

/** The home's sales over time, newest first, with the value today on top. */
function PriceHistory() {
  const events = [
    { what: 'As-is value', when: 'Today', price: AS_IS, note: `+${fmt(AS_IS - 1_985_000)} since last sale` },
    { what: 'Sold', when: 'Jul 26, 2017', price: 1_985_000, note: '+$775,000 (+64%)' },
    { what: 'Sold', when: 'Dec 17, 2003', price: 1_210_000 },
  ]
  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-xl bg-[#f6f8fc] px-4 py-3 text-[14px] text-[#5b5f6e]">
        Up <span className="font-medium text-[var(--green)]">{Math.round((AS_IS / 1_210_000 - 1) * 100)}%</span> since it last sold in 2003
      </p>
      <ol>
        {events.map((e, i) => (
          <li key={e.when} className="flex gap-3.5">
            <div className="flex w-3 flex-col items-center">
              <span className={cn('mt-1 size-2.5 rounded-full', i === 0 ? 'bg-[var(--green)] ring-[3px] ring-[var(--green-soft)]' : 'border-2 border-[#c2ceea] bg-white')} />
              {i < events.length - 1 && <span className="w-[1.5px] flex-1 bg-[var(--brand-primary-border-subtle)]" />}
            </div>
            <div className={cn('flex flex-1 gap-3', i < events.length - 1 && 'pb-5')}>
              <div className="flex flex-1 flex-col">
                <span className="text-[14px] font-medium leading-5">{e.what}</span>
                <span className="text-[13px] text-[#8f94a1]">{e.when}</span>
              </div>
              <div className="flex flex-col items-end font-medium">
                <span className="text-[14px] leading-5 tabular-nums">{fmt(e.price)}</span>
                {e.note && <span className="text-[13px] text-[var(--green)]">{e.note}</span>}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}

const TABS = ['Details', 'Price history'] as const

function DetailsDialog({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Details')
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-[#1b1f4f]/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Property details"
        onClick={(e) => e.stopPropagation()}
        className="rp-menu flex max-h-[88dvh] w-full max-w-[640px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-[0_24px_60px_-12px_rgba(27,31,79,0.35)] sm:rounded-3xl"
      >
        <div className="flex items-start gap-4 p-6 pb-4">
          <img src={HOME.photos[0].src} alt="" className="h-14 w-20 shrink-0 rounded-xl object-cover" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 className="text-[20px] font-medium leading-7">{HOME.address}</h2>
            <p className="text-[14px] leading-5 text-[#5b5f6e]">{HOME_FACTS.city}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full text-[#5b5f6e] transition-colors hover:bg-[var(--line-soft)]">
            <X className="size-5" />
          </button>
        </div>
        <div role="tablist" aria-label="Property details" className="flex gap-6 border-b border-[#eef0f4] px-6">
          {TABS.map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn(
                '-mb-px border-b-2 pb-3 text-[14px] font-medium transition-colors',
                tab === t ? 'border-[#1b2a52] text-[#1b2a52]' : 'border-transparent text-[#8f94a1] hover:text-[#5b5f6e]',
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <div role="tabpanel" className="overflow-y-auto p-6 pt-5">
          {tab === 'Price history' ? (
            <PriceHistory />
          ) : (
          <>
          <FactsLine className="mb-6 rounded-xl bg-[#f6f8fc] px-4 py-3 text-[14px]" />
          <div className="grid grid-cols-1 gap-x-10 gap-y-7 sm:grid-cols-2">
            {HOME_FACTS.groups.map((g) => (
              <section key={g.title} className="flex flex-col gap-2">
                <h3 className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#8f94a1]">{g.title}</h3>
                <dl className="flex flex-col">
                  {g.rows.map(([k, v]) => (
                    <div key={k} className="flex items-baseline justify-between gap-4 border-b border-[#eef0f4] py-2.5 last:border-0">
                      <dt className="text-[14px] text-[#5b5f6e]">{k}</dt>
                      <dd className="text-right text-[14px] font-medium">{v}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
          </>
          )}
        </div>
      </div>
    </div>
  )
}
