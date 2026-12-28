import L from 'leaflet'
import { Check, ChevronLeft, ChevronRight, ImagePlus, Images, Layers, MapPin, Maximize2, Minus, Plus, Scan, X } from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { Circle, GeoJSON, ImageOverlay, MapContainer, Marker, Polygon, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { cn } from '@/lib/utils'
import reviveMark from '@/assets/revive-mark.svg?raw'

// The top of the report's right column (Report v6 in Figma): a live map of the home and its comps, with
// a satellite view and the county's lot lines, and a Photos tab with the home's gallery.
// Map tiles: Esri (streets and satellite). Lot lines: San Mateo County's public parcel layer,
// loaded for whatever part of the map is on screen. The comps are the report's sample sales.

export type MapPhotosHome = {
  address: string
  city: string
  lat: number
  lng: number
  apn?: string // the county parcel number, outlined on the map
  photos: { src: string; alt: string }[]
  photoCount: number // "View all N photos"
}

export type MapComp = {
  address: string
  price: string
  sold: string
  beds: number
  baths: number
  sqft: string
  distMi: number
  bearing: number // degrees clockwise from north, to place it on the map
  condition: 'Excellent' | 'Great' | 'Good' | 'Fair' | 'Poor'
  kind?: 'asis' | 'arv' // as-is comps set today's value; ARV (after-repair value) comps set the potential value
  tone?: 'expand' | 'adu' | 'split' | 'other' | 'near' | 'match' | 'dim' // the overview map: 'near' a nearby sale, 'match' one that fits the chosen insight, 'dim' one that does not
  /** the marker's tag when it should say something other than the price (ft², $/ft², "ADU") */
  tag?: string
  photo?: string
  /** the overview map's preview: what the sale has beyond a main home, and how sure we are of it */
  facts?: SaleFacts
}

export type SaleFacts = {
  /** features beyond a main home, in words ("Larger home", "ADU", "Lot split") */
  features: string[]
  /** a land sale: no home on it, so no condition and no price per ft² */
  land?: boolean
  /** not a recorded sale: an illustrative example until local records are added */
  sample?: boolean
  /** whether price per ft² of the main home means anything (not when the price also buys an ADU) */
  ppsf?: boolean
  /** which estimate, if any, uses this sale */
  usedIn?: string
  /** days on market before it sold */
  dom?: number
  /** why it is highlighted under the chosen insight */
  match?: string
}

const PARCELS = 'https://gis.smcgov.org/maps/rest/services/Common/ACTIVE_PARCELS_APN/FeatureServer/0/query'
const LOT_LINES_MIN_ZOOM = 16 // below this the county layer is too dense to be useful

// the map view: Esri's light grey canvas (detail to zoom 16), then its street map greyed out for closer zooms
export const STREETS = {
  url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
  labels: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
  close: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
  attribution: 'Map &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors',
}
export const SATELLITE = {
  url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics',
}
export const SAT_LABELS = 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}'

// Previews that can't reach map servers (e.g. a claude.ai artifact) build with VITE_MAP_PACK set to the folder
// of a baked map pack (scripts/build-map-pack.py): one stitched image per zoom level and the area's lot lines.
export const PACK: string | undefined = import.meta.env.VITE_MAP_PACK
export type Pack = { levels: { z: number; bounds: [[number, number], [number, number]] }[] }
let parcelsFile: Promise<GeoJSON.FeatureCollection> | undefined
const packParcels = () => (parcelsFile ??= fetch(`${PACK}parcels.json`).then((r) => r.json()))

