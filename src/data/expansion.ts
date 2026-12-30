import { createContext } from 'react'
import outward from '@/assets/rooms/living-n3.jpg'
import upward from '@/assets/homes/05-modern-farmhouse.jpg'
import convert from '@/assets/cases/case-2.jpg'
import { ALLOWED } from '@/data/scores'
import { AS_IS } from '@/data/renovation'
import { HOME_FACTS } from '@/data/reportHome'

// The expand page's planner: three ways to add space, each shaped by what goes in it, where it goes, its size and
// its finish, with a build cost and the value it adds. Sample estimates for San Carlos, 2026.

export const NOW_FT = Number(HOME_FACTS.sqft.replace(/,/g, ''))
/** floor area the zoning still allows: what building outward or upward can use */
export const ROOM_LEFT = ALLOWED - NOW_FT
/** what an added square foot sells for nearby, before the room and finish adjust it */
const VALUE_FT = 1_050

export type Kind = 'out' | 'up' | 'convert'
export type Finish = 'standard' | 'premium'
export type RoomKey = 'suite' | 'bed' | 'bath' | 'family' | 'office' | 'kitchen'

/** each room: its usual size, and how its cost and value per ft² compare with plain living space */
export const ROOMS: Record<RoomKey, { label: string; ft: number; cost: number; value: number }> = {
  suite: { label: 'Primary suite', ft: 450, cost: 1.15, value: 1.15 },
  bed: { label: 'Bedroom', ft: 220, cost: 1, value: 1.05 },
  bath: { label: 'Bathroom', ft: 90, cost: 1.6, value: 1.3 },
  family: { label: 'Family room', ft: 350, cost: 0.95, value: 0.9 },
  office: { label: 'Home office', ft: 160, cost: 0.95, value: 0.95 },
  kitchen: { label: 'Larger kitchen', ft: 180, cost: 1.8, value: 1.2 },
}

type Sub = { k: string; label: string; note: string; max: number; cost?: Record<Finish, number>; phrase: string }
export type KindInfo = {
  k: Kind
  title: string
  line: string
  photo: string
  /** the choice that shapes this kind: where it goes, how much of the roof, or which space */
  ask: string
  subs: Sub[]
  rooms: RoomKey[]
  start: RoomKey[]
  /** build cost per ft², by finish, unless the choice sets its own */
  cost: Record<Finish, number>
  /** share of the usual value per ft² this kind earns */
  value: number
  /** whether it uses the floor area the zoning allows */
  addsArea: boolean
}

export const KINDS: KindInfo[] = [
  {
    k: 'out',
    title: 'Build outward',
    line: 'Extend your home into the yard',
    photo: outward,
    ask: 'Where would it go?',
    subs: [
      { k: 'rear', label: 'Rear addition', phrase: 'as a rear addition', note: 'Into the back yard, out of sight from the street', max: ROOM_LEFT },
      { k: 'side', label: 'Side addition', phrase: 'as a side addition', note: 'Along the side, within the 10 ft setback', max: 600 },
    ],
    rooms: ['suite', 'bed', 'bath', 'family', 'office', 'kitchen'],
    start: ['suite'],
    cost: { standard: 600, premium: 800 },
    value: 1,
    addsArea: true,
  },
  {
    k: 'up',
    title: 'Build upward',
    line: 'Add a floor above what you have',
    photo: upward,
    ask: 'How much would you add?',
    subs: [
      { k: 'part', label: 'Over part of the home', phrase: 'over part of the home', note: 'Above the garage or one wing', max: 900 },
      { k: 'full', label: 'Full second story', phrase: 'as a full second story', note: 'Up to the 28 ft height limit', max: ROOM_LEFT },
    ],
    rooms: ['suite', 'bed', 'bath', 'family', 'office'],
    start: ['bed', 'bath'],
    cost: { standard: 700, premium: 900 },
    value: 1,
    addsArea: true,
  },
  {
    k: 'convert',
    title: 'Convert space',
    line: 'Turn unused space into living space',
    photo: convert,
    ask: 'Which space?',
    subs: [
      { k: 'garage', label: 'Garage', phrase: 'the garage', note: 'About 450 ft², two cars', max: 450, cost: { standard: 300, premium: 420 } },
      { k: 'attic', label: 'Attic', phrase: 'the attic', note: 'About 320 ft² with standing height', max: 320, cost: { standard: 380, premium: 500 } },
      { k: 'basement', label: 'Basement', phrase: 'the basement', note: 'About 600 ft², needs egress windows', max: 600, cost: { standard: 420, premium: 560 } },
    ],
    rooms: ['bed', 'bath', 'family', 'office'],
    start: ['family'],
    cost: { standard: 300, premium: 420 },
    value: 0.85,
    addsArea: false,
  },
]
export const kindOf = (k: Kind) => KINDS.find((x) => x.k === k)!

export type Choice = { kind: Kind; sub: string; rooms: RoomKey[]; ft: number; finish: Finish }
export type PlanItem = Choice & { id: number; cost: number; value: number }

/** the rooms' cost and value against plain living space, weighted by their sizes */
function weights(rooms: RoomKey[]) {
  if (!rooms.length) return { cost: 1, value: 1 }
  const total = rooms.reduce((s, r) => s + ROOMS[r].ft, 0)
  return {
    cost: rooms.reduce((s, r) => s + ROOMS[r].cost * ROOMS[r].ft, 0) / total,
    value: rooms.reduce((s, r) => s + ROOMS[r].value * ROOMS[r].ft, 0) / total,
  }
}
const round = (n: number) => Math.round(n / 1_000) * 1_000

export function estimate(c: Choice) {
  const info = kindOf(c.kind)
  const sub = info.subs.find((s) => s.k === c.sub) ?? info.subs[0]
  const w = weights(c.rooms)
  const cost = round(c.ft * (sub.cost ?? info.cost)[c.finish] * w.cost)
  const value = round(c.ft * VALUE_FT * w.value * info.value * (c.finish === 'premium' ? 1.06 : 1))
  return { cost, value, net: value - cost }
}

/** the rooms in words: "primary suite", "2 bedrooms and a bathroom" */
export function roomsText(rooms: RoomKey[], lower = false) {
  const counts = new Map<RoomKey, number>()
  rooms.forEach((r) => counts.set(r, (counts.get(r) ?? 0) + 1))
  const parts = [...counts].map(([r, n]) => {
    const l = lower ? ROOMS[r].label.toLowerCase() : ROOMS[r].label
    return n > 1 ? `${n} ${l}s` : l
  })
  return parts.length < 2 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`
}

export const totals = (items: PlanItem[]) => {
  const cost = items.reduce((s, i) => s + i.cost, 0)
  const value = items.reduce((s, i) => s + i.value, 0)
  return { cost, value, net: value - cost, ft: items.reduce((s, i) => s + i.ft, 0), area: items.filter((i) => kindOf(i.kind).addsArea).reduce((s, i) => s + i.ft, 0) }
}
/** what Home finances sells: the home as it is plus what the plan adds, less the build cost */
export const financeBase = (items: PlanItem[]) => {
  const t = totals(items)
  return { sale: AS_IS + t.value, work: t.cost }
}

export const ExpansionPlan = createContext<{ items: PlanItem[]; add: (c: Choice) => void; remove: (id: number) => void; replace: (items: PlanItem[]) => void } | null>(null)
