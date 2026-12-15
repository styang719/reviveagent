import { ImageOff, Plus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { MapComp } from '@/components/property/MapPhotos'
import { HOME, HOME_FACTS } from '@/data/reportHome'
import { cn } from '@/lib/utils'
import kitchenA from '@/assets/cases/case-4.jpg'
import kitchenB from '@/assets/cases/case-5.jpg'
import livingB from '@/assets/cases/case-6.jpg'

// Compare a comp with the home side by side: the facts, then the photos room by room.

type Room = 'kitchen' | 'bath' | 'interior' | 'exterior'
type Photo = { src: string; room: Room; alt: string }
type Tab = 'about' | 'all' | Room

const TABS: [Tab, string][] = [
  ['about', 'About'],
  ['all', 'All photos'],
  ['kitchen', 'Kitchen'],
  ['bath', 'Bathrooms'],
  ['interior', 'Interiors'],
  ['exterior', 'Exteriors'],
]
const ROOM_WORD: Record<Room, string> = { kitchen: 'kitchen', bath: 'bathroom', interior: 'interior', exterior: 'exterior' }

const [front, kitchen, living, bath] = HOME.photos
const HOME_PHOTOS: Photo[] = [
  { src: front.src, room: 'exterior', alt: 'Front of your home' },
  { src: kitchen.src, room: 'kitchen', alt: 'Your kitchen' },
  { src: living.src, room: 'interior', alt: 'Your living room' },
  { src: bath.src, room: 'bath', alt: 'Your primary bath' },
]
// sample listing photos for the comps: updated (ARV) homes show the newer rooms
const compPhotos = (c: MapComp): Photo[] => [
  { src: c.photo ?? front.src, room: 'exterior', alt: `Front of ${c.address}` },
  { src: c.kind === 'arv' ? kitchenB : kitchenA, room: 'kitchen', alt: `Kitchen at ${c.address}` },
  ...(c.kind === 'arv' ? [{ src: livingB, room: 'interior' as Room, alt: `Living area at ${c.address}` }] : []),
]

const CONDITION_TONE: Record<string, string> = {
  Excellent: 'bg-[var(--green)]',
  Great: 'bg-[var(--green)]',
  Good: 'bg-[#3e62b6]',
  Fair: 'bg-[#b7791f]',
  Poor: 'bg-[#c2413b]',
}

function Gallery({ photos, condition, filter, head, primary }: { photos: Photo[]; condition: string; filter: Tab; head: string; primary?: boolean }) {
  const shown = filter === 'all' ? photos : photos.filter((p) => p.room === filter)
  const [pick, setPick] = useState(0)
  const [prevFilter, setPrevFilter] = useState(filter)
  if (prevFilter !== filter) {
    setPrevFilter(filter)
    setPick(0)
  }
  const main = shown[pick]
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className={cn('truncate rounded-lg px-3 py-1.5 text-center text-[13px] font-medium', primary ? 'bg-[#1b2a52] text-white' : 'bg-[#eef0f4] text-[var(--ink)]')}>{head}</div>
      {main ? (
        <>
          <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-[#eef0f4]">
            <img key={main.src} src={main.src} alt={main.alt} className="rp-pop size-full object-cover" />
            <span className={cn('absolute left-3 top-3 rounded-md px-2 py-1 text-[12px] font-semibold text-white', CONDITION_TONE[condition] ?? 'bg-[#1b2a52]')}>{condition}</span>
          </div>
          {shown.length > 1 && (
            <div className="grid grid-cols-4 gap-2">
              {shown.map((p, i) => (
                <button
                  key={p.src + i}
                  onClick={() => setPick(i)}
                  aria-label={p.alt}
                  className={cn('aspect-square overflow-hidden rounded-lg ring-offset-1 transition', i === pick ? 'ring-2 ring-[#3e62b6]' : 'opacity-80 hover:opacity-100')}
                >
                  <img src={p.src} alt="" className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="flex aspect-[16/10] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#d8dadf] text-center">
          <ImageOff className="size-6 text-[#b6b9c3]" />
          <p className="px-6 text-[14px] text-[#5b5f6e]">No {ROOM_WORD[filter as Room]} photos for this home.</p>
        </div>
      )}
    </div>
  )
}

function About({ c }: { c: MapComp }) {
  const price = parseFloat(c.price.replace(/[$M]/g, '')) * 1e6
  const ft = parseInt(c.sqft.replace(/,/g, ''), 10)
  const rows: [string, string, string][] = [
    ['Price', '$3,975,700 (as-is value)', `${c.price} (sold ${c.sold})`],
    ['Price per ft²', '$1,057', `$${Math.round(price / ft).toLocaleString()}`],
    ['Condition', 'Fair', c.condition],
    ['Bedrooms', String(HOME_FACTS.beds), String(c.beds)],
    ['Bathrooms', String(HOME_FACTS.baths), String(c.baths)],
    ['Living area', `${HOME_FACTS.sqft} ft²`, `${c.sqft} ft²`],
    ['Distance', '—', `${c.distMi} mi away`],
  ]
  return (
    <div className="overflow-hidden rounded-xl border border-[#e1e7f5]">
      <div className="grid grid-cols-[minmax(110px,0.8fr)_1fr_1fr] bg-[#f6f8fc] text-[13px] font-medium text-[#5b5f6e]">
        <span className="px-4 py-3" />
        <span className="px-4 py-3 text-[#1b2a52]">Your home</span>
        <span className="truncate px-4 py-3">{c.address}</span>
      </div>
      {rows.map(([k, a, b]) => (
        <div key={k} className="grid grid-cols-[minmax(110px,0.8fr)_1fr_1fr] border-t border-[#eef0f4] text-[14px]">
          <span className="px-4 py-3 text-[#5b5f6e]">{k}</span>
          <span className="px-4 py-3 font-medium">{a}</span>
          <span className={cn('px-4 py-3 font-medium', a !== b && k !== 'Price' && k !== 'Distance' && k !== 'Price per ft²' && 'text-[#3e62b6]')}>{b}</span>
        </div>
      ))}
    </div>
  )
}

export function CompareDialog({ c, on, toggle, onClose }: { c: MapComp; on: boolean; toggle: () => void; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('all')
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])

  return createPortal(
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-[#1b1f4f]/40 backdrop-blur-[2px] sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Compare with your home"
        onClick={(e) => e.stopPropagation()}
        className="rp-menu flex max-h-[92dvh] w-full max-w-[1120px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-[0_24px_60px_-12px_rgba(27,31,79,0.35)] sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-4 px-6 pb-4 pt-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-[20px] font-medium leading-7">Compare with your home</h2>
            <p className="text-[14px] leading-5 text-[#5b5f6e]">
              {c.address} · {c.price} · {c.kind === 'arv' ? 'ARV comp' : 'As-is comp'}
            </p>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full text-[#5b5f6e] transition-colors hover:bg-[var(--line-soft)]">
            <X className="size-5" />
          </button>
        </div>

        <div className="px-6">
          <div role="tablist" className="flex gap-1 overflow-x-auto rounded-xl bg-[#f1f3f7] p-1 [scrollbar-width:none]">
            {TABS.map(([k, label]) => (
              <button
                key={k}
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={cn(
                  'h-9 flex-1 shrink-0 whitespace-nowrap rounded-lg px-4 text-[14px] font-medium transition-colors',
                  tab === k ? 'bg-white text-[var(--ink)] shadow-[0_1px_3px_rgba(16,24,40,0.12)]' : 'text-[#5b5f6e] hover:text-[var(--ink)]',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 overflow-y-auto px-6 py-5">
          {tab === 'about' ? (
            <About c={c} />
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-8">
              <Gallery photos={HOME_PHOTOS} condition="Fair" filter={tab} head={`Your home · ${HOME.address}`} primary />
              <Gallery photos={compPhotos(c)} condition={c.condition} filter={tab} head={`This comp · ${c.address}`} />
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#eef0f4] px-6 py-4">
          <span className="mr-auto hidden text-[13px] text-[#5b5f6e] sm:inline">{on ? 'This comp is in your estimate.' : 'This comp is not in your estimate.'}</span>
          <div className="flex gap-2">
            <button onClick={onClose} className="h-10 rounded-lg border border-[#d8dadf] px-4 text-[14px] font-medium transition-colors hover:bg-[var(--line-soft)]">
              Close
            </button>
            <button
              onClick={toggle}
              className={cn(
                'flex h-10 items-center gap-1.5 rounded-lg px-4 text-[14px] font-medium transition-colors',
                on ? 'border border-[#d8dadf] text-[var(--ink)] hover:bg-[var(--line-soft)]' : 'bg-[#1b2a52] text-white hover:bg-[#24386b]',
              )}
            >
              {on ? <X className="size-4" /> : <Plus className="size-4" />}
              <span className="sm:hidden">{on ? 'Remove' : 'Add'}</span>
              <span className="hidden sm:inline">{on ? 'Remove from estimate' : 'Add to estimate'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