/** A point `mi` miles from (lat, lng) toward `bearing`. */
function offset(lat: number, lng: number, mi: number, bearing: number): [number, number] {
  const b = (bearing * Math.PI) / 180
  const dLat = (mi / 69) * Math.cos(b)
  const dLng = (mi / (69 * Math.cos((lat * Math.PI) / 180))) * Math.sin(b)
  return [lat + dLat, lng + dLng]
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

// the home: the Revive mark in a navy circle
const subjectIcon = L.divIcon({
  className: 'mp-wrap',
  html: `<span class="mp-subject">${reviveMark}</span>`,
  iconSize: [52, 52],
  iconAnchor: [26, 26],
})

function compIcon(c: MapComp, on: boolean) {
  return L.divIcon({
    className: 'mp-wrap',
    // a price tag above a dot that sits on the sale's spot
    html: `<span class="mp-comp${c.kind ? ' ' + c.kind : ''}${c.tone ? ' ' + c.tone : ''}${on ? ' on' : ''}"><span class="mp-tag">${esc(c.tag ?? c.price)}</span><span class="mp-dot"></span></span>`,
    iconSize: undefined,
    iconAnchor: [0, 0],
  })
}

/** Wheel zoom only once the map has been clicked, so scrolling the page never gets stuck in the map. */
export function WheelOnFocus() {
  const map = useMap()
  useMapEvents({
    click: () => map.scrollWheelZoom.enable(),
    mouseout: () => map.scrollWheelZoom.disable(),
  })
  return null
}

function MapRef({ onMap }: { onMap: (m: L.Map) => void }) {
  const map = useMap()
  useEffect(() => onMap(map), [map, onMap])
  return null
}

type Parcels = GeoJSON.FeatureCollection

/** The county's parcels for the part of the map on screen, refetched as you pan and zoom. */
export function LotLines({ satellite, apn, minZoom = LOT_LINES_MIN_ZOOM }: { satellite: boolean; apn?: string; minZoom?: number }) {
  const map = useMap()
  const [data, setData] = useState<{ fc: Parcels; v: number } | null>(null)
  const [zoom, setZoom] = useState(map.getZoom())
  const ask = useRef(0)

  useEffect(() => {
    let timer: number | undefined
    const load = () => {
      const z = map.getZoom()
      setZoom(z)
      if (z < minZoom) return
      if (PACK) {
        if (!ask.current) packParcels().then((fc) => setData({ fc, v: ++ask.current }), () => {})
        return
      }
      const b = map.getBounds().pad(0.2)
      const q = new URLSearchParams({
        geometry: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].join(','),
        geometryType: 'esriGeometryEnvelope',
        inSR: '4326',
        spatialRel: 'esriSpatialRelIntersects',
        outFields: 'APN,SITUS_ADDR',
        outSR: '4326',
        resultRecordCount: '2000',
        f: 'geojson',
      })
      const mine = ++ask.current
      fetch(`${PARCELS}?${q}`)
        .then((r) => r.json())
        .then((j: Parcels) => {
          if (mine === ask.current && j?.type === 'FeatureCollection') setData({ fc: j, v: mine })
        })
        .catch(() => {})
    }
    const soon = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(load, 250)
    }
    load()
    map.on('moveend', soon)
    return () => {
      map.off('moveend', soon)
      window.clearTimeout(timer)
    }
  }, [map, minZoom])

  if (!data || zoom < minZoom) return null
  const line = satellite ? '#ffffff' : '#7b8db8'
  return (
    <GeoJSON
      // a new key per response so react-leaflet swaps the layer instead of keeping the first one
      key={`${data.v}-${satellite}`}
      data={data.fc}
      interactive={false}
      style={(f) =>
        f?.properties?.APN === apn
          ? { color: satellite ? '#ffd24d' : '#3e62b6', weight: 3, fillColor: satellite ? '#ffd24d' : '#3e62b6', fillOpacity: 0.14 }
          : { color: line, weight: satellite ? 1.2 : 1, opacity: satellite ? 0.85 : 0.9, fill: false }
      }
    />
  )
}

/** The home's own lot, shown at every zoom (the other lot lines only appear when zoomed in). */
function SubjectLot({ apn, satellite, show }: { apn: string; satellite: boolean; show: boolean }) {
  const [lot, setLot] = useState<Parcels | null>(null)
  useEffect(() => {
    const q = new URLSearchParams({ where: `APN='${apn}'`, outFields: 'APN,SITUS_ADDR', outSR: '4326', f: 'geojson' })
    ;(PACK
      ? packParcels().then((fc): Parcels => ({ ...fc, features: fc.features.filter((f: GeoJSON.Feature) => f.properties?.APN === apn) }))
      : fetch(`${PARCELS}?${q}`).then((r) => r.json()))
      .then((j: Parcels) => j?.type === 'FeatureCollection' && setLot(j))
      .catch(() => {})
  }, [apn])
  if (!lot || !show) return null
  return (
    <GeoJSON
      key={String(satellite)}
      data={lot}
      interactive={false}
      style={{ color: satellite ? '#ffd24d' : '#3e62b6', weight: 3, fillColor: satellite ? '#ffd24d' : '#3e62b6', fillOpacity: 0.14 }}
    />
  )
}

