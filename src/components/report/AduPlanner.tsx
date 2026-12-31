import { AlertTriangle, Check, Plus, RotateCw, X } from 'lucide-react'
import { Fragment, useEffect, useState } from 'react'
import { CircleMarker, MapContainer, Marker, Polygon, Polyline, TileLayer, Tooltip } from 'react-leaflet'
import { LotLines, MapLayersSwitch, PACK, PackLayers, SAT_LABELS, SATELLITE, STREETS, type Pack } from '@/components/property/MapPhotos'
import { AXIS, DragBody, HOUSE, LOT, Legend, MOVE_ICON, OPEN, PlanThumb, ROTATE_ICON, Zoom, centroid, inside, lotBounds, place, planLines, toFt, toLL, type Pt } from '@/components/report/LotPlan'
import { ScheduleCallDialog } from '@/components/report/ScheduleCall'
import { ADU_SIZES, aduEstimate, type AduSize, type Finish } from '@/data/lotPlan'
import { cn } from '@/lib/utils'

// The ADU page's calculator, built like the expand page's: pick a type of ADU, see it on the lot (drag it, turn it),
// add another if you like, and a sheet that adds it all up. Every ADU counts toward the space the city allows for ADUs
// on this lot; going over says so in red, as the expand page does at the zoning limit.

/** the most ADU space the city allows on this lot, all ADUs together (sample) */
const ADU_LIMIT = 1_200

