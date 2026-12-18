import { createContext } from 'react'
import { ITEMS } from '@/data/renovation'
import { ADU_SIZES, aduEstimate, splitEstimate } from '@/data/lotPlan'

// The recommended plan: a mix of projects (renovation rooms, a backyard ADU, a lot split) scored against the
// owner's goal and timeline. The figures come from the same estimates the report uses. Sample estimates.

export type Goal = 'sell' | 'rent' | 'live'
export type When = 6 | 12 | 24
export type Room = 'Kitchen' | 'Bathrooms' | 'Interiors'
export type AduKey = (typeof ADU_SIZES)[number]['key']
export type SplitUse = 'sell' | 'build'
export type Mix = { rooms: Room[]; adu: AduKey | null; split: SplitUse | null }

export const ROOMS = ITEMS.filter((i) => i.cost > 0) as (Omit<(typeof ITEMS)[number], 'name'> & { name: Room })[]

export const GOALS: { k: Goal; label: string; when: string }[] = [
  { k: 'sell', label: 'Sell it', when: 'When do you want to sell?' },
  { k: 'rent', label: 'Rent it out', when: 'When do you want to rent it out?' },
  { k: 'live', label: 'Live in it', when: 'When should the work be done?' },
]
export const WHENS: { v: When; label: string }[] = [
  { v: 6, label: 'Within 6 months' },
  { v: 12, label: 'Within a year' },
  { v: 24, label: '1–2 years' },
]

// monthly rent for the main home, as it is and what each room adds once updated (rentals nearby)
export const HOME_RENT = 8_900
const ROOM_RENT: Record<Room, number> = { Kitchen: 1_100, Bathrooms: 800, Interiors: 400 }

const SPLIT_SHARE = 0.5
export const split = (use: SplitUse) => splitEstimate(SPLIT_SHARE, use)
export const adu = (k: AduKey) => aduEstimate(ADU_SIZES.find((s) => s.key === k)!, 'standard')

type Span = [number, number]
export const roomsSpan = (rooms: Room[]): Span => (rooms.some((r) => r !== 'Interiors') ? [3, 4] : [1, 2])
export const aduSpan = (k: AduKey): Span => (ADU_SIZES.find((s) => s.key === k)!.ft > 800 ? [10, 12] : [8, 10])
export const splitSpan = (use: SplitUse): Span => (use === 'build' ? [18, 24] : [6, 9])
export const span = ([a, b]: Span) => `${a}–${b} months`

/** What a mix costs, adds and earns. Projects run side by side, so the timeline is the longest one. */
export function score(mix: Mix, goal: Goal) {
  const r = ROOMS.filter((i) => mix.rooms.includes(i.name))
  const a = mix.adu ? adu(mix.adu) : null
  const s = mix.split ? split(mix.split) : null
  const cost = r.reduce((t, i) => t + i.cost, 0) + (a?.cost ?? 0) + (s?.cost ?? 0)
  const value = r.reduce((t, i) => t + i.value, 0) + (a?.value ?? 0) + (s?.value ?? 0)
  const spans: Span[] = [...(r.length ? [roomsSpan(mix.rooms)] : []), ...(mix.adu ? [aduSpan(mix.adu)] : []), ...(mix.split ? [splitSpan(mix.split)] : [])]
  const months: Span | null = spans.length ? [Math.max(...spans.map((x) => x[0])), Math.max(...spans.map((x) => x[1]))] : null
  // rent only counts when the owner keeps the property: the main home if they rent it out, the ADU either way
  const rent = goal === 'sell' ? 0 : (goal === 'rent' ? HOME_RENT + r.reduce((t, i) => t + ROOM_RENT[i.name], 0) : 0) + (a?.rent ?? 0)
  return { cost, value, gain: value - cost, roi: cost ? (value - cost) / cost : 0, months, rent }
}
export type Score = ReturnType<typeof score>

/**
 * Our pick for a goal and timeline: the mix with the best return that fits. Selling within a year or more, the
 * renovation plus a lot split sold as land returns the most per dollar; inside six months only the renovation fits.
 * Keeping the home, a backyard ADU adds rent on top of the renovation.
 */
export function recommend(goal: Goal, when: When): Mix {
  const all: Room[] = ['Kitchen', 'Bathrooms', 'Interiors']
  if (goal === 'sell') return when === 6 ? { rooms: all, adu: null, split: null } : { rooms: all, adu: null, split: 'sell' }
  if (goal === 'rent') return when === 6 ? { rooms: all, adu: null, split: null } : { rooms: all, adu: 'two', split: null }
  return when === 6 ? { rooms: ['Kitchen', 'Bathrooms'], adu: null, split: null } : { rooms: ['Kitchen', 'Bathrooms'], adu: 'one', split: null }
}

export const same = (a: Mix, b: Mix) => a.adu === b.adu && a.split === b.split && a.rooms.length === b.rooms.length && a.rooms.every((r) => b.rooms.includes(r))

export function planName(m: Mix) {
  const reno = m.rooms.length === 3 ? 'Renovate' : m.rooms.length ? (m.rooms.includes('Interiors') ? 'Refresh' : 'Update the kitchen and baths') : ''
  const land = m.split === 'sell' ? 'split the lot' : m.split === 'build' ? 'build a second home' : m.adu ? 'add an ADU' : ''
  if (reno && land) return `${reno === 'Update the kitchen and baths' ? 'Update the kitchen and baths,' : reno} and ${land}`.replace(', and', ' and')
  if (reno) return reno === 'Renovate' ? 'Renovate the home' : reno === 'Refresh' ? 'Refresh the interiors' : reno
  if (land) return land.charAt(0).toUpperCase() + land.slice(1)
  return 'No projects yet'
}

export type PlanState = { goal: Goal; when: When; mix: Mix }
export const START: PlanState = { goal: 'sell', when: 12, mix: recommend('sell', 12) }
/** What's in the owner's plan, for the report to mark; null when the report shows no marks. */
export const PlanMarks = createContext<Mix | null>(null)