/** The baked map: each zoom level's image, the sharpest ones on top (they cover less ground). */
export function PackLayers({ pack, satellite }: { pack: Pack; satellite: boolean }) {
  const map = useMap()
  const [zoom, setZoom] = useState(map.getZoom())
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) })
  const kind = satellite ? 'satellite' : 'streets'
  return pack.levels
    .filter((l, i) => i === 0 || l.z <= Math.floor(zoom + 0.01))
    .map((l, i) => (
      <ImageOverlay key={`${kind}-${l.z}`} url={`${PACK}${kind}-${l.z}.jpg`} bounds={l.bounds} zIndex={l.z} attribution={i === 0 ? (satellite ? SATELLITE : STREETS).attribution : undefined} />
    ))
}

const REVEAL_MS = 2400
/** The search radius: a soft circle grows out from the home and each comp appears as it reaches it. */
function useReveal(maxMi: number) {
  const [still] = useState(() => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  const [mi, setMi] = useState(0)
  useEffect(() => {
    if (still) return
    let raf = 0
    const t0 = performance.now() + 350
    const tick = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / REVEAL_MS))
      setMi(maxMi * (1 - (1 - k) ** 3))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [maxMi, still])
  return still ? maxMi : mi
}

/** The overview map's sale card, laid out like the report's comp cards (photo with its condition, sale, price, the
 *  home's facts) without their actions. It adds why the sale is highlighted, what it is documented to have (an ADU,
 *  a lot split), and where the facts come from. */
const BADGE: Record<MapComp['condition'], string> = {
  Excellent: 'bg-[#058071]',
  Great: 'bg-[#058071]',
  Good: 'bg-[#3e62b6]',
  Fair: 'bg-[#b86e12]',
  Poor: 'bg-[#5b5f6e]',
}
function SaleCard({ c, f, onClose }: { c: MapComp; f: SaleFacts; onClose: () => void }) {
  const price = Number(c.price.replace(/[^0-9.]/g, '')) * (c.price.endsWith('M') ? 1e6 : 1)
  const sqft = Number(c.sqft.replace(/,/g, ''))
  const fact = (k: string, v: ReactNode) => (
    <div className="flex min-w-0 flex-col">
      <span className="text-[12px] leading-4 text-[var(--muted)]">{k}</span>
      <span className="truncate text-[14px] font-medium leading-5 text-[var(--ink)]">{v}</span>
    </div>
  )
  return (
    <div className="relative w-[292px] overflow-hidden rounded-[14px] bg-white text-left shadow-[0_10px_30px_rgba(16,24,40,0.2)]">
      <div className="relative h-[100px] bg-[var(--line-soft)]">
        {c.photo && <img src={c.photo} alt={c.address} className="size-full object-cover" />}
        <span className={cn('absolute left-2.5 top-2.5 rounded-md px-2 py-0.5 text-[12px] font-semibold leading-5 text-white', f.land ? 'bg-[#5b5f6e]' : BADGE[c.condition])}>{f.land ? 'Land' : c.condition}</span>
        <button onClick={onClose} aria-label="Close" className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-white/90 text-[var(--ink)] shadow hover:bg-white">
          <X className="size-4" />
        </button>
      </div>
      {/* why this sale is teal right now */}
      {f.match && (
        <div className="flex items-center gap-1.5 bg-[#058071]/[0.08] px-3.5 py-1.5 text-[12px] font-medium leading-4 text-[#058071]">
          <Check className="size-3.5 shrink-0" strokeWidth={2.5} /> <span className="truncate">{f.match}</span>
        </div>
      )}
      <div className="flex flex-col gap-2 px-3.5 pb-3 pt-2.5">
        <div className="flex items-center justify-between gap-2 text-[12px] leading-4">
          <span className="flex min-w-0 items-center gap-1.5 truncate text-[var(--muted)]">
            <span className="size-2 shrink-0 rounded-full bg-[#8f94a1]" />
            <span className="font-medium text-[var(--ink)]">Sold {c.sold}</span>
            {f.dom !== undefined && <> · {f.dom} days on market</>}
          </span>
          <span className="flex shrink-0 items-center gap-0.5 text-[var(--muted)]">
            <MapPin className="size-3.5" /> {c.distMi} mi
          </span>
        </div>
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-[22px] font-semibold leading-7 text-[var(--ink)]">{c.price}</span>
            {f.ppsf && sqft > 0 && <span className="text-[13px] text-[var(--muted)]">${Math.round(price / sqft).toLocaleString('en-US')}/ft²</span>}
          </div>
          <div className="truncate text-[14px] leading-5 text-[var(--ink)]">{c.address}</div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {f.land ? (
            <>
              {fact('Lot size', `${c.sqft} ft²`)}
              {fact('Home', 'None')}
            </>
          ) : (
            <>
              {fact('Beds/Baths', `${c.beds}/${c.baths}`)}
              {fact('Living area', `${c.sqft} ft²`)}
            </>
          )}
          {f.features.length > 0 && fact('Documented', f.features.join(', '))}
        </div>
        {/* where the facts come from */}
        <div className="border-t border-[#eef0f5] pt-2 text-[11px] leading-4 text-[#8f94a1]">
          {f.sample ? 'Illustrative example, not a recorded sale' : 'Recorded sale'}
          {!f.land && ' · condition from listing photos'}
        </div>
      </div>
    </div>
  )
}

