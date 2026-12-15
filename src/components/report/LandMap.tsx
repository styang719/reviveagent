import L from 'leaflet'
import { Crosshair, Minus, Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { CircleMarker, GeoJSON, MapContainer, Rectangle, TileLayer, Tooltip, useMap } from 'react-leaflet'
import { LotLines, PACK, PackLayers, SAT_LABELS, SATELLITE, STREETS, WheelOnFocus, type Pack } from '@/components/property/MapPhotos'
import LAND from '@/data/landLot.json'
import { HOME, HOME_FACTS } from '@/data/reportHome'
import { cn } from '@/lib/utils'

// The lot up close: its lot line from the county parcel layer, the house footprint and neighbouring
// homes from OpenStreetMap building outlines, and the open area left once typical setbacks are kept
// (5 ft from the lot line, 6 ft from the house). Hover any shape for what it is.

const lot = LAND.lot as GeoJSON.Polygon
const ring = lot.coordinates[0] as [number, number][]
const lotBounds = L.latLngBounds(ring.map(([x, y]) => [y, x] as [number, number]))
const fmt = (n: number) => n.toLocaleString('en-US')

// the lot's two side lengths in feet, each placed just outside its side
const SIDES = LAND.sides as { at: [number, number]; ft: number }[]

function Controls({ satellite, setSatellite }: { satellite: boolean; setSatellite: (v: boolean) => void }) {
  const map = useMap()
  const btn = 'grid size-9 place-items-center rounded-full border border-[var(--line)] bg-white text-[var(--ink)] shadow-sm transition-colors hover:bg-[var(--line-soft)]'
  return (
    <>
      <div className="absolute left-3 top-3 z-[500] flex rounded-full border border-[var(--line)] bg-white p-0.5 shadow-sm">
        {(['Map', 'Satellite'] as const).map((k) => {
          const on = (k === 'Satellite') === satellite
          return (
            <button
              key={k}
              onClick={() => setSatellite(k === 'Satellite')}
              className={cn('rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors', on ? 'bg-[var(--navy)] text-white' : 'text-[var(--ink)] hover:bg-[var(--line-soft)]')}
            >
              {k}
            </button>
          )
        })}
      </div>
      <div className="absolute bottom-3 right-3 z-[500] flex flex-col gap-2">
        <button aria-label="Zoom in" className={btn} onClick={() => map.zoomIn()}>
          <Plus className="size-4" />
        </button>
        <button aria-label="Zoom out" className={btn} onClick={() => map.zoomOut()}>
          <Minus className="size-4" />
        </button>
        <button aria-label="Back to the lot" className={btn} onClick={() => map.flyToBounds(lotBounds, { padding: [110, 110], duration: 0.6 })}>
          <Crosshair className="size-4" />
        </button>
      </div>
    </>
  )
}

type Part = 'open' | 'house' | 'lot' | null

export function LandMap() {
  const [satellite, setSatellite] = useState(false)
  const [hover, setHover] = useState<Part>(null)
  const [pack, setPack] = useState<Pack | null>(null)
  useEffect(() => {
    if (PACK) fetch(`${PACK}map-pack.json`).then((r) => r.json()).then(setPack, () => {})
  }, [])
  const on = (p: Part) => ({ mouseover: () => setHover(p), mouseout: () => setHover(null) })
  const ink = satellite ? '#ffffff' : '#1b2a52'
  const neighbours = useMemo(() => LAND.buildings as GeoJSON.FeatureCollection, [])

  const LEGEND: { k: Exclude<Part, null> | 'nb'; label: string; sw: string }[] = [
    { k: 'lot', label: `Lot line · ${HOME_FACTS.lot} ft²`, sw: 'border-2 border-[#1b2a52] bg-transparent' },
    { k: 'house', label: `Your house · ${fmt(LAND.houseFt)} ft²`, sw: 'bg-[#1b2a52]' },
    { k: 'open', label: `Open area · about ${fmt(Math.round(LAND.openFt / 50) * 50)} ft²`, sw: 'bg-[#058071]/35 border border-[#058071]' },
    { k: 'nb', label: 'Neighboring homes', sw: 'bg-[#d5dae3]' },
  ]

  return (
    <div className="relative h-[440px] overflow-hidden rounded-2xl border border-[#e3e7ef] @min-[820px]:h-[480px]">
      <MapContainer
        bounds={lotBounds}
        boundsOptions={{ padding: [110, 110] }}
        maxZoom={21}
        minZoom={16}
        zoomSnap={0.25}
        zoomControl={false}
        scrollWheelZoom={false}
        attributionControl
        className="land-map h-full w-full bg-[#f3f5f9]"
      >
        <WheelOnFocus />
        {PACK ? (
          pack && <PackLayers pack={pack} satellite={satellite} />
        ) : satellite ? (
          <>
            <TileLayer key="sat" url={SATELLITE.url} attribution={SATELLITE.attribution} maxNativeZoom={19} maxZoom={21} />
            <TileLayer key="sat-labels" url={SAT_LABELS} maxNativeZoom={19} maxZoom={21} opacity={0.9} />
          </>
        ) : (
          <TileLayer key="grey-close" url={STREETS.close} maxNativeZoom={19} maxZoom={21} className="mp-greyed" attribution={STREETS.attribution} />
        )}
        {/* a soft wash over the street map so the lot reads first */}
        {!satellite && <Rectangle bounds={lotBounds.pad(40)} interactive={false} pathOptions={{ stroke: false, fillColor: '#f6f7fa', fillOpacity: 0.55 }} />}
        <LotLines satellite={satellite} />
        <GeoJSON
          key={`nb-${satellite}`}
          data={neighbours}
          style={satellite ? { color: '#ffffff', weight: 1, opacity: 0.7, fill: false } : { stroke: false, fillColor: '#d5dae3', fillOpacity: 1 }}
          onEachFeature={(_, layer) => layer.bindTooltip('Neighboring home', { sticky: true, className: 'land-tip' })}
        />
        <GeoJSON
          key={`open-${satellite}-${hover === 'open'}`}
          data={LAND.open as GeoJSON.Geometry}
          style={{ color: '#058071', weight: 1.5, dashArray: '4 4', fillColor: satellite ? '#3fe0c5' : '#058071', fillOpacity: hover === 'open' ? 0.42 : 0.24 }}
          eventHandlers={on('open')}
        >
          <Tooltip sticky className="land-tip">
            Open area · about {fmt(Math.round(LAND.openFt / 50) * 50)} ft². The back yard left for an ADU or an addition, after setbacks.
          </Tooltip>
        </GeoJSON>
        <GeoJSON
          key={`lot-${satellite}-${hover === 'lot'}`}
          data={lot}
          style={{ color: satellite ? '#ffd24d' : ink, weight: hover === 'lot' ? 3.5 : 2.5, fill: true, fillOpacity: 0 }}
          eventHandlers={on('lot')}
        >
          <Tooltip sticky className="land-tip">
            {HOME.address} · {HOME_FACTS.lot} ft² lot
          </Tooltip>
        </GeoJSON>
        <GeoJSON
          key={`house-${satellite}-${hover === 'house'}`}
          data={LAND.house as GeoJSON.Geometry}
          style={{ color: '#1b2a52', weight: 1, fillColor: '#1b2a52', fillOpacity: hover === 'house' ? 1 : satellite ? 0.85 : 0.92 }}
          eventHandlers={on('house')}
        >
          <Tooltip permanent direction="center" className="land-label">
            <span className="block text-[12px] font-semibold">House</span>
            <span className="block text-[11px] opacity-80">{fmt(LAND.houseFt)} ft²</span>
          </Tooltip>
        </GeoJSON>
        {SIDES.map((s) => (
          <CircleMarker key={`${s.ft}-${s.at[0]}`} center={s.at} radius={0} interactive={false} pathOptions={{ opacity: 0, fillOpacity: 0 }}>
            <Tooltip permanent direction="center" className={cn('land-dim', satellite && 'sat')}>
              {s.ft} ft
            </Tooltip>
          </CircleMarker>
        ))}
        <Controls satellite={satellite} setSatellite={setSatellite} />
      </MapContainer>

      {/* legend: hovering an entry lights up that part of the map */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[500] flex max-w-[calc(100%-72px)] flex-col gap-1.5 rounded-xl bg-white/95 px-3.5 py-3 shadow-sm">
        {LEGEND.map((l) => (
          <span
            key={l.k}
            onMouseEnter={() => l.k !== 'nb' && setHover(l.k)}
            onMouseLeave={() => setHover(null)}
            className={cn('pointer-events-auto flex items-center gap-2 text-[12px] text-[#3b4150] transition-opacity', hover && hover !== l.k && 'opacity-50')}
          >
            <span className={cn('size-3 shrink-0 rounded-[3px]', l.sw)} />
            {l.label}
          </span>
        ))}
      </div>
    </div>
  )
}