const money = (n: number) => (Math.abs(n) >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3).toLocaleString('en-US')}K`)
const signed = (n: number) => `${n >= 0 ? '+' : '−'}${money(Math.abs(n))}`
const fmt = (n: number) => n.toLocaleString('en-US')
const ft = (n: number) => `${fmt(n)} ft²`
const rooms = (s: AduSize) => `${s.beds ? `${s.beds} bd · ` : ''}${s.baths} ba`
// each type's short name, as a homeowner would ask for it
const NAME: Record<string, string> = { studio: 'Studio', one: '1 bedroom', two: '2 bedroom', twoPlus: '2 bed, 2 bath', three: '3 bedroom' }
const sizeOf = (key: string) => ADU_SIZES.find((s) => s.key === key) ?? ADU_SIZES[0]

type Unit = { id: number; key: string; finish: Finish; c: Pt; deg: number }

/* ---------- geometry: each unit's corners, whether it sits in the open area, and whether two overlap ---------- */

const cornersOf = (u: Unit): Pt[] => {
  const s = sizeOf(u.key)
  return ([[-s.w / 2, -s.d / 2], [s.w / 2, -s.d / 2], [s.w / 2, s.d / 2], [-s.w / 2, s.d / 2]] as Pt[]).map((p) => place(u.c, u.deg, p))
}
// two convex shapes overlap unless some edge of one separates them
function overlap(a: Pt[], b: Pt[]) {
  for (const r of [a, b])
    for (let i = 0; i < r.length; i++) {
      const [x1, y1] = r[i]
      const [x2, y2] = r[(i + 1) % r.length]
      const n: Pt = [y1 - y2, x2 - x1]
      const pa = a.map((p) => p[0] * n[0] + p[1] * n[1])
      const pb = b.map((p) => p[0] * n[0] + p[1] * n[1])
      if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false
    }
  return true
}
type Fit = 'ok' | 'out' | 'overlap'
function fitOf(u: Unit, all: Unit[]): Fit {
  const c = cornersOf(u)
  if (!c.every((p) => inside(p, OPEN))) return 'out'
  if (all.some((o) => o.id !== u.id && overlap(c, cornersOf(o)))) return 'overlap'
  return 'ok'
}
/** a free spot for a new unit: the open point nearest the middle of the yard where it fits without touching the others */
function freeSpot(key: string, all: Unit[], fallback: Pt = centroid(OPEN)): Pt {
  const mid = centroid(OPEN)
  const xs = OPEN.map((p) => p[0])
  const ys = OPEN.map((p) => p[1])
  const spots: Pt[] = []
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 2) for (let y = Math.min(...ys); y <= Math.max(...ys); y += 2) spots.push([x, y])
  spots.sort((a, b) => Math.hypot(a[0] - mid[0], a[1] - mid[1]) - Math.hypot(b[0] - mid[0], b[1] - mid[1]))
  return spots.find((c) => fitOf({ id: -1, key, finish: 'standard', c, deg: AXIS }, all) === 'ok') ?? fallback
}

/* ---------- the map: the lot, the open area, and every ADU; the one being edited has the handles ---------- */

function AduMap({ units, active, setActive, update }: { units: Unit[]; active: number; setActive: (id: number) => void; update: (id: number, p: Partial<Unit>) => void }) {
  const [satellite, setSatellite] = useState(true)
  const [lotLines, setLotLines] = useState(true)
  const [pack, setPack] = useState<Pack | null>(null)
  const [drag, setDrag] = useState<Pt | null>(null)
  useEffect(() => {
    if (PACK) fetch(`${PACK}map-pack.json`).then((r) => r.json()).then(setPack, () => {})
  }, [])
  const a = units.find((u) => u.id === active) ?? units[0]
  const s = a ? sizeOf(a.key) : ADU_SIZES[0]
  const fit = a ? fitOf(a, units) : 'ok'
  const teal = satellite ? '#3fe0c5' : '#058071'
  const amber = '#e0902c'
  const turn = (deg: number) => {
    // settle on the lot's own lines when close to them
    const snap = [0, 90, 180, 270].map((k) => AXIS + k).find((t) => Math.abs((((deg - t) % 360) + 540) % 360 - 180) < 4)
    update(a.id, { deg: snap ?? deg })
  }
  return (
    <div className="relative h-[440px] overflow-hidden rounded-[20px] ring-1 ring-[#e3e7ef]">
      <MapContainer bounds={lotBounds} boundsOptions={{ padding: [28, 28] }} maxZoom={22} minZoom={17} zoomSnap={0.25} zoomControl={false} scrollWheelZoom={false} attributionControl className="land-map h-full w-full bg-[#f3f5f9]">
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
        {lotLines && <LotLines satellite={satellite} />}
        <Polygon positions={OPEN.map(toLL)} interactive={false} pathOptions={{ color: teal, weight: 1.5, dashArray: '5 5', fillColor: teal, fillOpacity: 0.14 }} />
        <Polygon positions={LOT.map(toLL)} interactive={false} pathOptions={{ color: satellite ? '#ffd24d' : '#1b2a52', weight: 2.5, fill: false }} />
        <Polygon positions={HOUSE.map(toLL)} interactive={false} pathOptions={{ color: '#1b2a52', weight: 1, fillColor: '#1b2a52', fillOpacity: 0.85 }} />
        {units.map((u, i) => {
          const on = u.id === a.id
          const ok = fitOf(u, units) === 'ok'
          const us = sizeOf(u.key)
          return (
            <Fragment key={u.id}>
              <Polygon
                key={`${u.id}-${on}-${ok}-${satellite}`}
                positions={cornersOf(u).map(toLL)}
                pathOptions={{ color: ok ? '#ffffff' : amber, weight: on ? 2.5 : 1.5, fillColor: ok ? '#058071' : amber, fillOpacity: on ? 0.92 : 0.6 }}
                className="lp-adu"
                eventHandlers={{
                  mousedown: (e) => {
                    setActive(u.id)
                    e.target._map.dragging.disable()
                    setDrag(toFt([e.latlng.lng, e.latlng.lat]))
                  },
                }}
              />
              {planLines(us).map((l, j) => (
                <Polyline key={j} positions={l.map((p) => toLL(place(u.c, u.deg, p)))} interactive={false} pathOptions={{ color: '#ffffff', weight: 1.2, opacity: on ? 0.45 : 0.3 }} />
              ))}
              {/* the label rides on a point at the unit's centre, so it follows the unit as it moves */}
              <CircleMarker center={toLL(u.c)} radius={0} interactive={false} pathOptions={{ opacity: 0, fillOpacity: 0 }}>
                <Tooltip permanent direction="center" className="land-label">
                  <span className="block text-[11px] font-semibold">{units.length > 1 ? `ADU ${i + 1} · ` : ''}{fmt(us.ft)} ft²</span>
                </Tooltip>
              </CircleMarker>
            </Fragment>
          )
        })}
        {a && (
          <>
            <DragBody drag={drag} setDrag={setDrag} onMove={(d) => update(a.id, { c: [a.c[0] + d[0], a.c[1] + d[1]] })} />
            {/* handles that also work by touch: move from the corner, turn from the end */}
            <Marker
              position={toLL(place(a.c, a.deg, [s.w / 2 + 6, -s.d / 2 - 6]))}
              icon={MOVE_ICON}
              draggable
              title="Drag to move the ADU"
              eventHandlers={{ drag: (e) => update(a.id, { c: place(toFt([e.target.getLatLng().lng, e.target.getLatLng().lat]), a.deg, [-s.w / 2 - 6, s.d / 2 + 6]) }) }}
            />
            <Marker
              position={toLL(place(a.c, a.deg, [0, s.d / 2 + 9]))}
              icon={ROTATE_ICON}
              draggable
              title="Drag to turn the ADU"
              eventHandlers={{
                drag: (e) => {
                  const p = toFt([e.target.getLatLng().lng, e.target.getLatLng().lat])
                  turn((Math.atan2(p[1] - a.c[1], p[0] - a.c[0]) * 180) / Math.PI)
                },
              }}
            />
          </>
        )}
        <Zoom />
      </MapContainer>

      <div className="absolute left-3 top-3 z-[500]">
        <MapLayersSwitch satellite={satellite} setSatellite={setSatellite} lotLines={lotLines} setLotLines={setLotLines} />
      </div>
      <div className="absolute right-3 top-3 z-[500] flex items-center rounded-full border border-[#e3e7ef] bg-white p-0.5 shadow-sm">
        <button onClick={() => turn(a.deg + 90)} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium text-[#1b2a52] hover:bg-[#f3f5f9]">
          <RotateCw className="size-3.5" /> Turn
        </button>
      </div>
      {/* whether the ADU being edited sits where it can be built */}
      <div
        role="status"
        className={cn(
          'absolute left-1/2 top-14 z-[500] flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium shadow-[0_4px_14px_rgba(16,24,40,0.18)]',
          fit === 'ok' ? 'bg-white text-[#0b4f47]' : 'bg-[#fff4e5] text-[#8a4f0e]',
        )}
      >
        {fit === 'ok' ? <Check className="size-3.5" strokeWidth={2.5} /> : <AlertTriangle className="size-3.5" />}
        {fit === 'ok' ? 'Fits within the setbacks' : fit === 'out' ? 'Move it inside the dashed area' : 'Move it apart from the other ADU'}
      </div>
      <Legend
        satellite={satellite}
        items={[
          ['#058071', 'ADU'],
          ['#7fd8cb', 'Buildable area'],
          ['#1b2a52', 'Your home'],
        ]}
      />
    </div>
  )
}

/* ---------- the types: one grey sheet, the chosen type lifted out as a white card ---------- */

function Types({ current, choose }: { current: string; choose: (key: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Type of ADU" className="grid grid-cols-2 gap-1.5 rounded-[24px] bg-[#f3f5f9] p-1.5 @min-[560px]:grid-cols-3 @min-[820px]:grid-cols-5">
      {ADU_SIZES.map((s) => {
        const on = s.key === current
        return (
          <button
            key={s.key}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => choose(s.key)}
            className={cn('flex flex-col items-start rounded-[18px] p-3 text-left transition-[background-color,box-shadow] duration-200', on ? 'bg-white shadow-[0_2px_10px_rgba(16,24,40,0.08)]' : 'hover:bg-white/50')}
          >
            {/* its floor plan, drawn to one scale so sizes compare at a glance */}
            <span className={cn('grid h-[76px] w-full place-items-center rounded-[12px] transition-colors', on ? 'bg-[#eef7f5]' : 'bg-white/70')}>
              <PlanThumb s={s} on={on} className="size-[68px]" />
            </span>
            <span className="mt-2.5 text-[15px] font-medium leading-5 text-[#1b2a52]">{NAME[s.key]}</span>
            <span className="mt-0.5 text-[12px] leading-4 tabular-nums text-[#8f94a1]">
              {fmt(s.ft)} ft² · {rooms(s)}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/* ---------- the sheet: the ADUs on the lot, then what they add up to ---------- */

function Radio({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className="group flex items-center gap-2 text-[14px]">
      <span className={cn('grid size-[18px] place-items-center rounded-full border-[1.5px] bg-white transition-colors', on ? 'border-[#1b2a52]' : 'border-[#c9d0dc] group-hover:border-[#8f94a1]')}>
        <span className={cn('size-2 rounded-full bg-[#1b2a52] transition-transform duration-150', on ? 'scale-100' : 'scale-0')} />
      </span>
      <span className={on ? 'font-medium text-[#1b2a52]' : 'text-[#5b5f6e]'}>{children}</span>
    </button>
  )
}

function UnitRow({ u, n, many, on, pick, update, remove }: { u: Unit; n: number; many: boolean; on: boolean; pick: () => void; update: (p: Partial<Unit>) => void; remove: () => void }) {
  const s = sizeOf(u.key)
  const e = aduEstimate(s, u.finish)
  return (
    <div
      onClick={pick}
      className={cn('relative grid cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 rounded-[16px] px-4 py-4 transition-colors @min-[620px]:grid-cols-[auto_minmax(0,1fr)_auto_auto]', on ? 'bg-[#f3f5f9]' : 'hover:bg-[#f8f9fb]')}
    >
      <PlanThumb s={s} on />
      <span className="flex min-w-0 flex-col">
        <span className="text-[15px] font-medium leading-5 text-[#1b2a52]">
          {many ? `ADU ${n} · ` : ''}
          {NAME[u.key]}
        </span>
        <span className="text-[13px] leading-5 tabular-nums text-[#5b5f6e]">
          {ft(s.ft)} · Est. rent ${fmt(e.rent)}/mo
        </span>
      </span>
      <span role="radiogroup" aria-label="Finish" onClick={(ev) => ev.stopPropagation()} className="col-span-2 flex items-center gap-5 @min-[620px]:col-span-1">
        {(['standard', 'premium'] as Finish[]).map((f) => (
          <Radio key={f} on={u.finish === f} onClick={() => update({ finish: f })}>
            {f === 'standard' ? 'Standard' : 'Premium'}
          </Radio>
        ))}
      </span>
      <span className="absolute right-4 top-4 flex items-center gap-3 @min-[620px]:static">
        <span className="flex flex-col items-end">
          <span className="text-[12px] leading-4 text-[#8f94a1]">Build cost</span>
          <span className="text-[16px] font-semibold tabular-nums text-[#1b2a52]">{money(e.cost)}</span>
        </span>
        {many && (
          <button
            type="button"
            aria-label={`Remove ADU ${n}`}
            onClick={(ev) => {
              ev.stopPropagation()
              remove()
            }}
            className="grid size-8 place-items-center rounded-full text-[#8f94a1] transition-colors hover:bg-white hover:text-[#1b2a52]"
          >
            <X className="size-4" />
          </button>
        )}
      </span>
    </div>
  )
}

function Total({ units }: { units: Unit[] }) {
  const [call, setCall] = useState(false)
  const est = units.map((u) => aduEstimate(sizeOf(u.key), u.finish))
  const cost = est.reduce((t, e) => t + e.cost, 0)
  const value = est.reduce((t, e) => t + e.value, 0)
  const rent = est.reduce((t, e) => t + e.rent, 0)
  const used = units.reduce((t, u) => t + sizeOf(u.key).ft, 0)
  const over = used > ADU_LIMIT
  const row = 'flex items-baseline justify-between gap-3 text-[14px]'
  return (
    <div className="flex flex-col rounded-[20px] bg-[#f3f5f9] p-5">
      {/* what you gain */}
      <span className="text-[14px] font-medium text-[#1b2a52]">Est. net gain</span>
      <span className="mt-1 text-[34px] font-light leading-10 tracking-[-0.01em] tabular-nums text-[var(--green)]">{signed(value - cost)}</span>
      <span className="text-[13px] text-[#5b5f6e]">after build costs</span>

      {/* how it adds up */}
      <span className="mt-4 flex flex-col gap-1.5 border-t border-[#e3e7ef] pt-4">
        <span className={row}>
          <span className="text-[#5b5f6e]">Added value</span>
          <span className="font-medium tabular-nums text-[#1b2a52]">{signed(value)}</span>
        </span>
        <span className={row}>
          <span className="text-[#5b5f6e]">Build cost</span>
          <span className="font-medium tabular-nums text-[#1b2a52]">−{money(cost)}</span>
        </span>
        <span className={row}>
          <span className="text-[#5b5f6e]">Est. rent</span>
          <span className="font-medium tabular-nums text-[#1b2a52]">${fmt(rent)}/mo</span>
        </span>
      </span>

      {/* how much of the ADU space the city allows they use */}
      <span className="mt-4 flex flex-col border-t border-[#e3e7ef] pt-4">
        <span className={row}>
          <span className="text-[#5b5f6e]">ADU space</span>
          <span className={cn('font-medium tabular-nums', over ? 'text-[#b42318]' : 'text-[#1b2a52]')}>
            {fmt(used)} of {ft(ADU_LIMIT)}
          </span>
        </span>
        <span className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#e3e7ef]">
          <span className={cn('block h-full rounded-full transition-[width,background-color] duration-500', over ? 'bg-[#b42318]' : 'bg-[#1b2a52]')} style={{ width: `${Math.min(100, (used / ADU_LIMIT) * 100)}%` }} />
        </span>
        <span className={cn('mt-1.5 text-[12px] leading-4 tabular-nums', over ? 'font-medium text-[#b42318]' : 'text-[#8f94a1]')}>
          {over ? `${ft(used - ADU_LIMIT)} over the ADU limit for this lot. Choose a smaller type or remove one.` : `${ft(ADU_LIMIT - used)} left for ADUs on this lot`}
        </span>
      </span>

      {/* what's next */}
      <span className="min-h-5 flex-1" />
      <button type="button" onClick={() => setCall(true)} className="flex h-11 items-center justify-center rounded-[12px] bg-[#1b2a52] text-[14px] font-medium text-white transition-colors hover:bg-[#2a3c6b]">
        Discuss your plan
      </button>
      <span className="mt-2 text-center text-[12px] text-[#8f94a1]">No cost. No commitment.</span>
      {call && <ScheduleCallDialog onClose={() => setCall(false)} />}
    </div>
  )
}

export function AduPlanner() {
  const [units, setUnits] = useState<Unit[]>(() => [{ id: 1, key: 'two', finish: 'standard', c: freeSpot('two', []), deg: AXIS }])
  const [active, setActive] = useState(1)
  const a = units.find((u) => u.id === active) ?? units[0]
  const update = (id: number, p: Partial<Unit>) => setUnits((all) => all.map((u) => (u.id === id ? { ...u, ...p } : u)))
  const add = () => {
    const id = Math.max(...units.map((u) => u.id)) + 1
    setUnits((all) => [...all, { id, key: 'studio', finish: 'standard', c: freeSpot('studio', all), deg: AXIS }])
    setActive(id)
  }
  const remove = (id: number) => {
    const left = units.filter((u) => u.id !== id)
    setUnits(left)
    if (id === active) setActive(left[0].id)
  }
  // a new type keeps its spot if it still fits there, and otherwise moves to the nearest open one
  const choose = (key: string) => {
    const next = { ...a, key }
    const others = units.filter((u) => u.id !== a.id)
    update(a.id, fitOf(next, units) === 'ok' ? { key } : { key, c: freeSpot(key, others, a.c), deg: freeSpot(key, others, a.c) === a.c ? a.deg : AXIS })
  }
  const n = units.findIndex((u) => u.id === a.id) + 1
  return (
    <div className="flex flex-col gap-4">
      {/* the types, for the ADU being edited */}
      <div className="flex flex-col gap-3">
        <span className="flex items-baseline justify-between gap-3 px-1">
          <span className="text-[14px] font-medium text-[#1b2a52]">{units.length > 1 ? `Choose a type for ADU ${n}` : 'Choose a type'}</span>
          <span className="text-[13px] text-[#8f94a1]">Then drag it on the map to place it</span>
        </span>
        <Types current={a.key} choose={choose} />
      </div>

      {/* the lot with every ADU on it, each ADU's finish and cost under it, and the total beside them */}
      <div className="grid grid-cols-1 gap-4 @min-[820px]:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          <AduMap units={units} active={a.id} setActive={setActive} update={update} />
          <div className="flex flex-col rounded-[20px] border border-[#e3e7ef] p-2">
            {units.map((u, i) => (
              <UnitRow key={u.id} u={u} n={i + 1} many={units.length > 1} on={u.id === a.id && units.length > 1} pick={() => setActive(u.id)} update={(p) => update(u.id, p)} remove={() => remove(u.id)} />
            ))}
            <button type="button" onClick={add} className="mt-1 flex h-12 items-center justify-center gap-2 rounded-[14px] border border-dashed border-[#c9d0dc] text-[14px] font-medium text-[#3e62b6] transition-colors hover:border-[#3e62b6] hover:bg-[#f8f9fb]">
              <Plus className="size-4" strokeWidth={2} /> Add another ADU
            </button>
          </div>
          <p className="px-1 text-[12px] leading-[18px] text-[#8f94a1]">Estimates from recent builds and rentals nearby. Your city confirms what can be built at permitting.</p>
        </div>
        <Total units={units} />
      </div>
    </div>
  )
}