function CompCard({ c, onClose }: { c: MapComp; onClose: () => void }) {
  if (c.facts) return <SaleCard c={c} f={c.facts} onClose={onClose} />
  const tone = { Excellent: 'bg-[var(--green-soft)] text-[var(--green)]', Great: 'bg-[var(--green-soft)] text-[var(--green)]', Good: 'bg-[var(--blue-soft)] text-[var(--blue)]', Fair: 'bg-[var(--amber-soft)] text-[var(--amber)]', Poor: 'bg-[var(--line-soft)] text-[var(--muted)]' }[c.condition]
  return (
    <div className="relative w-[248px] overflow-hidden rounded-[12px] bg-white shadow-[0_10px_30px_rgba(16,24,40,0.2)]">
      {c.photo && <img src={c.photo} alt={c.address} className="h-[104px] w-full object-cover" />}
      <button onClick={onClose} aria-label="Close" className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-white/90 text-[var(--ink)] shadow hover:bg-white">
        <X className="size-4" />
      </button>
      <div className="p-3 text-left">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <span className={cn('rounded-full px-2 py-0.5 text-[12px] font-medium', tone)}>{c.condition}</span>
          </span>
          <span className="text-[12px] text-[var(--muted)]">{c.distMi} mi away</span>
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="text-[18px] font-semibold text-[var(--ink)]">{c.price}</span>
          <span className="text-[12px] text-[var(--muted)]">sold {c.sold}</span>
        </div>
        <div className="mt-0.5 text-[14px] text-[var(--ink)]">{c.address}</div>
        <div className="mt-1 text-[13px] text-[var(--muted)]">
          {c.beds} bd · {c.baths} ba · {c.sqft} ft²
        </div>
      </div>
    </div>
  )
}


/** The clicked comp's card, pinned above its dot, following the map as it moves and zooms. */
function AnchoredCard({ c, at, onClose }: { c: MapComp; at: [number, number]; onClose: () => void }) {
  const map = useMap()
  const [, redraw] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  useMapEvents({ move: () => redraw((n) => n + 1), zoom: () => redraw((n) => n + 1), click: onClose })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    L.DomEvent.disableClickPropagation(el)
    L.DomEvent.disableScrollPropagation(el)
    // Keep the zoom; pan only as far as needed so the whole card sits inside the map box.
    const pt = map.latLngToContainerPoint(at)
    const { x: W, y: H } = map.getSize()
    const w = el.offsetWidth
    const h = el.offsetHeight
    if (c.facts) {
      // the overview: bring the sale to the middle, with its card and the dot under it centred in the map
      const top = Math.max(8, (H - h - 12) / 2)
      map.panBy([pt.x - W / 2, pt.y - (top + h)], { animate: true, duration: 0.45, easeLinearity: 0.4 })
      return
    }
    const PAD = 16 // sides and bottom; the top keeps 60px clear for the "See all" button
    const box = { l: pt.x - w / 2, r: pt.x + w / 2, t: pt.y - h, b: pt.y + 12 }
    const dx = box.l < PAD ? box.l - PAD : box.r > W - PAD ? box.r - (W - PAD) : 0
    const dy = box.t < 60 ? box.t - 60 : box.b > H - PAD ? box.b - (H - PAD) : 0
    if (dx || dy) map.panBy([dx, dy], { animate: true, duration: 0.45, easeLinearity: 0.4 })
  }, [map, at, c.facts])
  const p = map.latLngToContainerPoint(at)
  return (
    <div ref={ref} className="mp-card absolute z-[700] -translate-x-1/2 -translate-y-full pb-4" style={{ left: p.x, top: p.y }}>
      <CompCard c={c} onClose={onClose} />
      <span className="absolute bottom-[9px] left-1/2 size-3 -translate-x-1/2 rotate-45 bg-white" />
    </div>
  )
}

