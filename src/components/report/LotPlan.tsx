import L from 'leaflet'
import { AlertTriangle, ArrowLeft, ArrowRight, Check, ChevronRight, Columns2, Crosshair, HousePlus, Minus, Move, Plus, RotateCw, Undo2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CircleMarker, MapContainer, Marker, Polygon, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet'
import { LotLines, PACK, PackLayers, SAT_LABELS, SATELLITE, STREETS, type Pack } from '@/components/property/MapPhotos'
import { ScheduleCallDialog } from '@/components/report/ScheduleCall'
import LAND from '@/data/landLot.json'
import { ADU_SIZES, FINISHES, LOT_FT, SPLIT_USES, aduEstimate, splitEstimate, type AduSize, type Finish, type SplitUse } from '@/data/lotPlan'
import { cn } from '@/lib/utils'

// The land plan, a page of its own opened from the report's "What can you build" cards: a light
// calculator for a backyard ADU or a lot split. The left side stays put: the way back, and both options
// with their totals. The right side: the estimate, the lot itself where the ADU can be dragged and turned
// (or the split line moved), the few choices that change the numbers, and what it all costs.

export type LotKind = 'adu' | 'split'

const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US')
const short = (n: number) => (n >= 1e6 ? `$${+(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3)}K`)
const fmt = (n: number) => n.toLocaleString('en-US')
const roi = (cost: number, value: number) => Math.round(((value - cost) / cost) * 100)
const SHADES = ['#1b2a52', '#2f4374', '#475b8d', '#6577a6', '#8796bd', '#aab5d2']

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

function LotMap({ kind, size, pos, setPos, share, children }: { kind: LotKind; size: AduSize; pos: AduPos; setPos: (p: AduPos) => void; share: number; children?: React.ReactNode }) {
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
    <div className="relative h-[440px] overflow-hidden rounded-3xl ring-1 ring-[#e3e7ef] @min-[720px]:h-[560px]">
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

/* ---------- the choices that change the numbers ---------- */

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

function Label({ children }: { children: React.ReactNode }) {
  return <span className="text-[13px] font-medium uppercase tracking-[0.06em] text-[#8f94a1]">{children}</span>
}

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn('flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors', on ? 'bg-[#eef1f7] ring-1 ring-inset ring-[#1b2a52]/20' : 'ring-1 ring-inset ring-[#e6e9f0] hover:bg-[#f6f8fc]')}
    >
      {children}
    </button>
  )
}

