import { ITEMS } from '@/data/renovation'
import type { Room } from '@/components/report/CompareDialog'

// The improvement plan, room by room: where the opportunity lies and what the work costs. Sample results from
// the AI photo analysis; each room's cost lines add up to its estimate in renovation.ts.

export type PlanRoom = {
  key: Room
  name: string
  /** how the room is named in a sentence: "your kitchen" */
  word: string
  photo: string
  photos: number
  from: number
  to: number
  cost: number
  value: number
  summary: string
  /** where the opportunity lies (or, for a room that is ready, what is already working) */
  findings: { title: string; text: string }[]
  costs: { item: string; cost: number }[]
}

const item = (name: string) => ITEMS.find((i) => i.name === name)!

const base = (name: string) => {
  const i = item(name)
  return { photo: i.photo, from: i.from, to: i.to, cost: i.cost, value: i.value }
}

export const PLAN: PlanRoom[] = [
  {
    key: 'kitchen',
    name: 'Kitchen',
    word: 'kitchen',
    photos: 6,
    ...base('Kitchen'),
    summary: 'Solid layout with original finishes. The kitchen is where buyers nearby see the biggest gap.',
    findings: [
      { title: 'Original cabinets', text: 'Painted oak doors from the 1990s. Updated kitchens nearby have flat-panel, soft-close cabinets.' },
      { title: 'Laminate counters', text: 'Stone counters and a full backsplash are standard in the homes that sold best.' },
      { title: 'Older appliances', text: 'A matched stainless suite tells buyers the kitchen is move-in ready.' },
      { title: 'Dim lighting', text: 'Recessed and pendant lights make the room feel larger and brighter.' },
    ],
    costs: [
      { item: 'Cabinets and hardware', cost: 58_000 },
      { item: 'Stone counters and backsplash', cost: 32_000 },
      { item: 'Appliances', cost: 26_000 },
      { item: 'Flooring', cost: 14_000 },
      { item: 'Lighting and electrical', cost: 12_000 },
      { item: 'Plumbing and sink', cost: 9_000 },
      { item: 'Design, permits and labor', cost: 34_000 },
    ],
  },
  {
    key: 'bath',
    name: 'Bathrooms',
    word: 'bathrooms',
    photos: 5,
    ...base('Bathrooms'),
    summary: 'Three baths with dated tile and fixtures. Updated baths are one of the first things buyers notice.',
    findings: [
      { title: 'Dated tile', text: 'Small beige tile on floors and walls. Large-format tile reads as new and is easier to clean.' },
      { title: 'Builder-grade vanities', text: 'Single-sink vanities with cultured marble tops. Homes that sold best have stone-topped double vanities.' },
      { title: 'Tub and shower combos', text: 'A glass walk-in shower in the primary bath is what buyers here expect.' },
      { title: 'Weak lighting and fans', text: 'New lighting and quiet ventilation make small rooms feel fresh.' },
    ],
    costs: [
      { item: 'Tile floors and showers', cost: 46_000 },
      { item: 'Vanities and counters', cost: 28_000 },
      { item: 'Fixtures and fittings', cost: 18_000 },
      { item: 'Glass shower enclosures', cost: 12_000 },
      { item: 'Lighting and ventilation', cost: 8_000 },
      { item: 'Design, permits and labor', cost: 28_000 },
    ],
  },
  {
    key: 'interior',
    name: 'Interiors',
    word: 'interiors',
    photos: 9,
    ...base('Interiors'),
    summary: 'Good bones and sound hardwood. Paint, floors and lighting are a light lift with a strong return.',
    findings: [
      { title: 'Worn paint', text: 'Scuffed walls in warm tones. A fresh, light neutral photographs best and appeals to most buyers.' },
      { title: 'Tired hardwood', text: 'The floors are sound but worn. Refinishing brings them back for a fraction of new floors.' },
      { title: 'Dated light fixtures', text: 'Brass fixtures and ceiling fans. Simple modern lighting lifts every room.' },
      { title: 'Mismatched doors and hardware', text: 'Consistent doors and handles make the home feel finished.' },
    ],
    costs: [
      { item: 'Interior paint', cost: 22_000 },
      { item: 'Refinish hardwood floors', cost: 16_000 },
      { item: 'Lighting', cost: 12_000 },
      { item: 'Doors and hardware', cost: 7_000 },
      { item: 'Prep and labor', cost: 8_000 },
    ],
  },
  {
    key: 'exterior',
    name: 'Exteriors',
    word: 'exteriors',
    photos: 4,
    ...base('Exteriors'),
    summary: 'The outside already matches the homes that sold best nearby. No work needed here.',
    findings: [
      { title: 'Roof and siding', text: 'Both are in good shape, with no visible wear or damage.' },
      { title: 'Curb appeal', text: 'A welcoming entry and well-kept front yard.' },
      { title: 'Driveway and paths', text: 'Clean and even, with no cracks that need repair.' },
    ],
    costs: [],
  },
]