type MapViewProps = {
  home: MapPhotosHome
  comps: MapComp[]
  simple?: boolean
  onOpen?: () => void
  /** comps left out of the estimate, drawn faded */
  muted?: boolean[]
  /** the comp hovered in a list beside the map, raised and outlined */
  hl?: number | null
  /** open a comp's card from outside (bump `n` to reopen the same one) */
  focus?: { i: number; n: number } | null
  /** replaces the as-is / ARV legend of the simple map */
  legend?: ReactNode
  /** false: the markers are not clickable (sample points with no sale card) */
  cards?: boolean
  /** a Map / Lot lines switch in the top left (the overview map) */
  lots?: boolean
  /** comps whose parcel is outlined in the lot lines view (documented lot splits) */
  outline?: boolean[]
  /** the words on the top-right button */
  openLabel?: string
  /** set from outside: the lot lines view on or off, and no switch drawn on the map */
  lotView?: boolean
}

function MapView({ home, comps, simple, onOpen, muted, hl, focus, legend, cards = true, lots, outline, openLabel, lotView }: MapViewProps) {
  const [ownSatellite, setSatellite] = useState(false)
  const [ownLotLines, setLotLines] = useState(!simple)
  // lot lines read best on the satellite view, so a view set from outside turns both on together
  const satellite = lotView ?? ownSatellite
  const lotLines = lotView ?? ownLotLines
  const [open, setOpen] = useState<number | null>(null)
  const markers = useRef<(L.Marker | null)[]>([])
  // faded / highlighted states go straight onto the marker elements, so hovering never rebuilds the icons
  useEffect(() => {
    markers.current.forEach((m, i) => {
      const el = m?.getElement()?.querySelector('.mp-comp')
      if (!el || !m) return
      el.classList.toggle('muted', !!muted?.[i])
      el.classList.toggle('hl', hl === i)
      m.setZIndexOffset(open === i ? 900 : hl === i ? 800 : comps[i]?.tone === 'match' ? 600 : muted?.[i] || comps[i]?.tone === 'dim' ? -100 : 0)
    })
  })
  const [prevFocus, setPrevFocus] = useState(focus)
  if (focus !== prevFocus) {
    setPrevFocus(focus)
    if (focus) setOpen(focus.i)
  }
  const [map, setMap] = useState<L.Map | null>(null)
  const [pack, setPack] = useState<Pack | null>(null)
  useEffect(() => {
    if (PACK) fetch(`${PACK}map-pack.json`).then((r) => r.json()).then(setPack, () => {})
  }, [])
  const pts = useMemo(() => comps.map((c) => offset(home.lat, home.lng, c.distMi, c.bearing)), [comps, home.lat, home.lng])
  // mirror each comp through the home so the home sits in the middle and zooming keeps it in view
  // the overview map frames just the sales and the home, so they fill the map; the others mirror each sale through the
  // home so it sits in the middle
  const bounds = useMemo(
    () =>
      L.latLngBounds(
        pts.length
          ? [[home.lat, home.lng], ...pts, ...(lots ? [] : pts.map(([a, b]) => [2 * home.lat - a, 2 * home.lng - b] as [number, number]))]
          : [offset(home.lat, home.lng, 0.6, 45), offset(home.lat, home.lng, 0.6, 225)],
      ),
    [home.lat, home.lng, pts, lots],
  )
  // room above for the price tags, which sit over each sale's dot
  const FIT = lots
    ? { paddingTopLeft: [24, 64] as L.PointTuple, paddingBottomRight: [24, 60] as L.PointTuple }
    : { paddingTopLeft: [32, 64] as L.PointTuple, paddingBottomRight: [32, 36] as L.PointTuple }
  const fit = () => map?.fitBounds(bounds, FIT)
  const maxMi = useMemo(() => Math.max(0.5, ...comps.map((c) => c.distMi)) * 1.12, [comps])
  const reach = useReveal(maxMi)
  // clicking a comp opens its card above the dot; the card nudges the map just enough to fit (no zoom)
  const pick = (i: number) => cards && setOpen(open === i ? null : i)
  const done = reach >= maxMi

  return (
    <div className="relative h-full w-full">
      <MapContainer
        bounds={bounds}
        boundsOptions={FIT}
        maxZoom={20}
        minZoom={PACK ? 13 : 11}
        zoomControl={false}
        zoomSnap={0.25}
        scrollWheelZoom={false}
        attributionControl
        className="h-full w-full bg-[#eef0f3]"
      >
        <MapRef onMap={setMap} />
        <WheelOnFocus />
        {PACK ? (
          pack && <PackLayers pack={pack} satellite={satellite} />
        ) : satellite ? (
          <>
            <TileLayer key="sat" url={SATELLITE.url} attribution={SATELLITE.attribution} maxNativeZoom={19} maxZoom={20} />
            <TileLayer key="sat-labels" url={SAT_LABELS} maxNativeZoom={19} maxZoom={20} opacity={0.9} />
          </>
        ) : (
          <>
            <TileLayer key="grey" url={STREETS.url} attribution={STREETS.attribution} maxNativeZoom={16} maxZoom={16} />
            <TileLayer key="grey-labels" url={STREETS.labels} maxNativeZoom={16} maxZoom={16} />
            <TileLayer key="grey-close" url={STREETS.close} minZoom={17} maxNativeZoom={19} maxZoom={20} className="mp-greyed" />
          </>
        )}
        {lotLines && <LotLines satellite={satellite} apn={home.apn} minZoom={lots ? 13 : undefined} />}
        {lotLines &&
          outline?.map((on, i) => {
            if (!on || !pts[i]) return null
            // the subdivided parcel, drawn around the sale's spot and split down the middle (records give no geometry yet)
            const [a, b] = pts[i]
            const dLat = 0.0004
            const dLng = 0.0003
            return (
              <Polygon
                key={`lot-${comps[i].address}`}
                positions={[[[a - dLat, b - dLng], [a - dLat, b + dLng], [a + dLat, b + dLng], [a + dLat, b - dLng]], [[a - dLat, b], [a + dLat, b]]]}
                interactive={false}
                pathOptions={{ color: '#058071', weight: 2, fillColor: '#058071', fillOpacity: 0.12 }}
              />
            )
          })}
        {home.apn && <SubjectLot apn={home.apn} satellite={satellite} show={lotLines} />}
        <Circle
          center={[home.lat, home.lng]}
          radius={Math.max(1, reach * 1609.34)}
          interactive={false}
          pathOptions={{ stroke: true, color: '#3e62b6', weight: 1, opacity: done ? 0.18 : 0.35, fillColor: '#3e62b6', fillOpacity: done ? 0.035 : 0.07, className: 'mp-radius' }}
        />
        {comps.map((c, i) => c.distMi > reach ? null : (
          <Marker
            key={c.address}
            position={pts[i]}
            ref={(m) => {
              markers.current[i] = m
            }}
            icon={compIcon(c, open === i)}
            eventHandlers={{ click: () => pick(i) }}
          />
        ))}
        <Marker position={[home.lat, home.lng]} icon={subjectIcon} zIndexOffset={1000} title={`${home.address}: click to see the lot`} eventHandlers={{ click: () => map?.flyTo([home.lat, home.lng], 18, { duration: 0.8 }) }} />
        {open !== null && comps[open] && <AnchoredCard key={open} c={comps[open]} at={pts[open]} onClose={() => setOpen(null)} />}
      </MapContainer>

      {/* top left on the overview map: the plain map or the parcel boundaries */}
      {lots && lotView === undefined && (
        <div className="absolute left-3 top-3 z-[500] flex rounded-full border border-[var(--line)] bg-white p-0.5 shadow-sm">
          {(['Map', 'Lot lines'] as const).map((k) => {
            const on = (k === 'Lot lines') === lotLines
            return (
              <button
                key={k}
                aria-pressed={on}
                onClick={() => {
                  // lot lines read best on the satellite view, as on the ADU page
                  setLotLines(k === 'Lot lines')
                  setSatellite(k === 'Lot lines')
                }}
                className={cn('rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors', on ? 'bg-[var(--navy)] text-white' : 'text-[var(--ink)] hover:bg-[var(--line-soft)]')}
              >
                {k}
              </button>
            )
          })}
        </div>
      )}

      {/* top left: map style and lot lines */}
      {!simple && (<div className="pointer-events-none absolute left-3 top-3 z-[500] flex items-center gap-2">
        <div className="pointer-events-auto flex rounded-full border border-[var(--line)] bg-white p-0.5 shadow-sm">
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
        <button
          onClick={() => setLotLines((v) => !v)}
          aria-pressed={lotLines}
          className={cn(
            'pointer-events-auto flex items-center gap-1.5 rounded-full border bg-white px-3 py-1.5 text-[13px] font-medium shadow-sm transition-colors',
            lotLines ? 'border-[var(--brand-primary-border)] text-[var(--blue)]' : 'border-[var(--line)] text-[var(--ink)] hover:bg-[var(--line-soft)]',
          )}
        >
          <Layers className="size-4" /> Lot lines
        </button>
      </div>)}

      {/* bottom left: legend */}
      {simple && legend === null ? null : simple && legend ? (
        <div className="pointer-events-none absolute bottom-3 left-3 z-[500] flex max-w-[calc(100%-64px)] flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-white/95 px-3 py-1.5 text-[12px] text-[var(--ink)] shadow-[0_2px_10px_rgba(16,24,40,0.12)] [&_button]:pointer-events-auto">{legend}</div>
      ) : simple ? (
        <div className="pointer-events-none absolute bottom-3 left-3 z-[500] flex max-w-[calc(100%-76px)] flex-wrap items-center gap-x-3 gap-y-1 whitespace-nowrap rounded-2xl bg-white/95 px-3.5 py-2 text-[12px] sm:rounded-full sm:text-[13px] text-[var(--ink)] shadow-[0_2px_10px_rgba(16,24,40,0.12)]">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-[#8f94a1]" /> As-is comps ({comps.filter((c, i) => c.kind !== 'arv' && !muted?.[i]).length})
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-[var(--green)]" /> ARV comps ({comps.filter((c, i) => c.kind === 'arv' && !muted?.[i]).length})
          </span>
          {muted?.some(Boolean) && (
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full border-2 border-[#b6b9c3] bg-white" /> Not selected ({muted.filter(Boolean).length})
            </span>
          )}
        </div>
      ) : (
      <div className="pointer-events-none absolute bottom-14 left-3 z-[500] flex items-center gap-3 rounded-full border border-[var(--line)] bg-white/95 px-3 py-1.5 text-[12px] text-[var(--ink)] shadow-sm">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-[var(--blue)]" /> This home
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-[#1b2a52] ring-2 ring-white" /> Sold nearby ({comps.length})
        </span>
      </div>
      )}

      {/* top right: open the comps page */}
      {onOpen && (
        <button
          onClick={onOpen}
          className="absolute right-3 top-3 z-[500] flex items-center gap-2 rounded-full bg-[var(--navy)] py-2 pl-3.5 pr-4 text-[14px] font-medium text-white shadow-[0_4px_14px_rgba(28,46,88,0.3)] transition-colors hover:bg-[var(--navy-2)]"
        >
          {openLabel ?? (
            <>
              <Maximize2 className="size-4" /> See all {comps.length} comps
            </>
          )}
        </button>
      )}

      {/* bottom right: zoom */}
      <div className="absolute bottom-8 right-3 z-[500] flex flex-col overflow-hidden rounded-[10px] border border-[var(--line)] bg-white shadow-sm">
        <button onClick={() => map?.zoomIn()} aria-label="Zoom in" className="grid size-9 place-items-center text-[var(--ink)] hover:bg-[var(--line-soft)]">
          <Plus className="size-4" />
        </button>
        <button onClick={() => map?.zoomOut()} aria-label="Zoom out" className="grid size-9 place-items-center border-t border-[var(--line)] text-[var(--ink)] hover:bg-[var(--line-soft)]">
          <Minus className="size-4" />
        </button>
        <button onClick={fit} aria-label="Show all comps" title="Show all comps" className="grid size-9 place-items-center border-t border-[var(--line)] text-[var(--ink)] hover:bg-[var(--line-soft)]">
          <Scan className="size-4" />
        </button>
      </div>

    </div>
  )
}

export function Lightbox({ photos, start, onClose }: { photos: MapPhotosHome['photos']; start: number; onClose: () => void }) {
  const [i, setI] = useState(start)
  const go = (d: number) => setI((v) => (v + d + photos.length) % photos.length)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setI((v) => (v + 1) % photos.length)
      if (e.key === 'ArrowLeft') setI((v) => (v - 1 + photos.length) % photos.length)
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose, photos.length])
  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-[rgba(15,18,40,0.88)]" onClick={onClose}>
      <img src={photos[i].src} alt={photos[i].alt} className="max-h-[82vh] max-w-[86vw] rounded-[12px] object-contain" onClick={(e) => e.stopPropagation()} />
      <button aria-label="Close" onClick={onClose} className="absolute right-5 top-5 grid size-10 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20">
        <X className="size-5" />
      </button>
      {(['prev', 'next'] as const).map((d) => (
        <button
          key={d}
          aria-label={d === 'prev' ? 'Previous photo' : 'Next photo'}
          onClick={(e) => {
            e.stopPropagation()
            go(d === 'prev' ? -1 : 1)
          }}
          className={cn('absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20', d === 'prev' ? 'left-5' : 'right-5')}
        >
          {d === 'prev' ? <ChevronLeft className="size-6" /> : <ChevronRight className="size-6" />}
        </button>
      ))}
      <div className="absolute bottom-6 text-[14px] text-white/80">
        {photos[i].alt} · {i + 1} / {photos.length}
      </div>
    </div>
  )
}