function AduControls({ size, setSize, finish, setFinish }: { size: AduSize; setSize: (s: AduSize) => void; finish: Finish; setFinish: (f: Finish) => void }) {
  return (
    <div className="flex flex-col gap-6">
      <div role="radiogroup" aria-label="ADU size" className="flex flex-col gap-2.5">
        <Label>Size</Label>
        {ADU_SIZES.map((s) => {
          const on = s.key === size.key
          return (
            <Choice key={s.key} on={on} onClick={() => setSize(s)}>
              <PlanThumb s={s} on={on} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={cn('text-[15px] leading-6', on ? 'font-medium text-[#1b2a52]' : 'text-[var(--ink)]')}>{s.name}</span>
                <span className="text-[13px] leading-5 text-[#8f94a1]">
                  {fmt(s.ft)} ft² · {s.baths} bath{s.baths > 1 ? 's' : ''}
                </span>
              </span>
              <span className="text-[14px] font-medium tabular-nums text-[#5b5f6e]">{short(aduEstimate(s, finish).cost)}</span>
            </Choice>
          )
        })}
      </div>
      <div role="radiogroup" aria-label="Finish" className="flex flex-col gap-2.5">
        <Label>Finish</Label>
        <div className="grid grid-cols-2 gap-2">
          {FINISHES.map((f) => {
            const on = f.key === finish
            return (
              <button
                key={f.key}
                role="radio"
                aria-checked={on}
                onClick={() => setFinish(f.key)}
                className={cn('flex flex-col gap-0.5 rounded-2xl px-3.5 py-3 text-left transition-colors', on ? 'bg-[#eef1f7] ring-1 ring-inset ring-[#1b2a52]/20' : 'ring-1 ring-inset ring-[#e6e9f0] hover:bg-[#f6f8fc]')}
              >
                <span className={cn('text-[15px] leading-6', on ? 'font-medium text-[#1b2a52]' : 'text-[var(--ink)]')}>{f.name}</span>
                <span className="text-[13px] leading-[18px] text-[#8f94a1]">{f.text}</span>
              </button>
            )
          })}
        </div>
      </div>
      <p className="flex items-start gap-2 text-[13px] leading-5 text-[#8f94a1]">
        <Move className="mt-0.5 size-3.5 shrink-0" /> Drag the ADU on the map to place it, and turn it with the round handle.
      </p>
    </div>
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

function SplitControls({ share, setShare, use, setUse }: { share: number; setShare: (n: number) => void; use: SplitUse; setUse: (u: SplitUse) => void }) {
  const est = splitEstimate(share, use)
  const ok = splitOk(share)
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Label>New lot size</Label>
        <div className="flex items-baseline justify-between">
          <span className="text-[24px] font-medium tabular-nums text-[#1b2a52]">{fmt(est.back)} ft²</span>
          <span className="text-[14px] tabular-nums text-[#5b5f6e]">{Math.round(share * 100)}% of the lot</span>
        </div>
        <input
          type="range"
          min={40}
          max={60}
          step={1}
          value={Math.round(share * 100)}
          onChange={(e) => setShare(+e.target.value / 100)}
          aria-label="New lot share of the lot"
          className="lp-range w-full"
          style={{ ['--p' as string]: `${(share * 100 - 40) * 5}%` }}
        />
        <div className="flex justify-between text-[12px] text-[#8f94a1]">
          <span>40%</span>
          <span>60%</span>
        </div>
        {!ok && (
          <p role="status" className="flex items-start gap-2 rounded-xl bg-[#fff4e5] px-3 py-2.5 text-[13px] leading-5 text-[#8a4f0e]">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> The line comes within 4 ft of your home. Keep the new lot at {Math.round(maxShare() * 100)}% or less.
          </p>
        )}
      </div>
      <div role="radiogroup" aria-label="Plan for the new lot" className="flex flex-col gap-2.5">
        <Label>The new lot</Label>
        {SPLIT_USES.map((u) => {
          const on = u.key === use
          const e = splitEstimate(share, u.key)
          return (
            <Choice key={u.key} on={on} onClick={() => setUse(u.key)}>
              <span className={cn('grid size-5 shrink-0 place-items-center rounded-full ring-1 ring-inset', on ? 'bg-[#1b2a52] ring-[#1b2a52]' : 'ring-[#b6bdca]')}>{on && <span className="size-2 rounded-full bg-white" />}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={cn('text-[15px] leading-6', on ? 'font-medium text-[#1b2a52]' : 'text-[var(--ink)]')}>{u.name}</span>
                <span className="text-[13px] leading-5 text-[#8f94a1]">{u.text}</span>
              </span>
              <span className="text-[14px] font-medium tabular-nums text-[var(--green)]">+{short(e.gain)}</span>
            </Choice>
          )
        })}
      </div>
      <p className="text-[13px] leading-5 text-[#8f94a1]">California’s SB 9 allows one split into two lots, each at least 40% of the original.</p>
    </div>
  )
}

function maxShare() {
  let s = 0.6
  while (s > 0.4 && !splitOk(s)) s -= 0.01
  return s
}

/* ---------- the estimate: three figures up top, the cost lines below ---------- */

function Stat({ label, children, sub }: { label: string; children: React.ReactNode; sub: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 px-6 py-6 @min-[640px]:px-7">
      <dt className="text-[13px] text-[#8f94a1]">{label}</dt>
      <dd className="text-[28px] font-medium leading-9 tabular-nums">{children}</dd>
      <dd className="text-[13px] leading-5 text-[#8f94a1]">{sub}</dd>
    </div>
  )
}

function Costs({ lines, total, months }: { lines: { item: string; cost: number }[]; total: number; months: string }) {
  const [hl, setHl] = useState<number | null>(null)
  const sorted = [...lines].sort((a, b) => b.cost - a.cost)
  return (
    <section id="lot-costs" className="flex scroll-mt-8 flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h2 className="text-[24px] font-medium leading-8">Cost breakdown</h2>
        <p className="max-w-[640px] text-[15px] leading-6 text-[#5b5f6e]">Estimated from local builder pricing. Your final quote comes after a site visit.</p>
      </div>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" onMouseLeave={() => setHl(null)}>
        {sorted.map((l, i) => (
          <span
            key={l.item}
            onMouseEnter={() => setHl(i)}
            className={cn('h-full transition-[flex-grow,opacity] duration-300', hl !== null && hl !== i && 'opacity-35')}
            style={{ flexGrow: l.cost, background: SHADES[i] }}
          />
        ))}
      </div>
      <ul className="flex flex-col" onMouseLeave={() => setHl(null)}>
        {sorted.map((l, i) => (
          <li
            key={l.item}
            onMouseEnter={() => setHl(i)}
            className={cn('flex items-center gap-3 border-b border-[#eef0f4] py-3.5 text-[15px] transition-opacity first:pt-0', hl !== null && hl !== i && 'opacity-45')}
          >
            <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: SHADES[i] }} />
            <span className="min-w-0 flex-1 truncate">{l.item}</span>
            <span className="text-[13px] tabular-nums text-[#8f94a1]">{Math.round((l.cost / total) * 100)}%</span>
            <span className="w-[92px] text-right font-medium tabular-nums">{money(l.cost)}</span>
          </li>
        ))}
        <li className="flex items-center justify-between pt-4 text-[15px]">
          <span className="font-medium">Total</span>
          <span className="font-semibold tabular-nums text-[#1b2a52]">{money(total)}</span>
        </li>
        <li className="flex items-center justify-between pt-2 text-[14px] text-[#5b5f6e]">
          <span>Timeline</span>
          <span className="tabular-nums">{months}</span>
        </li>
      </ul>
    </section>
  )
}

