import { HOME_FACTS } from '@/data/reportHome'

// The land calculator's figures: the ADU sizes this backyard can take and what each costs and earns, and
// what splitting the lot costs and what the new lot is worth. Sample estimates from San Carlos pricing.

export const LOT_FT = parseInt(HOME_FACTS.lot.replace(/,/g, ''), 10)

/* ---------- backyard ADU ---------- */

export type AduSize = {
  key: string
  name: string
  ft: number
  w: number // feet across
  d: number // feet long
  beds: number
  baths: number
  rent: number // a month, unfurnished, from rentals nearby
}

// each fits the backyard's buildable area (about 59 by 77 ft); 1,200 ft² is the most the city allows
export const ADU_SIZES: AduSize[] = [
  { key: 'studio', name: 'Studio', ft: 400, w: 16, d: 25, beds: 0, baths: 1, rent: 2_700 },
  { key: 'one', name: '1 bedroom', ft: 600, w: 20, d: 30, beds: 1, baths: 1, rent: 3_400 },
  { key: 'two', name: '2 bedroom', ft: 800, w: 20, d: 40, beds: 2, baths: 1, rent: 4_200 },
  { key: 'twoPlus', name: '2 bedroom, 2 bath', ft: 1_000, w: 25, d: 40, beds: 2, baths: 2, rent: 4_700 },
  { key: 'three', name: '3 bedroom', ft: 1_200, w: 30, d: 40, beds: 3, baths: 2, rent: 5_300 },
]

export type Finish = 'standard' | 'premium'
export const FINISHES: { key: Finish; name: string; text: string }[] = [
  { key: 'standard', name: 'Standard', text: 'Durable, good-quality finishes' },
  { key: 'premium', name: 'Premium', text: 'Stone, hardwood, upgraded fixtures' },
]

const PER_FT = 380 // construction, per ft²
const VALUE_PER_FT = 620 // what a finished ADU adds to a home's value nearby, per ft²

export function aduEstimate(s: AduSize, finish: Finish) {
  const build = s.ft * PER_FT
  // each line says what drives it, so the estimate reads back the reader's choices
  const lines = [
    { item: 'Construction', note: `${s.ft.toLocaleString('en-US')} ft² at $${PER_FT}/ft²`, cost: build },
    ...(finish === 'premium' ? [{ item: 'Premium finishes', note: '15% on construction', cost: Math.round((build * 0.15) / 1_000) * 1_000 }] : []),
    { item: 'Site work and utilities', note: 'Foundation, water, sewer, power', cost: 48_000 },
    { item: 'Design and permits', note: 'Plans, engineering, city fees', cost: 26_000 },
  ]
  const cost = lines.reduce((sum, l) => sum + l.cost, 0)
  const value = Math.round((s.ft * VALUE_PER_FT * (finish === 'premium' ? 1.08 : 1)) / 1_000) * 1_000
  const rent = Math.round((s.rent * (finish === 'premium' ? 1.06 : 1)) / 50) * 50
  const valueNote = `${s.ft.toLocaleString('en-US')} ft² at $${Math.round(VALUE_PER_FT * (finish === 'premium' ? 1.08 : 1))}/ft²`
  return { lines, cost, value, valueNote, rent, payback: cost / (rent * 12), months: s.ft > 800 ? '10–12 months' : '8–10 months' }
}

/* ---------- lot split (SB 9) ---------- */

export type SplitUse = 'sell' | 'build'
export const SPLIT_USES: { key: SplitUse; name: string; text: string }[] = [
  { key: 'sell', name: 'Sell the new lot', text: 'Split, then sell the back lot as land.' },
  { key: 'build', name: 'Build a home and sell it', text: 'A new home on the back lot, sold when finished.' },
]

const LAND_PER_FT = 230 // land value nearby, per ft² of lot
const HOME_BUILD_PER_FT = 520
const HOME_SALE_PER_FT = 1_350 // new homes that sold nearby

export function splitEstimate(share: number, use: SplitUse) {
  const back = Math.round((LOT_FT * share) / 10) * 10
  const front = LOT_FT - back
  const splitLines = [
    { item: 'Utilities to the new lot', note: 'Water, sewer and power', cost: 45_000 },
    { item: 'Survey and parcel map', note: 'Draws the new lot line', cost: 25_000 },
    { item: 'City fees and permits', note: 'San Carlos, under SB 9', cost: 20_000 },
    { item: 'Legal and title', note: 'A new deed for the lot', cost: 10_000 },
  ]
  // a new home takes about a third of its lot, up to two stories
  const homeFt = Math.round((back * 0.36) / 50) * 50
  const lines = use === 'build' ? [{ item: 'New home', note: `${homeFt.toLocaleString('en-US')} ft² at $${HOME_BUILD_PER_FT}/ft²`, cost: homeFt * HOME_BUILD_PER_FT }, ...splitLines] : splitLines
  const cost = lines.reduce((sum, l) => sum + l.cost, 0)
  const value = use === 'build' ? Math.round((homeFt * HOME_SALE_PER_FT) / 1_000) * 1_000 : Math.round((back * LAND_PER_FT) / 1_000) * 1_000
  const valueNote = use === 'build' ? `${homeFt.toLocaleString('en-US')} ft² at $${HOME_SALE_PER_FT.toLocaleString('en-US')}/ft²` : `${back.toLocaleString('en-US')} ft² at $${LAND_PER_FT}/ft²`
  return { back, front, homeFt, lines, cost, value, valueNote, gain: value - cost, months: use === 'build' ? '18–24 months' : '6–9 months' }
}

// the main home's setbacks in feet (San Carlos, zone RS-3)
export const SETBACKS = { front: 20, side: 10, rear: 20 }