function PhotosView({ home }: { home: MapPhotosHome }) {
  const [box, setBox] = useState<number | null>(null)
  const [main, ...rest] = home.photos
  const tile = (p: MapPhotosHome['photos'][number], i: number, cls: string) => (
    <button key={p.src} onClick={() => setBox(i)} className={cn('group relative overflow-hidden', cls)}>
      <img src={p.src} alt={p.alt} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
    </button>
  )
  return (
    <div className="relative grid h-full w-full grid-cols-[1.5fr_1fr_1fr] grid-rows-2 gap-1.5">
      {tile(main, 0, 'row-span-2')}
      {rest[0] && tile(rest[0], 1, '')}
      {rest[1] && tile(rest[1], 2, '')}
      {rest[2] && tile(rest[2], 3, 'col-span-2')}
      <div className="absolute bottom-3 right-3 flex gap-2">
        <button className="flex items-center gap-1.5 rounded-[10px] bg-white px-3 py-2 text-[13px] font-medium text-[var(--ink)] shadow-sm hover:bg-[var(--line-soft)]">
          <ImagePlus className="size-4" /> Add photos
        </button>
        <button onClick={() => setBox(0)} className="flex items-center gap-1.5 rounded-[10px] bg-white px-3 py-2 text-[13px] font-medium text-[var(--ink)] shadow-sm hover:bg-[var(--line-soft)]">
          <Images className="size-4" /> View all {home.photoCount} photos
        </button>
      </div>
      {box !== null && <Lightbox photos={home.photos} start={box} onClose={() => setBox(null)} />}
    </div>
  )
}

