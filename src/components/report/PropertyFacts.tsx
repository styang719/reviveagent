import { Bath, BedDouble, ChevronRight, Home as HomeIcon, Trees, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { HOME, HOME_FACTS } from '@/data/reportHome'
import { cn } from '@/lib/utils'

/** The home's key facts on one line, each with a small icon. */
export function FactsLine({ className }: { className?: string }) {
  const f = HOME_FACTS
  const items = [
    { Icon: BedDouble, text: `${f.beds} bd` },
    { Icon: Bath, text: `${f.baths} ba` },
    { Icon: HomeIcon, text: `${f.sqft} ft²` },
    { Icon: Trees, text: `${f.lot} ft² lot` },
  ]
  return (
    <ul className={cn('flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[13px] leading-5 text-[var(--ink)]', className)}>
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

function DetailsDialog({ onClose }: { onClose: () => void }) {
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
        <div className="flex items-start gap-4 border-b border-[#eef0f4] p-6 pb-5">
          <img src={HOME.photos[0].src} alt="" className="h-14 w-20 shrink-0 rounded-xl object-cover" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 className="text-[20px] font-medium leading-7">{HOME.address}</h2>
            <p className="text-[14px] leading-5 text-[#5b5f6e]">{HOME_FACTS.city}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full text-[#5b5f6e] transition-colors hover:bg-[var(--line-soft)]">
            <X className="size-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-6 pt-5">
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
        </div>
      </div>
    </div>
  )
}
