import L from 'leaflet'
import { Crosshair, Minus, Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { CircleMarker, GeoJSON, MapContainer, Marker, Rectangle, TileLayer, Tooltip, useMap } from 'react-leaflet'
import { LotLines, PACK, PackLayers, SAT_LABELS, SATELLITE, STREETS, WheelOnFocus, type Pack } from '@/components/property/MapPhotos'
import LAND from '@/data/landLot.json'
import { BIG_COMPS, COMPS, HOME, HOME_FACTS } from '@/data/reportHome'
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

// Homes that sold nearby, for the expand page: each tagged with its size, green when it is larger than this home
// (more than a tenth bigger), grey when it is about the same or smaller
const NOW_FT = Number(HOME_FACTS.sqft.replace(/,/g, ''))
const toNum = (s: string) => Number(s.replace(/,/g, ''))
const near = (mi: number, bearing: number): [number, number] => {
  const b = (bearing * Math.PI) / 180
  return [HOME.lat + (mi / 69) * Math.cos(b), HOME.lng + (mi / (69 * Math.cos((HOME.lat * Math.PI) / 180))) * Math.sin(b)]
}
const SIZE_COMPS = [...COMPS, ...BIG_COMPS].map((c) => ({ ...c, at: near(c.distMi, c.bearing), big: toNum(c.sqft) > NOW_FT * 1.1 }))
const compsBounds = L.latLngBounds([...ring.map(([x, y]) => [y, x] as [number, number]), ...SIZE_COMPS.map((c) => c.at)])
const sizeIcon = (text: string, cls: string) => L.divIcon({ className: 'lm-size-wrap', html: `<span class="lm-size ${cls}">${text}</span>`, iconSize: [0, 0], iconAnchor: [0, 0] })

function Controls({ satellite, setSatellite, legend }: { satellite: boolean; setSatellite: (v: boolean) => void; legend?: boolean }) {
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
      {legend && (
        <div className="absolute bottom-3 left-3 z-[500] flex items-center gap-4 rounded-full bg-white px-3.5 py-2 text-[13px] text-[#5b5f6e] shadow-sm">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-[#058071]" /> Larger homes
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-[#8f94a1]" /> Similar or smaller
          </span>
        </div>
      )}
    </>
  )
}

type Part = 'open' | 'house' | 'lot' | null

export function LandMap({ comps }: { comps?: boolean } = {}) {
  const [satellite, setSatellite] = useState(true) // opens on the satellite view
  const [hover, setHover] = useState<Part>(null)
  const [pack, setPack] = useState<Pack | null>(null)
  useEffect(() => {
    if (PACK) fetch(`${PACK}map-pack.json`).then((r) => r.json()).then(setPack, () => {})
  }, [])
  const on = (p: Part) => ({ mouseover: () => setHover(p), mouseout: () => setHover(null) })
  const ink = satellite ? '#ffffff' : '#1b2a52'
  const neighbours = useMemo(() => LAND.buildings as GeoJSON.FeatureCollection, [])

  return (
    <div className="relative h-[440px] overflow-hidden rounded-2xl border border-[#e3e7ef] @min-[820px]:h-[480px]">
      <MapContainer
        bounds={comps ? compsBounds : lotBounds}
        boundsOptions={comps ? { paddingTopLeft: [56, 64], paddingBottomRight: [64, 56] } : { padding: [110, 110] }}
        maxZoom={21}
        minZoom={comps ? 13 : 16}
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
          {!comps && (
            <Tooltip permanent direction="center" className="land-label">
              <span className="block text-[12px] font-semibold">House</span>
              <span className="block text-[11px] opacity-80">{fmt(LAND.houseFt)} ft²</span>
            </Tooltip>
          )}
        </GeoJSON>
        {comps &&
          SIZE_COMPS.map((c) => (
            <Marker key={c.address} position={c.at} icon={sizeIcon(`${c.sqft} ft²`, c.big ? 'big' : '')} zIndexOffset={c.big ? 200 : 0}>
              <Tooltip direction="top" offset={[0, -18]} className="land-tip">
                {c.address} · {c.beds} bd, {c.baths} ba · Sold {c.price}, {c.sold}
              </Tooltip>
            </Marker>
          ))}
        {comps && <Marker position={[HOME.lat, HOME.lng]} icon={sizeIcon(`Your home · ${HOME_FACTS.sqft} ft²`, 'home')} zIndexOffset={400} interactive={false} />}
        {!comps && SIDES.map((s) => (
          <CircleMarker key={`${s.ft}-${s.at[0]}`} center={s.at} radius={0} interactive={false} pathOptions={{ opacity: 0, fillOpacity: 0 }}>
            <Tooltip permanent direction="center" className={cn('land-dim', satellite && 'sat')}>
              {s.ft} ft
            </Tooltip>
          </CircleMarker>
        ))}
        <Controls satellite={satellite} setSatellite={setSatellite} legend={comps} />
      </MapContainer>

    </div>
  )
}

/**
 * A still satellite view of the lot for the "what can you build" cards: the lot line and house, plus
 * either a backyard ADU or the lot split in two. No panning or zooming; it is a picture of their land.
 */
export function LotPreview({ kind, satellite, className }: { kind: 'adu' | 'split'; satellite?: boolean; className?: string }) {
  const split = LAND.split as { front: GeoJSON.Geometry; back: GeoJSON.Geometry; line: GeoJSON.Geometry }
  const labels = LAND.splitLabels as { front: [number, number]; back: [number, number] }
  const [pack, setPack] = useState<Pack | null>(null)
  useEffect(() => {
    if (satellite && PACK) fetch(`${PACK}map-pack.json`).then((r) => r.json()).then(setPack, () => {})
  }, [satellite])
  if (satellite) return <SatPreview kind={kind} pack={pack} className={className} split={split} labels={labels} />
  return (
    <div className={cn('pointer-events-none relative h-48 overflow-hidden rounded-xl bg-[#f3f5f9]', className)} aria-hidden>
      <MapContainer
        bounds={lotBounds}
        boundsOptions={{ padding: [18, 18] }}
        style={{ background: '#f3f5f9' }}
        zoomSnap={0.1}
        dragging={false}
        zoomControl={false}
        scrollWheelZoom={false}
        doubleClickZoom={false}
        touchZoom={false}
        boxZoom={false}
        keyboard={false}
        attributionControl={false}
        className="h-full w-full"
      >
        {/* abstract: no imagery, just the neighbours' lots and homes in soft greys around this lot */}
        <GeoJSON data={LAND.buildings as GeoJSON.FeatureCollection} style={{ stroke: false, fillColor: '#e1e5ec', fillOpacity: 1 }} />
        {kind === 'split' && (
          <>
            <GeoJSON data={split.front} style={{ stroke: false, fillColor: '#ffffff', fillOpacity: 1 }} />
            <GeoJSON data={split.back} style={{ stroke: false, fillColor: '#058071', fillOpacity: 0.16 }} />
            <GeoJSON data={split.line} style={{ color: '#058071', weight: 2, dashArray: '6 5' }} />
          </>
        )}
        <GeoJSON data={lot} style={{ color: '#1b2a52', weight: 2, fill: kind === 'adu', fillColor: '#ffffff', fillOpacity: 1 }} />
        <GeoJSON data={LAND.house as GeoJSON.Geometry} style={{ color: '#1b2a52', weight: 1, fillColor: '#1b2a52', fillOpacity: 0.9 }} />
        {kind === 'adu' && (
          <GeoJSON data={LAND.adu as GeoJSON.Geometry} style={{ color: '#058071', weight: 1.5, fillColor: '#058071', fillOpacity: 0.85 }}>
            <Tooltip permanent direction="left" offset={[-10, 0]} className="land-chip">
              ADU
            </Tooltip>
          </GeoJSON>
        )}
        {kind === 'split' &&
          (['front', 'back'] as const).map((k, i) => (
            <CircleMarker key={k} center={labels[k]} radius={0} pathOptions={{ opacity: 0, fillOpacity: 0 }}>
              <Tooltip permanent direction="center" className="land-chip">
                Lot {i + 1}
              </Tooltip>
            </CircleMarker>
          ))}
      </MapContainer>
    </div>
  )
}

/** The same still view over the satellite photo of the lot, for the plan page's project cards. */
function SatPreview({ kind, pack, className, split, labels }: { kind: 'adu' | 'split'; pack: Pack | null; className?: string; split: { front: GeoJSON.Geometry; back: GeoJSON.Geometry; line: GeoJSON.Geometry }; labels: { front: [number, number]; back: [number, number] } }) {
  return (
    <div className={cn('pointer-events-none relative h-48 overflow-hidden bg-[#dfe3ea]', className)} aria-hidden>
      <MapContainer
        bounds={lotBounds}
        boundsOptions={{ padding: [28, 28] }}
        maxZoom={21}
        zoomSnap={0.1}
        dragging={false}
        zoomControl={false}
        scrollWheelZoom={false}
        doubleClickZoom={false}
        touchZoom={false}
        boxZoom={false}
        keyboard={false}
        attributionControl={false}
        className="h-full w-full bg-[#dfe3ea]"
      >
        {PACK ? pack && <PackLayers pack={pack} satellite /> : <TileLayer url={SATELLITE.url} maxNativeZoom={19} maxZoom={21} />}
        {kind === 'split' && (
          <>
            <GeoJSON data={split.back} style={{ stroke: false, fillColor: '#3fe0c5', fillOpacity: 0.3 }} />
            <GeoJSON data={split.line} style={{ color: '#ffffff', weight: 2.5, dashArray: '7 5' }} />
          </>
        )}
        <GeoJSON data={lot} style={{ color: '#ffd24d', weight: 2.5, fill: false }} />
        {kind === 'adu' && (
          <GeoJSON data={LAND.adu as GeoJSON.Geometry} style={{ color: '#ffffff', weight: 1.5, fillColor: '#058071', fillOpacity: 0.9 }}>
            <Tooltip permanent direction="left" offset={[-10, 0]} className="land-chip">
              ADU
            </Tooltip>
          </GeoJSON>
        )}
        {kind === 'split' &&
          (['front', 'back'] as const).map((k, i) => (
            <CircleMarker key={k} center={labels[k]} radius={0} pathOptions={{ opacity: 0, fillOpacity: 0 }}>
              <Tooltip permanent direction="center" className="land-chip">
                Lot {i + 1}
              </Tooltip>
            </CircleMarker>
          ))}
      </MapContainer>
    </div>
  )
}