export function MapPhotos({ home, comps, className, startTab = 'map' }: { home: MapPhotosHome; comps: MapComp[]; className?: string; startTab?: 'map' | 'photos' }) {
  const [tab, setTab] = useState<'map' | 'photos'>(startTab)
  return (
    <section className={cn('relative h-[360px] overflow-hidden rounded-[14px] border border-[var(--line)] bg-[var(--line-soft)]', className)}>
      {tab === 'map' ? <MapView home={home} comps={comps} /> : <PhotosView home={home} />}
      {/* tabs, bottom left like a listing site */}
      <div className="absolute bottom-3 left-3 z-[600] flex rounded-[10px] border border-[var(--line)] bg-white p-0.5 shadow-sm">
        {(['map', 'photos'] as const).map((k) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={cn('rounded-[8px] px-3.5 py-1.5 text-[13px] font-medium transition-colors', tab === k ? 'bg-[var(--navy)] text-white' : 'text-[var(--muted)] hover:text-[var(--ink)]')}
          >
            {k === 'map' ? 'Map' : `Photos (${home.photoCount})`}
          </button>
        ))}
      </div>
    </section>
  )
}

/** Just the map of the home and its comps (as-is in grey, ARV in teal), with a button to open all comps. */
export function CompsMap({ className, ...view }: Omit<MapViewProps, 'simple'> & { className?: string }) {
  return (
    <section className={cn('relative h-[400px] overflow-hidden rounded-2xl border border-[var(--brand-primary-border-subtle)] bg-[var(--line-soft)]', className)}>
      <MapView {...view} simple />
    </section>
  )
}
