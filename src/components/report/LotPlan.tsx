import L from 'leaflet'
import { AlertTriangle, ArrowLeft, ArrowUpFromLine, CalendarClock, Car, Check, ChevronRight, Columns2, Crosshair, DoorOpen, FileCheck2, Home, HousePlus, Minus, PencilRuler, Plus, RotateCw, Ruler, ScrollText, Undo2, Warehouse } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CircleMarker, MapContainer, Marker, Polygon, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet'
import { LotLines, PACK, PackLayers, SAT_LABELS, SATELLITE, STREETS, type Pack } from '@/components/property/MapPhotos'
import { ScheduleCallDialog } from '@/components/report/ScheduleCall'
import LAND from '@/data/landLot.json'
import { ADU_SIZES, FINISHES, LOT_FT, SETBACKS, SPLIT_USES, aduEstimate, splitEstimate, type AduSize, type Finish, type SplitUse } from '@/data/lotPlan'
import { cn } from '@/lib/utils'

// The land plan, a page of its own opened from the report's "What can you build" cards: a light
// calculator for a backyard ADU or a lot split. The left side stays put: the way back, and both options
// with their totals. The right side: the estimate, the lot itself where the ADU can be dragged and turned
// (or the split line moved), the few choices that change the numbers, and what it all costs.

export type LotKind = 'adu' | 'split' | 'rules'

const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US')
const fmt = (n: number) => n.toLocaleString('en-US')

/* ---------- geometry: the lot in feet around a fixed point, and back to map coordinates ---------- */

type Pt = [number, number] // feet east, feet north
const LAT0 = 37.4897
const LNG0 = -122.2889
const K = 364_000 // feet per degree of latitude
const KX = K * Math.cos((LAT0 * Math.PI) / 180)
const toFt = ([lng, lat]: number[]): Pt => [(lng - LNG0) * KX, (lat - LAT0) * K]
const toLL = ([x, y]: Pt): [number, number] => [LAT0 + y / K, LNG0 + x / KX]
const ringFt = (g: { coordinates: number[][][] }) => g.coordinates[0].slice(0, -1).map(toFt)

const LOT = ringFt(LAND.lot) // back right, back left, front left, front right
const OPEN = ringFt(LAND.open)
const HOUSE = ringFt(LAND.house)
const lotBounds = L.latLngBounds(LOT.map(toLL))
const AXIS = (Math.atan2(LOT[0][1] - LOT[3][1], LOT[0][0] - LOT[3][0]) * 180) / Math.PI // front to back, about 51°
const centroid = (r: Pt[]): Pt => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length]
const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

function inside([x, y]: Pt, r: Pt[]) {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i]
    const [xj, yj] = r[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}

/** A point on the unit, from its own feet (x across, y along its length) to the lot's. */
function place(c: Pt, deg: number, [x, y]: Pt): Pt {
  const a = (deg * Math.PI) / 180
  return [c[0] + y * Math.cos(a) + x * Math.sin(a), c[1] + y * Math.sin(a) - x * Math.cos(a)]
}

/** A simple floor plan in the unit's own feet: bedrooms, then baths, then the open living space and kitchen. */
function planLines(s: AduSize): Pt[][] {
  const hw = s.w / 2
  const lines: Pt[][] = []
  const wall = (y: number) => {
    lines.push([[-hw, y], [hw - 4, y]])
  }
  let y = -s.d / 2
  for (let i = 0; i < s.beds; i++) {
    y += s.beds === 3 ? 10 : 11
    wall(y)
    if (s.beds === 3 && i === 0) lines.push([[0, y - 10], [0, y]]) // two smaller bedrooms side by side
  }
  if (s.beds === 3) y -= 10
  y += 7
  wall(y)
  lines.push([[s.baths > 1 ? 0 : -hw + 9, y - 7], [s.baths > 1 ? 0 : -hw + 9, y]]) // bath beside a closet, or two baths
  lines.push([[-hw + 2.5, s.d / 2 - 2], [-hw + 2.5, s.d / 2 - 12]]) // the kitchen counter
  return lines
}

/* ---------- the map ---------- */

const handle = (svg: string, cls: string) =>
  L.divIcon({ className: 'lp-handle-wrap', html: `<span class="lp-handle ${cls}">${svg}</span>`, iconSize: [30, 30], iconAnchor: [15, 15] })
const ROTATE_ICON = handle('<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>', 'rot')
const MOVE_ICON = handle('<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/></svg>', 'mov')

function Zoom() {
  const map = useMap()
  const btn = 'grid size-9 place-items-center rounded-full border border-[#e3e7ef] bg-white text-[#1b2a52] shadow-sm transition-colors hover:bg-[#f3f5f9]'
  return (
    <div className="absolute bottom-3 right-3 z-[500] flex flex-col gap-2">
      <button aria-label="Zoom in" className={btn} onClick={() => map.zoomIn()}>
        <Plus className="size-4" />
      </button>
      <button aria-label="Zoom out" className={btn} onClick={() => map.zoomOut()}>
        <Minus className="size-4" />
      </button>
      <button aria-label="Back to the lot" className={btn} onClick={() => map.flyToBounds(lotBounds, { padding: [24, 24], duration: 0.5 })}>
        <Crosshair className="size-4" />
      </button>
    </div>
  )
}

/** Drag the unit by its body: the map stops panning while it moves. */
function DragBody({ drag, setDrag, onMove }: { drag: Pt | null; setDrag: (p: Pt | null) => void; onMove: (d: Pt) => void }) {
  const map = useMap()
  useMapEvents({
    mousemove: (e) => {
      if (!drag) return
      const p = toFt([e.latlng.lng, e.latlng.lat])
      onMove([p[0] - drag[0], p[1] - drag[1]])
      setDrag(p)
    },
    mouseup: () => {
      if (!drag) return
      setDrag(null)
      map.dragging.enable()
    },
  })
  return null
}

type AduPos = { c: Pt; deg: number }
const START: AduPos = { c: centroid(OPEN), deg: AXIS }

