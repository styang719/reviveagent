import type { MapComp } from '@/components/property/MapPhotos'
import { ADU_SIZES, LOT_FT } from '@/data/lotPlan'
import { ADDED } from '@/data/renovation'
import { ALLOWED } from '@/data/scores'

/** The report's pages in the overview build: the overview first, then the four opportunities, each with its one number. */
export type OvKey = 'overview' | 'improve' | 'expand' | 'adu' | 'split'
export type OppKey = Exclude<OvKey, 'overview'>

const fmt = (n: number) => n.toLocaleString('en-US')
export const ADU_MAX = ADU_SIZES[ADU_SIZES.length - 1].ft
export const PER_LOT = Math.round(LOT_FT / 2 / 25) * 25
export const LIVING = 3_760
export const EXTRA = ALLOWED - LIVING // floor area the zoning would still allow

export const OPP_NAV: { k: OppKey; title: string; metric: string; head: string; sub: string; cta: string }[] = [
  { k: 'improve', title: 'Improve your home', metric: `+$${(ADDED / 1e6).toFixed(2)}M potential added value`, head: 'Improve your home', sub: 'How targeted improvements compare with the homes that sold for more nearby.', cta: 'Explore improvements' },
  { k: 'expand', title: 'Expand your home', metric: `${fmt(EXTRA)} ft² expansion potential`, head: 'Expand your home', sub: 'How much more floor area the zoning could allow, and what larger homes nearby sold for.', cta: 'Explore expansion' },
  { k: 'adu', title: 'Add an ADU', metric: `Up to ${fmt(ADU_MAX)} ft²`, head: 'Add an ADU', sub: 'Where a backyard home could fit on your lot, what it could cost and what it could earn.', cta: 'Explore ADU potential' },
  { k: 'split', title: 'Split & develop your lot', metric: '2 potential lots', head: 'Split & develop your lot', sub: 'How your lot could divide in two under SB 9, subject to feasibility.', cta: 'Explore land development' },
]

/** Neighbourhood precedent for the map layers. Only the sales are the report's own sample data; the rest are
 * illustrative points, labelled as such wherever they show. */
const pt = (address: string, tag: string, distMi: number, bearing: number): MapComp => ({ address, price: tag, sold: '', beds: 0, baths: 0, sqft: '', distMi, bearing, condition: 'Good' })
export const EXPANSIONS: MapComp[] = [
  pt('Expansion 1', '+640 ft²', 0.35, 60),
  pt('Expansion 2', '+900 ft²', 0.6, 150),
  pt('Expansion 3', '+520 ft²', 0.45, 250),
  pt('Expansion 4', '+1,100 ft²', 0.8, 330),
  pt('Expansion 5', '+760 ft²', 0.25, 200),
]
export const ADUS: MapComp[] = [
  pt('ADU 1', '750 ft²', 0.2, 30),
  pt('ADU 2', '1,000 ft²', 0.4, 110),
  pt('ADU 3', '600 ft²', 0.3, 190),
  pt('ADU 4', '1,200 ft²', 0.45, 280),
  pt('ADU 5', '850 ft²', 0.15, 320),
  pt('ADU 6', '500 ft²', 0.5, 220),
]
export const SPLITS: MapComp[] = [
  pt('Split 1', '2 lots', 0.55, 80),
  pt('Split 2', '2 lots', 0.85, 200),
  pt('Split 3', '2 lots', 0.7, 310),
]
