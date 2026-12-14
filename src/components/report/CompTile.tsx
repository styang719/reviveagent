import { Bath, BedDouble, Home as HomeIcon } from 'lucide-react'
import type { MapComp } from '@/components/property/MapPhotos'
import { cn } from '@/lib/utils'

/** A sold comp as a photo card: as-is or ARV, condition, distance, price and specs. */
export function CompTile({ c }: { c: MapComp }) {
  return (
    <div className="group overflow-hidden rounded-[18px] border border-[#d8dadf] bg-white transition-shadow hover:shadow-[0_8px_24px_rgba(16,24,40,0.08)]">
      <div className="relative flex h-[140px] items-start justify-between p-2.5">
        <img src={c.photo} alt={c.address} className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
        <span className="relative flex gap-1.5">
          {c.kind && (
            <span className={cn('rounded-full px-2 py-[3px] text-[12px] font-medium', c.kind === 'arv' ? 'bg-[var(--green)] text-white' : 'bg-white text-[#5b5f6e]')}>
              {c.kind === 'arv' ? 'ARV' : 'As-is'}
            </span>
          )}
          <span className="rounded-full bg-white px-2 py-[3px] text-[12px] font-medium">{c.condition}</span>
        </span>
        <span className="relative rounded-full bg-[var(--ink)] px-2 py-[3px] text-[12px] font-medium text-white">{c.distMi} mi</span>
      </div>
      <div className="flex flex-col gap-1.5 p-3.5">
        <div className="flex items-baseline gap-1.5">
          <span className="text-[16px] font-medium leading-6">{c.price}</span>
          <span className="text-[12px] text-[#8f94a1]">sold {c.sold}</span>
        </div>
        <span className="text-[14px] leading-5">{c.address}</span>
        <div className="flex items-center gap-2.5 text-[12px] text-[#8f94a1]">
          <span className="flex items-center gap-1">
            <BedDouble className="size-[13px]" /> {c.beds}
          </span>
          <span className="flex items-center gap-1">
            <Bath className="size-[13px]" /> {c.baths}
          </span>
          <span className="flex items-center gap-1">
            <HomeIcon className="size-[13px]" /> {c.sqft} ft²
          </span>
        </div>
      </div>
    </div>
  )
}
