import { HOME } from '@/data/reportHome'

// Sample renovation estimates shared by the value section and home finances.

const [front, kitchen, living, bath] = HOME.photos
export const AS_IS = 3_975_700 // same as the left panel
export const SCALE = ['Poor', 'Fair', 'Good', 'Great', 'Excellent'] as const
export const ITEMS = [
  { name: 'Kitchen', photo: kitchen.src, from: 2, to: 4, cost: 185_000, value: 755_600, work: 'New cabinets, stone counters and appliances' },
  { name: 'Bathrooms', photo: bath.src, from: 2, to: 4, cost: 140_000, value: 560_000, work: 'New tile, fixtures and vanities in 3 baths' },
  { name: 'Interiors', photo: living.src, from: 3, to: 4, cost: 65_000, value: 390_000, work: 'Paint, lighting and refinished floors' },
  { name: 'Exteriors', photo: front.src, from: 3, to: 3, cost: 0, value: 0, work: 'Already market ready. No work needed.' },
]
export const COST = ITEMS.reduce((s, i) => s + i.cost, 0)
export const ADDED = ITEMS.reduce((s, i) => s + i.value, 0)
export const ARV = AS_IS + ADDED
