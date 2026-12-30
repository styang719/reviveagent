import type { MapComp } from '@/components/property/MapPhotos'
import craftsman from '@/assets/homes/01-craftsman-bungalow.jpg'
import farmhouse from '@/assets/homes/05-modern-farmhouse.jpg'
import cottage from '@/assets/homes/06-stucco-cottage.jpg'
import splitLevel from '@/assets/homes/07-split-level.jpg'
import twoStory from '@/assets/homes/08-craftsman-two-story.jpg'
import modern from '@/assets/homes/09-california-modern.jpg'
import mediterranean from '@/assets/homes/10-mediterranean.jpg'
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
  { k: 'split', title: 'Split & develop your lot', metric: '2 potential lots', head: 'Split & develop your lot', sub: 'How your lot could divide in two under SB 9, subject to feasibility.', cta: 'Explore lot split' },
]

/** Sales with a documented ADU, and completed lot splits, within a mile (the split ones over the past five years). The
 * report has no such records yet, so these are illustrative and labelled that way in each sale's card. */
export const ADU_COMPS: MapComp[] = [
  { address: '41 Arbor Ln', price: '$4.62M', sold: 'Sep 18', beds: 4, baths: 3, sqft: '3,420', distMi: 0.3, bearing: 30, condition: 'Great', photo: farmhouse },
  { address: '1207 Cedar St', price: '$4.38M', sold: 'Aug 2', beds: 4, baths: 3.5, sqft: '3,280', distMi: 0.5, bearing: 120, condition: 'Good', photo: cottage },
  { address: '88 Vista Ct', price: '$4.95M', sold: 'Oct 21', beds: 5, baths: 4, sqft: '3,690', distMi: 0.4, bearing: 260, condition: 'Great', photo: modern },
  { address: '512 Hillcrest Dr', price: '$4.21M', sold: 'Jul 9', beds: 3, baths: 3, sqft: '3,050', distMi: 0.6, bearing: 330, condition: 'Good', photo: splitLevel },
  { address: '27 Wakefield Dr', price: '$4.47M', sold: 'Jun 3', beds: 4, baths: 3, sqft: '3,150', distMi: 0.75, bearing: 85, condition: 'Great', photo: modern },
  { address: '1440 Cordilleras Ave', price: '$4.79M', sold: 'Nov 12', beds: 4, baths: 3.5, sqft: '3,560', distMi: 0.85, bearing: 160, condition: 'Excellent', photo: farmhouse },
  { address: '9 Coronet Ct', price: '$3.96M', sold: 'Aug 19', beds: 3, baths: 2.5, sqft: '2,880', distMi: 0.65, bearing: 295, condition: 'Good', photo: cottage },
]
/** The ADU page's map: the same sales, each tagged with the size of its ADU (illustrative, like the sales). */
const ADU_FT: Record<string, number> = {
  '41 Arbor Ln': 750,
  '1207 Cedar St': 620,
  '88 Vista Ct': 1000,
  '512 Hillcrest Dr': 480,
  '27 Wakefield Dr': 800,
  '1440 Cordilleras Ave': 1150,
  '9 Coronet Ct': 550,
}
export const ADU_MAP_COMPS: MapComp[] = ADU_COMPS.map((c) => ({ ...c, kind: 'arv', tag: `${fmt(ADU_FT[c.address])} ft² ADU` }))

export const SPLIT_COMPS: MapComp[] = [
  { address: '230 Oak Hill Rd', price: '$2.35M', sold: 'Jun 14', beds: 0, baths: 0, sqft: '5,100', distMi: 0.7, bearing: 70, condition: 'Good', photo: mediterranean },
  { address: '76 Ridgeview Way', price: '$2.18M', sold: 'Sep 30', beds: 0, baths: 0, sqft: '4,900', distMi: 0.9, bearing: 200, condition: 'Good', photo: twoStory },
  { address: '1530 Alameda Dr', price: '$2.52M', sold: 'Oct 8', beds: 0, baths: 0, sqft: '5,300', distMi: 0.6, bearing: 300, condition: 'Good', photo: craftsman },
  { address: '61 Crestwood Ln', price: '$2.27M', sold: 'Mar 21', beds: 0, baths: 0, sqft: '5,050', distMi: 0.8, bearing: 135, condition: 'Good', photo: twoStory },
]
