import { MapPhotos } from '@/components/property/MapPhotos'
import { COMPS, HOME } from '@/data/reportHome'

// Standalone preview of the Map & photos section at the top of the Report v6 right column (Figma), at the column's width.

export default function ReportMap() {
  return (
    <div className="min-h-screen bg-white px-4 py-10 font-sans text-[var(--ink)]">
      <div className="mx-auto w-full max-w-[792px]">
        <div className="mb-4">
          <div className="text-[13px] text-[var(--muted)]">{HOME.city}</div>
          <h1 className="text-[22px] font-medium">{HOME.address}</h1>
        </div>
        <MapPhotos home={HOME} comps={COMPS} />
        <p className="mt-3 text-[13px] text-[var(--muted)]">
          Drag to pan; use + / − (or click the map, then scroll) to zoom. Click the home to fly in to its lot; lot lines show from street level. Click a comp to see its sale.
        </p>
      </div>
    </div>
  )
}