/* ---------- the left sheet: both options, then the totals for the one open ---------- */

type State = { size: AduSize; finish: Finish; share: number; use: SplitUse }

const OPTIONS = [
  { kind: 'adu', icon: HousePlus, name: 'Backyard ADU' },
  { kind: 'split', icon: Columns2, name: 'Lot split' },
] as const

function Sheet({ kind, open, st }: { kind: LotKind; open: (k: LotKind) => void; st: State }) {
  const [call, setCall] = useState(false)
  const adu = aduEstimate(st.size, st.finish)
  const split = splitEstimate(st.share, st.use)
  const figs = { adu: { cost: adu.cost, gain: adu.value }, split: { cost: split.cost, gain: split.gain } }
  return (
    <div className="flex flex-col rounded-3xl ring-1 ring-inset ring-[#e6e9f0]">
      <div className="px-6 pb-3 pt-6">
        <span className="text-[18px] font-medium">What you can build</span>
      </div>
      <ul className="flex flex-col gap-1 px-3">
        {OPTIONS.map((o) => {
          const on = o.kind === kind
          const Icon = o.icon
          return (
            <li key={o.kind}>
              <button
                onClick={() => open(o.kind)}
                aria-current={on ? 'page' : undefined}
                className={cn('group flex w-full items-center gap-4 rounded-2xl px-3 py-3 text-left transition-colors', on ? 'bg-[#eef1f7] ring-1 ring-inset ring-[#1b2a52]/15' : 'hover:bg-[#f6f8fc]')}
              >
                <span className={cn('grid size-14 shrink-0 place-items-center rounded-xl', on ? 'bg-white text-[#1b2a52]' : 'bg-[#f3f5f9] text-[#5b5f6e]')}>
                  <Icon className="size-6" strokeWidth={1.6} />
                </span>
                <span className={cn('min-w-0 flex-1 text-[17px] leading-6', on ? 'font-medium text-[#1b2a52]' : 'text-[var(--ink)]')}>{o.name}</span>
                <span className="flex shrink-0 flex-col items-end tabular-nums">
                  <span className="text-[17px] font-medium leading-6">{short(figs[o.kind].cost)}</span>
                  <span className="text-[14px] font-medium leading-5 text-[var(--green)]">+{short(figs[o.kind].gain)}</span>
                </span>
                <ChevronRight className={cn('size-4 shrink-0 transition-transform group-hover:translate-x-0.5', on ? 'text-[#1b2a52]' : 'text-[#b6b9c3]')} />
              </button>
            </li>
          )
        })}
      </ul>
      <dl className="mx-6 mt-4 flex flex-col gap-3 border-t border-dashed border-[#dfe3ec] py-5 text-[15px] leading-6">
        {kind === 'adu' ? (
          <>
            <Row k="Build cost" v={money(adu.cost)} />
            <Row k="Value added" v={`+${money(adu.value)}`} teal />
            <Row k="Return on cost" v={`${roi(adu.cost, adu.value)}%`} />
            <Row k="Rental income" v={`${money(adu.rent)} / mo`} total />
          </>
        ) : (
          <>
            <Row k="Total cost" v={money(split.cost)} />
            <Row k={st.use === 'build' ? 'New home sale' : 'New lot value'} v={money(split.value)} />
            <Row k="Timeline" v={split.months} />
            <Row k="Net gain" v={`+${money(split.gain)}`} total teal />
          </>
        )}
      </dl>
      <div className="flex flex-col gap-4 rounded-b-3xl bg-[#f6f8fc] px-6 py-6">
        <p className="text-[14px] leading-[22px] text-[#5b5f6e]">Revive handles design, permits and the build with vetted local teams. Pay when it’s done.</p>
        <button
          onClick={() => setCall(true)}
          className="flex h-12 items-center justify-center rounded-xl bg-white text-[16px] font-medium text-[#1b2a52] ring-1 ring-inset ring-[#cfd6e4] transition-colors hover:bg-[#1b2a52] hover:text-white hover:ring-[#1b2a52]"
        >
          Explore this opportunity
        </button>
      </div>
      {call && <ScheduleCallDialog onClose={() => setCall(false)} />}
    </div>
  )
}