function Legend({ items, satellite }: { items: [string, string][]; satellite: boolean }) {
  return (
    <div className={cn('absolute bottom-3 left-3 z-[500] flex flex-wrap gap-x-4 gap-y-1 rounded-xl px-3 py-2 text-[12px] font-medium shadow-sm', satellite ? 'bg-black/45 text-white backdrop-blur-md' : 'bg-white text-[#5b5f6e]')}>
      {items.map(([c, t]) => (
        <span key={t} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: c }} />
          {t}
        </span>
      ))}
    </div>
  )
}

function LotMap({ kind, size, pos, setPos, share, children }: { kind: 'adu' | 'split'; size: AduSize; pos: AduPos; setPos: (p: AduPos) => void; share: number; children?: React.ReactNode }) {
  const [satellite, setSatellite] = useState(true)
  const [pack, setPack] = useState<Pack | null>(null)
  const [drag, setDrag] = useState<Pt | null>(null)
  useEffect(() => {
    if (PACK) fetch(`${PACK}map-pack.json`).then((r) => r.json()).then(setPack, () => {})
  }, [])

  // the unit: its corners, its plan, and whether it all sits in the buildable area
  const hw = size.w / 2
  const hd = size.d / 2
  const corners = ([[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]] as Pt[]).map((p) => place(pos.c, pos.deg, p))
  const fits = corners.every((p) => inside(p, OPEN))
  const plan = planLines(size).map((l) => l.map((p) => toLL(place(pos.c, pos.deg, p))))
  const rotAt = place(pos.c, pos.deg, [0, hd + 9])

  // the split: the line across the lot at the new lot's share, and how close it comes to the house
  const A = lerp(LOT[1], LOT[2], share)
  const B = lerp(LOT[0], LOT[3], share)
  const back = [LOT[0], LOT[1], A, B]
  const front = [B, A, LOT[2], LOT[3]]
  const est = splitEstimate(share, 'sell')

  const turn = (deg: number) => {
    // settle on the lot's own lines when close to them
    const snap = [0, 90, 180, 270].map((k) => AXIS + k).find((s) => Math.abs((((deg - s) % 360) + 540) % 360 - 180) < 4)
    setPos({ ...pos, deg: snap ?? deg })
  }
  const amber = '#e0902c'
  const teal = satellite ? '#3fe0c5' : '#058071'

  return (
    <div className="relative h-[400px] overflow-hidden rounded-3xl ring-1 ring-[#e3e7ef] @min-[720px]:h-[460px]">
      <MapContainer bounds={lotBounds} boundsOptions={{ padding: [24, 24] }} maxZoom={22} minZoom={17} zoomSnap={0.25} zoomControl={false} scrollWheelZoom={false} attributionControl className="land-map h-full w-full bg-[#f3f5f9]">
        {PACK ? (
          pack && <PackLayers pack={pack} satellite={satellite} />
        ) : satellite ? (
          <>
            <TileLayer key="sat" url={SATELLITE.url} attribution={SATELLITE.attribution} maxNativeZoom={19} maxZoom={22} />
            <TileLayer key="sat-labels" url={SAT_LABELS} maxNativeZoom={19} maxZoom={22} opacity={0.9} />
          </>
        ) : (
          <TileLayer key="grey" url={STREETS.close} maxNativeZoom={19} maxZoom={22} className="mp-greyed" attribution={STREETS.attribution} />
        )}
        <LotLines satellite={satellite} />
        {kind === 'adu' ? (
          <>
            <Polygon positions={OPEN.map(toLL)} interactive={false} pathOptions={{ color: teal, weight: 1.5, dashArray: '5 5', fillColor: teal, fillOpacity: 0.14 }} />
            <Polygon positions={LOT.map(toLL)} interactive={false} pathOptions={{ color: satellite ? '#ffd24d' : '#1b2a52', weight: 2.5, fill: false }} />
            <Polygon positions={HOUSE.map(toLL)} interactive={false} pathOptions={{ color: '#1b2a52', weight: 1, fillColor: '#1b2a52', fillOpacity: 0.85 }} />
            <Polygon
              key={`${fits}-${satellite}`}
              positions={corners.map(toLL)}
              pathOptions={{ color: fits ? '#ffffff' : amber, weight: 2, fillColor: fits ? '#058071' : amber, fillOpacity: 0.92 }}
              className="lp-adu"
              eventHandlers={{
                mousedown: (e) => {
                  e.target._map.dragging.disable()
                  setDrag(toFt([e.latlng.lng, e.latlng.lat]))
                },
              }}
            />
            {/* the label rides on a point at the unit's centre, so it follows the unit as it moves */}
            <CircleMarker center={toLL(pos.c)} radius={0} interactive={false} pathOptions={{ opacity: 0, fillOpacity: 0 }}>
              <Tooltip permanent direction="center" className="land-label">
                <span className="block text-[11px] font-semibold">{fmt(size.ft)} ft²</span>
              </Tooltip>
            </CircleMarker>
            {plan.map((l, i) => (
              <Polyline key={i} positions={l} interactive={false} pathOptions={{ color: '#ffffff', weight: 1.2, opacity: 0.45 }} />
            ))}
            <DragBody drag={drag} setDrag={setDrag} onMove={(d) => setPos({ ...pos, c: [pos.c[0] + d[0], pos.c[1] + d[1]] })} />
            {/* handles that also work by touch: move from the corner, turn from the end */}
            <Marker
              position={toLL(place(pos.c, pos.deg, [hw + 6, -hd - 6]))}
              icon={MOVE_ICON}
              draggable
              title="Drag to move the ADU"
              eventHandlers={{ drag: (e) => setPos({ ...pos, c: place(toFt([e.target.getLatLng().lng, e.target.getLatLng().lat]), pos.deg, [-hw - 6, hd + 6]) }) }}
            />
            <Marker
              position={toLL(rotAt)}
              icon={ROTATE_ICON}
              draggable
              title="Drag to turn the ADU"
              eventHandlers={{
                drag: (e) => {
                  const p = toFt([e.target.getLatLng().lng, e.target.getLatLng().lat])
                  turn((Math.atan2(p[1] - pos.c[1], p[0] - pos.c[0]) * 180) / Math.PI)
                },
              }}
            />
          </>
        ) : (
          <>
            <Polygon positions={front.map(toLL)} interactive={false} pathOptions={{ stroke: false, fillColor: '#ffffff', fillOpacity: satellite ? 0.08 : 0.6 }} />
            <Polygon positions={back.map(toLL)} interactive={false} pathOptions={{ stroke: false, fillColor: teal, fillOpacity: 0.3 }} />
            <Polygon positions={LOT.map(toLL)} interactive={false} pathOptions={{ color: satellite ? '#ffd24d' : '#1b2a52', weight: 2.5, fill: false }} />
            <Polygon positions={HOUSE.map(toLL)} interactive={false} pathOptions={{ color: '#1b2a52', weight: 1, fillColor: '#1b2a52', fillOpacity: 0.85 }} />
            <Polyline positions={[A, B].map(toLL)} pathOptions={{ color: splitOk(share) ? '#ffffff' : amber, weight: 3, dashArray: '8 6' }} />
            {(
              [
                [centroid(front), 'Lot 1 · your home', est.front],
                [centroid(back), 'Lot 2 · new', est.back],
              ] as const
            ).map(([at, label, ft]) => (
              <CircleMarker key={label} center={toLL(at as Pt)} radius={0} pathOptions={{ opacity: 0, fillOpacity: 0 }}>
                <Tooltip permanent direction={label.startsWith('Lot 1') ? 'bottom' : 'center'} offset={label.startsWith('Lot 1') ? [0, 34] : [0, 0]} className="land-chip">
                  {label} · {fmt(ft)} ft²
                </Tooltip>
              </CircleMarker>
            ))}
          </>
        )}
        <Zoom />
      </MapContainer>

      <div className="absolute left-3 top-3 z-[500] flex rounded-full border border-[#e3e7ef] bg-white p-0.5 shadow-sm">
        {(['Map', 'Satellite'] as const).map((k) => (
          <button
            key={k}
            onClick={() => setSatellite(k === 'Satellite')}
            className={cn('rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors', (k === 'Satellite') === satellite ? 'bg-[#1b2a52] text-white' : 'text-[#1b2a52] hover:bg-[#f3f5f9]')}
          >
            {k}
          </button>
        ))}
      </div>
      {kind === 'adu' && (
        <div className="absolute right-3 top-3 z-[500] flex items-center gap-0.5 rounded-full border border-[#e3e7ef] bg-white p-0.5 shadow-sm">
          <button onClick={() => turn(pos.deg + 90)} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium text-[#1b2a52] hover:bg-[#f3f5f9]">
            <RotateCw className="size-3.5" /> Turn
          </button>
          <button onClick={() => setPos(START)} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium text-[#1b2a52] hover:bg-[#f3f5f9]">
            <Undo2 className="size-3.5" /> Reset
          </button>
        </div>
      )}
      <Legend
        satellite={satellite}
        items={
          kind === 'adu'
            ? [
                ['#058071', 'ADU'],
                ['#7fd8cb', 'Buildable area'],
                ['#1b2a52', 'Your home'],
              ]
            : [
                ['#7fd8cb', 'New lot'],
                ['#1b2a52', 'Your home'],
              ]
        }
      />
      {children}
      {kind === 'adu' && <FitChip fits={fits} />}
    </div>
  )
}

function FitChip({ fits }: { fits: boolean }) {
  return (
    <div
      role="status"
      className={cn(
        'absolute left-1/2 top-14 z-[500] flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium shadow-[0_4px_14px_rgba(16,24,40,0.18)]',
        fits ? 'bg-white text-[#0b4f47]' : 'bg-[#fff4e5] text-[#8a4f0e]',
      )}
    >
      {fits ? <Check className="size-3.5" strokeWidth={2.5} /> : <AlertTriangle className="size-3.5" />}
      {fits ? 'Fits within the setbacks' : 'Move it inside the dashed area'}
    </div>
  )
}

/* ---------- the steps: the choices that change the estimate ---------- */

function PlanThumb({ s, on }: { s: AduSize; on: boolean }) {
  // the unit drawn to a common scale, so sizes compare at a glance
  const k = 1.1
  const w = s.w * k
  const d = s.d * k
  const lines = planLines(s)
  return (
    <svg viewBox="-24 -24 48 48" className="size-12 shrink-0" aria-hidden>
      <g transform="rotate(-90)">
        <rect x={-w / 2} y={-d / 2} width={w} height={d} rx={1.5} fill={on ? '#058071' : '#e9edf4'} stroke={on ? '#058071' : '#b6bdca'} strokeWidth={1.2} />
        {lines.map((l, i) => (
          <polyline key={i} points={l.map(([x, y]) => `${x * k},${y * k}`).join(' ')} fill="none" stroke={on ? '#ffffff' : '#8f94a1'} strokeWidth={0.9} opacity={on ? 0.8 : 1} />
        ))}
      </g>
    </svg>
  )
}

/** A numbered step: what to do, then the control. */
function Step({ n, title, text, children }: { n: number; title: string; text?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-[#1b2a52] text-[13px] font-semibold text-white">{n}</span>
        <span className="flex flex-col gap-0.5">
          <h2 className="text-[17px] font-medium leading-7">{title}</h2>
          {text && <p className="text-[14px] leading-[22px] text-[#5b5f6e]">{text}</p>}
        </span>
      </div>
      {children}
    </section>
  )
}

// a new lot needs 4 ft of side and rear setback from the existing home
const clearance = (share: number) => {
  const A = lerp(LOT[1], LOT[2], share)
  const B = lerp(LOT[0], LOT[3], share)
  const len = Math.hypot(B[0] - A[0], B[1] - A[1])
  const dist = (p: Pt) => ((B[0] - A[0]) * (p[1] - A[1]) - (B[1] - A[1]) * (p[0] - A[0])) / len
  const side = Math.sign(dist(LOT[2]))
  return Math.min(...HOUSE.map((p) => dist(p) * side))
}
const splitOk = (share: number) => clearance(share) >= 4
function maxShare() {
  let s = 0.6
  while (s > 0.4 && !splitOk(s)) s -= 0.01
  return s
}

type Adu = { size: AduSize; setSize: (s: AduSize) => void; finish: Finish; setFinish: (f: Finish) => void; pos: AduPos; setPos: (p: AduPos) => void }

/** A small choice tile: a short label over a line of detail. */
function Tile({ on, onClick, children, className }: { on: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn('flex flex-col gap-1 rounded-2xl px-4 py-4 text-left transition-colors', on ? 'bg-[#eef1f7] ring-[1.5px] ring-inset ring-[#1b2a52]' : 'ring-1 ring-inset ring-[#e3e7ef] hover:bg-[#f6f8fc]', className)}
    >
      {children}
    </button>
  )
}

function AduSteps({ size, setSize, finish, setFinish, pos, setPos, guide }: Adu & { guide: () => void }) {
  return (
    <>
      <Step n={1} title="Choose a size">
        <div role="radiogroup" aria-label="ADU size" className="grid grid-cols-3 gap-2.5 @min-[560px]:grid-cols-5">
          {ADU_SIZES.map((s) => {
            const on = s.key === size.key
            return (
              <Tile key={s.key} on={on} onClick={() => setSize(s)} className="items-start gap-1.5 px-3 pb-4 pt-3">
                <PlanThumb s={s} on={on} />
                <span className={cn('text-[15px] leading-5 tabular-nums', on ? 'font-medium text-[#1b2a52]' : 'text-[var(--ink)]')}>{fmt(s.ft)} ft²</span>
                <span className="whitespace-nowrap text-[13px] leading-[18px] text-[#8f94a1]">
                  {s.baths > 1 && s.beds < 3 ? `${s.beds} bed, ${s.baths} bath` : s.beds ? `${s.beds} bedroom${s.beds > 1 ? 's' : ''}` : 'Studio'}
                </span>
              </Tile>
            )
          })}
        </div>
      </Step>
      <Step n={2} title="Choose a finish">
        <div role="radiogroup" aria-label="Finish" className="grid grid-cols-2 gap-3">
          {FINISHES.map((f) => {
            const on = f.key === finish
            return (
              <Tile key={f.key} on={on} onClick={() => setFinish(f.key)}>
                <span className={cn('text-[15px] leading-6', on ? 'font-medium text-[#1b2a52]' : 'text-[var(--ink)]')}>{f.name}</span>
                <span className="text-[13px] leading-[18px] text-[#8f94a1]">{f.text}</span>
              </Tile>
            )
          })}
        </div>
      </Step>
      <Step
        n={3}
        title="Place it on your lot"
        text={
          <>
            Drag to move it, and turn it with the round handle. <GuideLink onClick={guide} />
          </>
        }
      >
        <LotMap kind="adu" size={size} pos={pos} setPos={setPos} share={0.5} />
      </Step>
    </>
  )
}

function SplitSteps({ share, setShare, use, setUse, guide }: { share: number; setShare: (n: number) => void; use: SplitUse; setUse: (u: SplitUse) => void; guide: () => void }) {
  const est = splitEstimate(share, use)
  const ok = splitOk(share)
  return (
    <>
      <Step n={1} title="Choose a plan for the new lot">
        <div role="radiogroup" aria-label="Plan for the new lot" className="grid grid-cols-2 gap-3">
          {SPLIT_USES.map((u) => {
            const on = u.key === use
            return (
              <Tile key={u.key} on={on} onClick={() => setUse(u.key)}>
                <span className={cn('text-[15px] leading-6', on ? 'font-medium text-[#1b2a52]' : 'text-[var(--ink)]')}>{u.name}</span>
                <span className="text-[13px] leading-[18px] text-[#8f94a1]">{u.text}</span>
              </Tile>
            )
          })}
        </div>
      </Step>
      <Step
        n={2}
        title="Size the new lot"
        text={
          <>
            Each lot keeps at least 40% of the land. <GuideLink onClick={guide} />
          </>
        }
      >
        <div className="flex flex-col gap-2 rounded-2xl px-5 py-4 ring-1 ring-inset ring-[#e3e7ef]">
          <div className="flex items-center gap-4">
            <span className="w-[132px] shrink-0 tabular-nums">
              <span className="text-[18px] font-medium text-[#1b2a52]">{fmt(est.back)} ft²</span>
              <span className="text-[13px] text-[#8f94a1]"> · {Math.round(share * 100)}%</span>
            </span>
            <span className="text-[12px] text-[#8f94a1]">40%</span>
            <input
              type="range"
              min={40}
              max={60}
              step={1}
              value={Math.round(share * 100)}
              onChange={(e) => setShare(+e.target.value / 100)}
              aria-label="New lot share of the lot"
              className="lp-range min-w-0 flex-1"
              style={{ ['--p' as string]: `${(share * 100 - 40) * 5}%` }}
            />
            <span className="text-[12px] text-[#8f94a1]">60%</span>
          </div>
          {!ok && (
            <p role="status" className="flex items-start gap-2 rounded-xl bg-[#fff4e5] px-3 py-2 text-[13px] leading-5 text-[#8a4f0e]">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> The line comes within 4 ft of your home. Keep the new lot at {Math.round(maxShare() * 100)}% or less.
            </p>
          )}
        </div>
        <LotMap kind="split" size={ADU_SIZES[0]} pos={START} setPos={() => {}} share={share} />
      </Step>
    </>
  )
}

function GuideLink({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="font-medium text-[var(--blue)] hover:underline">
      See build guidelines
    </button>
  )
}

/* ---------- the estimate: beside the steps, reading back each choice and the math behind each line ---------- */

type Line = { item: string; note: string; cost: number }

function Tag({ children, tone = 'grey' }: { children: React.ReactNode; tone?: 'grey' | 'ok' | 'warn' }) {
  return (
    <span
      className={cn(
        'flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-medium',
        tone === 'ok' ? 'bg-[#dff1ed] text-[#0b4f47]' : tone === 'warn' ? 'bg-[#fff4e5] text-[#8a4f0e]' : 'bg-[#f3f5f9] text-[#1b2a52]',
      )}
    >
      {children}
    </span>
  )
}

function Figure({ label, note, children, strong }: { label: string; note?: string; children: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="flex min-w-0 flex-col">
        <span className={cn('text-[15px] leading-6', strong ? 'font-medium text-[var(--ink)]' : 'text-[#5b5f6e]')}>{label}</span>
        {note && <span className="text-[13px] leading-5 text-[#8f94a1]">{note}</span>}
      </span>
      <span className="shrink-0 text-right">{children}</span>
    </div>
  )
}

function Estimate({ tags, lines, total, totalLabel, returns }: { tags: React.ReactNode; lines: Line[]; total: number; totalLabel: string; returns: React.ReactNode }) {
  return (
    <aside aria-label="Your estimate" aria-live="polite" className="flex flex-col overflow-hidden rounded-3xl bg-white ring-1 ring-[#e3e7ef] shadow-[0_8px_30px_rgba(16,24,40,0.06)]">
      <div className="flex flex-col gap-3 px-6 pb-5 pt-6">
        <span className="text-[18px] font-medium">Your estimate</span>
        <div className="flex flex-wrap gap-1.5">{tags}</div>
      </div>
      {/* what it costs: one line per piece, each with what drives it */}
      <div className="flex flex-col gap-3.5 border-t border-[#eef0f4] px-6 py-5">
        {lines.map((l) => (
          <Figure key={l.item} label={l.item} note={l.note}>
            <span key={l.cost} className="rp-pop inline-block text-[15px] font-medium tabular-nums text-[#1b2a52]">
              {money(l.cost)}
            </span>
          </Figure>
        ))}
        <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-dashed border-[#dfe3ec] pt-4">
          <span className="text-[15px] font-medium">{totalLabel}</span>
          <span key={total} className="rp-pop inline-block text-[24px] font-medium tabular-nums text-[#1b2a52]">
            {money(total)}
          </span>
        </div>
      </div>
      {/* what it brings back */}
      <div className="flex flex-col gap-3.5 bg-[#f6f8fc] px-6 py-5">{returns}</div>
      <p className="border-t border-[#eef0f4] px-6 py-4 text-[13px] leading-5 text-[#8f94a1]">Sample estimate. Your quote comes after a site visit.</p>
    </aside>
  )
}

function AduEstimate({ size, finish, pos }: { size: AduSize; finish: Finish; pos: AduPos }) {
  const e = aduEstimate(size, finish)
  const fits = aduFits(size, pos)
  return (
    <Estimate
      tags={
        <>
          <Tag>
            {size.name} · {fmt(size.ft)} ft²
          </Tag>
          <Tag>{finish === 'premium' ? 'Premium' : 'Standard'} finish</Tag>
          <Tag tone={fits ? 'ok' : 'warn'}>
            {fits ? <Check className="size-3.5" strokeWidth={2.5} /> : <AlertTriangle className="size-3.5" />}
            {fits ? 'Fits your lot' : 'Outside the setbacks'}
          </Tag>
        </>
      }
      lines={e.lines}
      total={e.cost}
      totalLabel="Build cost"
      returns={
        <>
          <Figure label="Value added" note={e.valueNote} strong>
            <span key={e.value} className="rp-pop inline-block text-[20px] font-medium tabular-nums text-[var(--green)]">
              +{money(e.value)}
            </span>
          </Figure>
          <Figure label="Rental income" note={`Pays back the build in about ${Math.round(e.payback)} years`}>
            <span key={e.rent} className="rp-pop inline-block text-[15px] font-medium tabular-nums text-[#1b2a52]">
              {money(e.rent)} / mo
            </span>
          </Figure>
          <Figure label="Timeline">
            <span className="text-[15px] font-medium tabular-nums text-[#1b2a52]">{e.months}</span>
          </Figure>
        </>
      }
    />
  )
}

function SplitEstimate({ share, use }: { share: number; use: SplitUse }) {
  const e = splitEstimate(share, use)
  const ok = splitOk(share)
  return (
    <Estimate
      tags={
        <>
          <Tag>New lot · {fmt(e.back)} ft²</Tag>
          <Tag>{use === 'build' ? 'Build and sell' : 'Sell the lot'}</Tag>
          <Tag tone={ok ? 'ok' : 'warn'}>
            {ok ? <Check className="size-3.5" strokeWidth={2.5} /> : <AlertTriangle className="size-3.5" />}
            {ok ? 'Meets SB 9' : 'Too close to your home'}
          </Tag>
        </>
      }
      lines={e.lines}
      total={e.cost}
      totalLabel="Total cost"
      returns={
        <>
          <Figure label={use === 'build' ? 'New home sale' : 'New lot value'} note={e.valueNote}>
            <span key={e.value} className="rp-pop inline-block text-[15px] font-medium tabular-nums text-[#1b2a52]">
              {money(e.value)}
            </span>
          </Figure>
          <Figure label="Net gain" note="Sale minus all costs" strong>
            <span key={e.gain} className="rp-pop inline-block text-[20px] font-medium tabular-nums text-[var(--green)]">
              +{money(e.gain)}
            </span>
          </Figure>
          <Figure label="Timeline">
            <span className="text-[15px] font-medium tabular-nums text-[#1b2a52]">{e.months}</span>
          </Figure>
        </>
      }
    />
  )
}

function aduFits(size: AduSize, pos: AduPos) {
  const hw = size.w / 2
  const hd = size.d / 2
  return ([[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]] as Pt[]).every((p) => inside(place(pos.c, pos.deg, p), OPEN))
}

/* ---------- build guidelines: what zoning allows on this lot ---------- */

/** The lot drawn upright, street at the bottom: where the main home can go once each setback is kept. */
function SetbackDiagram() {
  const k = 1.7 // px per ft
  const W = 69 * k
  const H = 150 * k
  const x0 = 120
  const y0 = 28
  const { front, side, rear } = SETBACKS
  const env = { x: x0 + side * k, y: y0 + rear * k, w: (69 - side * 2) * k, h: (150 - front - rear) * k }
  const dim = 'fill-[#5b5f6e] text-[11px] font-medium'
  return (
    <div className="grid place-items-center rounded-3xl bg-[#f6f8fc] px-4 py-6 ring-1 ring-[#e6e9f0]">
      <svg viewBox="0 0 360 340" className="h-auto w-full max-w-[420px]" role="img" aria-label="Your lot with a 20 ft front, 10 ft side and 20 ft rear setback">
        {/* the lot, and the area left once setbacks are kept */}
        <rect x={x0} y={y0} width={W} height={H} rx={3} className="fill-white stroke-[#1b2a52]" strokeWidth={2} />
        <rect x={env.x} y={env.y} width={env.w} height={env.h} rx={2} className="fill-[#058071]/10 stroke-[#058071]" strokeWidth={1.5} strokeDasharray="5 4" />
        <text x={x0 + W / 2} y={env.y + env.h / 2} textAnchor="middle" className="fill-[#0b4f47] text-[12px] font-semibold">
          Main home
        </text>
        <text x={x0 + W / 2} y={env.y + env.h / 2 + 16} textAnchor="middle" className="fill-[#0b4f47] text-[11px]">
          can go here
        </text>
        {/* setback measures */}
        <text x={x0 + W / 2} y={y0 + (rear * k) / 2 + 4} textAnchor="middle" className={dim}>
          Rear {rear} ft
        </text>
        <text x={x0 + W / 2} y={y0 + H - (front * k) / 2 + 4} textAnchor="middle" className={dim}>
          Front {front} ft
        </text>
        <line x1={x0} x2={env.x} y1={y0 + H / 2 - 40} y2={y0 + H / 2 - 40} className="stroke-[#8f94a1]" strokeWidth={1} />
        <text x={x0 - 8} y={y0 + H / 2 - 36} textAnchor="end" className={dim}>
          Side {side} ft
        </text>
        <line x1={env.x + env.w} x2={x0 + W} y1={y0 + H / 2 - 40} y2={y0 + H / 2 - 40} className="stroke-[#8f94a1]" strokeWidth={1} />
        <text x={x0 + W + 8} y={y0 + H / 2 - 36} className={dim}>
          Side {side} ft
        </text>
        {/* the lot's own size */}
        <text x={x0 + W + 8} y={y0 + H - 6} className="fill-[#8f94a1] text-[11px]">
          150 ft deep
        </text>
        <text x={x0 - 8} y={y0 + H - 6} textAnchor="end" className="fill-[#8f94a1] text-[11px]">
          69 ft wide
        </text>
        {/* the street */}
        <rect x={20} y={y0 + H + 14} width={320} height={22} rx={11} className="fill-[#e3e7ef]" />
        <text x={180} y={y0 + H + 29} textAnchor="middle" className="fill-[#5b5f6e] text-[11px] font-medium">
          Crestview Drive
        </text>
      </svg>
    </div>
  )
}

const GLANCE = [
  { label: 'Largest home', value: '5,175 ft²', note: 'Floor area on this lot' },
  { label: 'Height', value: '28 ft', note: 'Two stories' },
  { label: 'ADU', value: '1,200 ft²', note: 'Allowed, detached' },
  { label: 'Lot split', value: 'Allowed', note: 'Under SB 9' },
]

const RULES: { icon: typeof Ruler; title: string; value: string; text: string }[] = [
  { icon: Ruler, title: 'Lot size', value: '10,350 ft²', text: 'About a quarter acre (0.24 acres).' },
  { icon: Home, title: 'Largest home', value: '5,175 ft²', text: 'Half the lot area in floor space. Your home is 3,760 ft², leaving 1,415 ft² to add.' },
  { icon: ArrowUpFromLine, title: 'Height', value: '28 ft', text: 'Measured within 15 ft of the front and rear of the building. Two stories.' },
  { icon: Car, title: 'Parking', value: '2 spaces', text: 'Two covered spaces for the main home. An ADU needs none this close to transit.' },
  { icon: HousePlus, title: 'ADU', value: 'Up to 1,200 ft²', text: 'Detached, up to 16 ft tall, 4 ft from the side and rear lot lines. An 800 ft² ADU is always allowed by state law.' },
  { icon: DoorOpen, title: 'Junior ADU', value: 'Up to 500 ft²', text: 'A unit inside your home, with its own entrance and a small kitchen.' },
  { icon: Columns2, title: 'Lot split', value: 'Allowed', text: 'One split into two lots under SB 9. Each keeps at least 40% of the land and 1,200 ft².' },
  { icon: Warehouse, title: 'Garage', value: '20 ft back', text: 'A garage sits 20 ft from the front lot line and 5 ft behind the front of the home.' },
]

const CANNOT = [
  'Build past the 20 ft front, 10 ft side or 20 ft rear setbacks with the main home.',
  'Go above 28 ft, or past two stories.',
  'Count on tandem parking for the main home beyond a single-car garage.',
]

function Guidelines() {
  return (
    <div className="flex flex-col gap-14">
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl bg-[#e6e9f0] ring-1 ring-[#e6e9f0] @min-[720px]:grid-cols-4">
        {GLANCE.map((g) => (
          <div key={g.label} className="flex flex-col gap-1 bg-white px-6 py-5">
            <span className="text-[13px] text-[#8f94a1]">{g.label}</span>
            <span className="text-[24px] font-medium leading-8 tabular-nums text-[#1b2a52]">{g.value}</span>
            <span className="text-[13px] leading-5 text-[#8f94a1]">{g.note}</span>
          </div>
        ))}
      </div>

      <section className="grid grid-cols-1 items-center gap-8 @min-[840px]:grid-cols-[minmax(0,1fr)_320px] @min-[840px]:gap-12">
        <SetbackDiagram />
        <div className="flex flex-col gap-4">
          <h2 className="text-[22px] font-medium leading-8">Setbacks</h2>
          <p className="text-[15px] leading-6 text-[#5b5f6e]">How far the main home must stay from each lot line. ADUs can sit closer, 4 ft from the side and rear.</p>
          <dl className="flex flex-col">
            {(
              [
                ['Front', SETBACKS.front],
                ['Sides', SETBACKS.side],
                ['Rear', SETBACKS.rear],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between border-b border-[#eef0f4] py-3 text-[15px] last:border-0">
                <dt className="text-[#5b5f6e]">{k}</dt>
                <dd className="font-medium tabular-nums text-[#1b2a52]">{v} ft</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-[22px] font-medium leading-8">The rules for your lot</h2>
        <ul className="flex flex-col">
          {RULES.map((r) => (
            <li key={r.title} className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-4 border-b border-[#eef0f4] py-5 last:border-0 @min-[720px]:grid-cols-[40px_200px_minmax(0,1fr)]">
              <span className="grid size-10 place-items-center rounded-full bg-[#f3f5f9] text-[#1b2a52]">
                <r.icon className="size-[18px]" strokeWidth={1.75} />
              </span>
              <span className="flex flex-col pt-2 @min-[720px]:pt-0">
                <span className="text-[16px] font-medium leading-6 @min-[720px]:leading-10">{r.title}</span>
                <span className="text-[15px] leading-6 tabular-nums text-[#1b2a52] @min-[720px]:hidden">{r.value}</span>
              </span>
              <span className="col-start-2 mt-1 flex flex-col gap-0.5 @min-[720px]:col-start-3 @min-[720px]:mt-0">
                <span className="hidden text-[16px] font-medium leading-6 tabular-nums text-[#1b2a52] @min-[720px]:block @min-[720px]:pt-2">{r.value}</span>
                <span className="text-[14px] leading-[22px] text-[#5b5f6e]">{r.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid grid-cols-1 gap-4 @min-[840px]:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-3xl bg-[#f6f8fc] p-6">
          <h3 className="text-[17px] font-medium">What you can’t do</h3>
          <ul className="flex flex-col gap-2.5">
            {CANNOT.map((c) => (
              <li key={c} className="flex gap-2.5 text-[14px] leading-[22px] text-[#5b5f6e]">
                <Minus className="mt-[3px] size-4 shrink-0 text-[#8f94a1]" />
                {c}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-3 rounded-3xl p-6 ring-1 ring-inset ring-[#e6e9f0]">
          <h3 className="text-[17px] font-medium">Worth checking</h3>
          <p className="text-[14px] leading-[22px] text-[#5b5f6e]">
            Parts of San Carlos sit in a Hillside Overlay, which can lower how much of the lot a home may cover. HOA rules or private covenants may also apply. Your Revive team confirms these with the city before design starts.
          </p>
        </div>
      </section>

      <p className="text-[13px] leading-5 text-[#8f94a1]">
        From San Carlos Municipal Code Title 18 (zone RS-3) and California ADU and SB 9 law. A guide, not legal advice; the city confirms what applies at permitting.
      </p>
    </div>
  )
}

/* ---------- the left side: the two things you can build, the rules apart from them, and how Revive helps ---------- */

const VIEWS = [
  { kind: 'adu', icon: HousePlus, name: 'ADU' },
  { kind: 'split', icon: Columns2, name: 'Lot split' },
  { kind: 'rules', icon: ScrollText, name: 'Build guidelines' },
] as const
const OPTIONS = VIEWS.slice(0, 2)

// how Revive helps, one line each
const LAND_HELP = [
  { icon: PencilRuler, text: 'Design sized to your lot' },
  { icon: FileCheck2, text: 'Permits and build handled' },
  { icon: CalendarClock, text: 'Pay at completion' },
]

function Nav({ kind, open }: { kind: LotKind; open: (k: LotKind) => void }) {
  const rules = kind === 'rules'
  return (
    <nav aria-label="Your land" className="flex flex-col rounded-3xl ring-1 ring-inset ring-[#e6e9f0]">
      <div className="flex flex-col gap-1 p-3">
        <span className="px-3 pb-2 pt-3 text-[18px] font-medium">What you can build</span>
        {OPTIONS.map((v) => {
          const on = v.kind === kind
          return (
            <button
              key={v.kind}
              onClick={() => open(v.kind)}
              aria-current={on ? 'page' : undefined}
              className={cn('group flex w-full items-center gap-4 rounded-2xl px-3 py-2.5 text-left transition-colors', on ? 'bg-[#eef1f7] ring-1 ring-inset ring-[#1b2a52]/15' : 'hover:bg-[#f6f8fc]')}
            >
              <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl', on ? 'bg-white text-[#1b2a52]' : 'bg-[#f3f5f9] text-[#5b5f6e]')}>
                <v.icon className="size-[22px]" strokeWidth={1.6} />
              </span>
              <span className={cn('min-w-0 flex-1 text-[17px] leading-6', on ? 'font-medium text-[#1b2a52]' : 'text-[var(--ink)]')}>{v.name}</span>
              <ChevronRight className={cn('size-4 shrink-0 transition-transform group-hover:translate-x-0.5', on ? 'text-[#1b2a52]' : 'text-[#b6b9c3]')} />
            </button>
          )
        })}
      </div>
      {/* the rules are reference, not an option: a quiet link along the bottom */}
      <button
        onClick={() => open('rules')}
        aria-current={rules ? 'page' : undefined}
        className={cn(
          'group flex items-center gap-3 rounded-b-3xl border-t border-[#eef0f4] px-6 py-4 text-left text-[15px] font-medium transition-colors',
          rules ? 'bg-[#f6f8fc] text-[#1b2a52]' : 'text-[var(--blue)] hover:bg-[#f6f8fc]',
        )}
      >
        <ScrollText className="size-[18px]" strokeWidth={1.75} />
        <span className="flex-1">Build guidelines</span>
        <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </button>
    </nav>
  )
}

function Values() {
  const [call, setCall] = useState(false)
  return (
    <div className="flex flex-col gap-4 rounded-2xl bg-[#f3f5f9] p-5">
      <span className="text-[17px] font-medium leading-6 text-[#1b2a52]">One team, plan to finish</span>
      <ul className="flex flex-col gap-2.5">
        {LAND_HELP.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-3 text-[15px] leading-6">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-[#1b2a52]">
              <Icon className="size-4" strokeWidth={1.75} />
            </span>
            {text}
          </li>
        ))}
      </ul>
      <button onClick={() => setCall(true)} className="flex h-11 items-center justify-center rounded-[12px] bg-[#1b2a52] text-[15px] font-medium text-white transition-colors hover:bg-[#24386b]">
        Discuss my land
      </button>
      {call && <ScheduleCallDialog onClose={() => setCall(false)} />}
    </div>
  )
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group inline-flex h-11 items-center gap-2.5 rounded-[12px] bg-[#f3f5f9] pl-1.5 pr-5 text-[15px] font-medium text-[#1b2a52] ring-1 ring-inset ring-[#e3e7ef] transition-colors hover:bg-[#e8ecf5]"
    >
      <span className="grid size-8 place-items-center rounded-full bg-white shadow-[0_1px_3px_rgba(16,24,40,0.12)]">
        <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
      </span>
      Back to your report
    </button>
  )
}

/* ---------- the page ---------- */

const HEAD = {
  adu: { title: 'ADU', tag: 'Eligible', text: 'A detached home in your backyard, up to 1,200 ft². Each choice updates your estimate.' },
  split: { title: 'Lot split', tag: 'Eligible', text: `Divide your ${fmt(LOT_FT)} ft² lot in two under SB 9. Each choice updates your estimate.` },
  rules: { title: 'Build guidelines', tag: 'Zone RS-3', text: 'Your lot is zoned for single-family homes, low density. Here is what the city and state allow you to build.' },
} as const

export function LotPlan({ kind, open, close }: { kind: LotKind; open: (k: LotKind) => void; close: () => void }) {
  const [size, setSize] = useState(ADU_SIZES[1])
  const [finish, setFinish] = useState<Finish>('standard')
  const [pos, setPos] = useState<AduPos>(START)
  const [share, setShare] = useState(0.5)
  const [use, setUse] = useState<SplitUse>('sell')
  const page = useRef<HTMLDivElement>(null)
  const pane = useRef<HTMLDivElement>(null)
  useEffect(() => {
    page.current?.scrollTo({ top: 0 })
    pane.current?.scrollTo({ top: 0 })
  }, [kind])
  const head = HEAD[kind]
  const guide = () => open('rules')

  // the guidelines are reference reading, so they get a page of their own: no side bar, one centred column, and the
  // back button on the column's left edge so it lines up with the title and everything under it
  if (kind === 'rules')
    return (
      <div ref={page} className="h-dvh overflow-y-auto bg-white font-sans text-[var(--ink)]">
        <div className="mx-auto flex max-w-[1080px] flex-col gap-8 px-4 pb-24 sm:px-10">
          <div className="sticky top-0 z-[600] -mx-4 flex h-[88px] items-center bg-white/95 px-4 backdrop-blur-md sm:-mx-10 sm:px-10 lg:h-[104px]">
            <BackButton onClick={close} />
          </div>
          <div className="@container flex animate-[roomIn_400ms_ease-out] flex-col gap-8">
            <header className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-[28px] font-medium leading-9 tracking-[-0.01em]">{head.title}</h1>
                <span className="flex items-center gap-1.5 rounded-full bg-[#dff1ed] px-3 py-1 text-[13px] font-medium text-[#0b4f47]">
                  <span className="size-1.5 rounded-full bg-[var(--green)]" /> {head.tag}
                </span>
              </div>
              <p className="max-w-[680px] text-[15px] leading-6 text-[#5b5f6e]">{head.text}</p>
            </header>
            <Guidelines />
          </div>
        </div>
      </div>
    )

  return (
    <div ref={page} className="h-dvh overflow-y-auto bg-white font-sans text-[var(--ink)] lg:grid lg:grid-cols-[392px_minmax(0,1fr)] lg:overflow-hidden">
      <aside className="hidden lg:flex lg:h-dvh lg:flex-col lg:pl-10">
        <div className="flex h-[104px] shrink-0 items-center">
          <BackButton onClick={close} />
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pb-8 [scrollbar-width:none]">
          <Nav kind={kind} open={open} />
          <Values />
        </div>
      </aside>
      <div ref={pane} className="min-w-0 px-4 sm:px-10 lg:h-dvh lg:overflow-y-auto lg:pl-12 lg:pr-10 lg:pt-[104px]">
        <div className="sticky top-0 z-[600] -mx-4 flex flex-col gap-3 bg-white/95 px-4 py-3 backdrop-blur-md sm:-mx-10 sm:px-10 lg:hidden">
          <span className="self-start">
            <BackButton onClick={close} />
          </span>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-10 sm:px-10">
            {VIEWS.map((v) => (
              <button
                key={v.kind}
                onClick={() => open(v.kind)}
                className={cn('flex shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 text-[14px] font-medium transition-colors', v.kind === kind ? 'bg-[#1b2a52] text-white' : 'bg-[#f3f5f9] text-[#5b5f6e]')}
              >
                <v.icon className="size-4" strokeWidth={1.75} />
                {v.name}
              </button>
            ))}
          </div>
        </div>
        <div className="mx-auto flex max-w-[1180px] flex-col gap-10 pb-24 pt-4 lg:mx-0 lg:pt-0">
          <div key={kind} className="@container flex animate-[roomIn_400ms_ease-out] flex-col gap-8">
            <header className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-[28px] font-medium leading-9 tracking-[-0.01em]">{head.title}</h1>
                <span className="flex items-center gap-1.5 rounded-full bg-[#dff1ed] px-3 py-1 text-[13px] font-medium text-[#0b4f47]">
                  <span className="size-1.5 rounded-full bg-[var(--green)]" /> {head.tag}
                </span>
              </div>
              <p className="max-w-[680px] text-[15px] leading-6 text-[#5b5f6e]">{head.text}</p>
            </header>
            {
              // the calculator: the steps on the left, the estimate they drive held beside them
              <div className="grid grid-cols-1 items-start gap-10 @min-[860px]:grid-cols-[minmax(0,1fr)_340px] @min-[860px]:gap-10">
                <div className="flex min-w-0 flex-col gap-8">
                  {kind === 'adu' ? (
                    <AduSteps size={size} setSize={setSize} finish={finish} setFinish={setFinish} pos={pos} setPos={setPos} guide={guide} />
                  ) : (
                    <SplitSteps share={share} setShare={setShare} use={use} setUse={setUse} guide={guide} />
                  )}
                </div>
                <div className="@min-[860px]:sticky @min-[860px]:top-6">{kind === 'adu' ? <AduEstimate size={size} finish={finish} pos={pos} /> : <SplitEstimate share={share} use={use} />}</div>
              </div>
            }
          </div>
          <div className="lg:hidden">
            <Values />
          </div>
        </div>
      </div>
    </div>
  )
}