function Row({ k, v, teal, total }: { k: string; v: string; teal?: boolean; total?: boolean }) {
  return (
    <div className={cn('flex justify-between gap-4', total && 'border-t border-[#eef0f4] pt-3')}>
      <dt className={total ? 'font-medium text-[var(--ink)]' : 'text-[#5b5f6e]'}>{k}</dt>
      <dd className={cn('tabular-nums', total ? 'font-semibold' : 'font-medium', teal ? 'text-[var(--green)]' : 'text-[#1b2a52]')}>{v}</dd>
    </div>
  )
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group inline-flex h-11 items-center gap-2.5 rounded-full bg-[#f3f5f9] pl-1.5 pr-5 text-[15px] font-medium text-[#1b2a52] ring-1 ring-inset ring-[#e3e7ef] transition-colors hover:bg-[#e8ecf5]"
    >
      <span className="grid size-8 place-items-center rounded-full bg-white shadow-[0_1px_3px_rgba(16,24,40,0.12)]">
        <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
      </span>
      Back to your report
    </button>
  )
}

/* ---------- the page ---------- */

export function LotPlan({ kind, open, close }: { kind: LotKind; open: (k: LotKind) => void; close: () => void }) {
  const [size, setSize] = useState(ADU_SIZES[1])
  const [finish, setFinish] = useState<Finish>('standard')
  const [pos, setPos] = useState<AduPos>(START)
  const [share, setShare] = useState(0.5)
  const [use, setUse] = useState<SplitUse>('sell')
  const st = { size, finish, share, use }
  const page = useRef<HTMLDivElement>(null)
  const pane = useRef<HTMLDivElement>(null)
  useEffect(() => {
    page.current?.scrollTo({ top: 0 })
    pane.current?.scrollTo({ top: 0 })
  }, [kind])

  const adu = useMemo(() => aduEstimate(size, finish), [size, finish])
  const split = useMemo(() => splitEstimate(share, use), [share, use])
  const toCosts = () => document.getElementById('lot-costs')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const isAdu = kind === 'adu'

  return (
    <div ref={page} className="h-dvh overflow-y-auto bg-white font-sans text-[var(--ink)] lg:grid lg:grid-cols-[432px_minmax(0,1fr)] lg:overflow-hidden">
      <aside className="hidden lg:flex lg:h-dvh lg:flex-col lg:pl-10">
        <div className="flex h-[104px] shrink-0 items-center">
          <BackButton onClick={close} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto pb-8 [scrollbar-width:none]">
          <Sheet kind={kind} open={open} st={st} />
        </div>
      </aside>
      <div ref={pane} className="min-w-0 px-4 sm:px-10 lg:h-dvh lg:overflow-y-auto lg:pl-12 lg:pr-10 lg:pt-[104px]">
        <div className="sticky top-0 z-[600] -mx-4 flex flex-col gap-3 bg-white/95 px-4 py-3 backdrop-blur-md sm:-mx-10 sm:px-10 lg:hidden">
          <span className="self-start">
            <BackButton onClick={close} />
          </span>
          <div className="flex gap-2">
            {OPTIONS.map((o) => (
              <button
                key={o.kind}
                onClick={() => open(o.kind)}
                className={cn('flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[14px] font-medium transition-colors', o.kind === kind ? 'bg-[#1b2a52] text-white' : 'bg-[#f3f5f9] text-[#5b5f6e]')}
              >
                <o.icon className="size-4" strokeWidth={1.75} />
                {o.name}
              </button>
            ))}
          </div>
        </div>
        <div className="mx-auto flex max-w-[1120px] flex-col gap-6 pb-24 pt-4 lg:mx-0 lg:pt-0">
          <div key={kind} className="@container flex animate-[roomIn_400ms_ease-out] flex-col gap-16 lg:gap-20">
            <header className="flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-[28px] font-medium leading-9 tracking-[-0.01em]">{isAdu ? 'Backyard ADU' : 'Lot split'}</h1>
                  <span className="flex items-center gap-1.5 rounded-full bg-[#dff1ed] px-3 py-1 text-[13px] font-medium text-[#0b4f47]">
                    <span className="size-1.5 rounded-full bg-[var(--green)]" /> Eligible
                  </span>
                </div>
                <p className="max-w-[680px] text-[15px] leading-6 text-[#5b5f6e]">
                  {isAdu
                    ? `A detached home in your backyard, up to 1,200 ft². Choose a size and place it on your ${fmt(LOT_FT)} ft² lot.`
                    : `Divide your ${fmt(LOT_FT)} ft² lot in two under SB 9, then sell the new lot or build on it.`}
                </p>
              </div>
              <dl className="grid grid-cols-1 divide-y divide-[#eef0f4] overflow-hidden rounded-3xl bg-white ring-1 ring-[#e6e9f0] @min-[720px]:grid-cols-3 @min-[720px]:divide-x @min-[720px]:divide-y-0">
                {isAdu ? (
                  <>
                    <Stat label="Build cost" sub={<CostLink onClick={toCosts} />}>
                      <span key={adu.cost} className="rp-pop inline-block text-[#1b2a52]">{money(adu.cost)}</span>
                    </Stat>
                    <Stat label="Value added" sub={`${roi(adu.cost, adu.value)}% return on cost`}>
                      <span key={adu.value} className="rp-pop inline-block text-[var(--green)]">+{money(adu.value)}</span>
                    </Stat>
                    <Stat label="Rental income" sub={`Pays back in about ${Math.round(adu.payback)} years`}>
                      <span key={adu.rent} className="rp-pop inline-block text-[#1b2a52]">
                        {money(adu.rent)}
                        <span className="text-[15px] font-normal text-[#8f94a1]"> / mo</span>
                      </span>
                    </Stat>
                  </>
                ) : (
                  <>
                    <Stat label="Total cost" sub={<CostLink onClick={toCosts} />}>
                      <span key={split.cost} className="rp-pop inline-block text-[#1b2a52]">{money(split.cost)}</span>
                    </Stat>
                    <Stat label={use === 'build' ? 'New home sale' : 'New lot value'} sub={use === 'build' ? `${fmt(split.homeFt)} ft² new home` : `${fmt(split.back)} ft² lot`}>
                      <span key={split.value} className="rp-pop inline-block text-[#1b2a52]">{money(split.value)}</span>
                    </Stat>
                    <Stat label="Net gain" sub="After split and build costs">
                      <span key={split.gain} className="rp-pop inline-block text-[var(--green)]">+{money(split.gain)}</span>
                    </Stat>
                  </>
                )}
              </dl>
            </header>

            <section className="flex flex-col gap-6">
              <div className="flex flex-col gap-1.5">
                <h2 className="text-[24px] font-medium leading-8">{isAdu ? 'Plan it on your lot' : 'Draw the new lot'}</h2>
                <p className="max-w-[640px] text-[15px] leading-6 text-[#5b5f6e]">
                  {isAdu ? 'The dashed area is your backyard after setbacks: 4 ft from the lot lines and 6 ft from your home.' : 'Move the line to size the new lot. Your home stays on the front lot.'}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-8 @min-[840px]:grid-cols-[minmax(0,1fr)_300px] @min-[840px]:gap-8">
                <LotMap kind={kind} size={size} pos={pos} setPos={setPos} share={share} />
                {isAdu ? <AduControls size={size} setSize={setSize} finish={finish} setFinish={setFinish} /> : <SplitControls share={share} setShare={setShare} use={use} setUse={setUse} />}
              </div>
            </section>

            {isAdu ? <Costs lines={adu.lines} total={adu.cost} months={adu.months} /> : <Costs lines={split.lines} total={split.cost} months={split.months} />}
          </div>
          <div className="mt-10 lg:hidden">
            <Sheet kind={kind} open={open} st={st} />
          </div>
        </div>
      </div>
    </div>
  )
}

function CostLink({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="group flex items-center gap-1 font-medium text-[var(--blue)] hover:underline">
      See cost breakdown <ArrowRight className="size-3.5 rotate-90 transition-transform group-hover:translate-y-0.5" />
    </button>
  )
}
