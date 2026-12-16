import { ITEMS } from '@/data/renovation'
import type { Room } from '@/components/report/CompareDialog'
import kitchenUpdated from '@/assets/cases/case-5.jpg'
import livingUpdated from '@/assets/cases/case-6.jpg'
import kitchenGalley from '@/assets/cases/case-4.jpg'
// AI-generated stand-ins: previews of the work, and rooms in the homes that sold nearby
import kitchenAfter from '@/assets/rooms/kitchen-after.jpg'
import kitchenN1 from '@/assets/rooms/kitchen-n1.jpg'
import kitchenN2 from '@/assets/rooms/kitchen-n2.jpg'
import kitchenN3 from '@/assets/rooms/kitchen-n3.jpg'
import bathToday from '@/assets/rooms/bath-today.jpg'
import bathAfter from '@/assets/rooms/bath-after.jpg'
import bathN1 from '@/assets/rooms/bath-n1.jpg'
import bathN2 from '@/assets/rooms/bath-n2.jpg'
import bathN3 from '@/assets/rooms/bath-n3.jpg'
import livingN2 from '@/assets/rooms/living-n2.jpg'
import livingN3 from '@/assets/rooms/living-n3.jpg'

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
  /** how long the work typically takes */
  weeks: string
  /** buyer appeal out of 100, today and after the work: how the room scores against the homes that sold nearby */
  appeal: [number, number]
  /** why the room is rated as it is today */
  today: string
  /** what the best-selling homes nearby have, which is why they rate higher */
  best: string
  /** where the opportunity lies (or, for a room that is ready, what is already working), each pinned to a
   *  spot on the room's photo as x and y percentages of a 4:3 crop */
  findings: { title: string; text: string; at: [number, number] }[]
  costs: { item: string; cost: number }[]
  /** the same room in an updated home that sold nearby, when we have a photo of it */
  neighborPhoto?: string
  /** this room next to the same room in updated homes nearby */
  versus: { feature: string; yours: string; theirs: string }[]
  /** the same room in each of the best-selling homes nearby (in the order of NEIGHBORS in RoomPlan): its
   *  photos when we have them, and which of the `versus` features it has. `flip` mirrors stand-in photos. */
  nearby: { photos?: string[]; flip?: boolean; has: boolean[] }[]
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
    weeks: '8–10 weeks',
    appeal: [46, 88],
    today: 'Your kitchen has its original oak cabinets, laminate counters and mixed, older appliances.',
    best: 'Best-selling homes nearby have stone counters, a matched stainless suite and bright, layered lighting.',
    neighborPhoto: kitchenAfter,
    findings: [
      { title: 'Original cabinets', text: 'Painted oak doors from the 1990s. Updated kitchens nearby have flat-panel, soft-close cabinets.', at: [62, 28] },
      { title: 'Laminate counters', text: 'Stone counters and a full backsplash are standard in the homes that sold best.', at: [52, 60] },
      { title: 'Older appliances', text: 'A matched stainless suite tells buyers the kitchen is move-in ready.', at: [74, 50] },
      { title: 'Dim lighting', text: 'Recessed and pendant lights make the room feel larger and brighter.', at: [25, 13] },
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
    versus: [
      { feature: 'Cabinets', yours: 'Original painted oak', theirs: 'Flat-panel, soft-close' },
      { feature: 'Counters', yours: 'Laminate', theirs: 'Quartz with full backsplash' },
      { feature: 'Appliances', yours: 'Mixed, older', theirs: 'Matched stainless suite' },
      { feature: 'Lighting', yours: 'Ceiling fan, one pendant', theirs: 'Recessed and pendants' },
    ],
    nearby: [
      { photos: [kitchenN1, kitchenUpdated], has: [true, true, true, true] },
      { photos: [kitchenN2, kitchenGalley], has: [true, true, true, true] },
      { photos: [kitchenN3], has: [true, true, true, false] },
    ],
  },
  {
    key: 'bath',
    name: 'Bathrooms',
    word: 'bathrooms',
    photos: 5,
    ...base('Bathrooms'),
    photo: bathToday,
    neighborPhoto: bathAfter,
    summary: 'Three baths with dated tile and fixtures. Updated baths are one of the first things buyers notice.',
    weeks: '6–8 weeks',
    appeal: [52, 86],
    today: 'Your three baths have dated tile, oak vanities with cultured marble tops and older fixtures.',
    best: 'Best-selling homes nearby have new tile, glass showers and modern vanities and fixtures.',
    findings: [
      { title: 'Dated tile', text: 'Beige ceramic tile on floors and the tub deck. Large-format tile reads as new and is easier to clean.', at: [52, 76] },
      { title: 'Builder-grade vanities', text: 'Oak doors with cultured marble tops. Homes that sold best have stone tops and modern fixtures.', at: [22, 70] },
      { title: 'Framed shower and built-in tub', text: 'A glass walk-in shower in the primary bath is what buyers here expect.', at: [70, 55] },
      { title: 'Dated lighting', text: 'A bulb strip over the mirror. Sconces and a quiet fan make the room feel fresh.', at: [30, 11] },
    ],
    costs: [
      { item: 'Tile floors and showers', cost: 46_000 },
      { item: 'Vanities and counters', cost: 28_000 },
      { item: 'Fixtures and fittings', cost: 18_000 },
      { item: 'Glass shower enclosures', cost: 12_000 },
      { item: 'Lighting and ventilation', cost: 8_000 },
      { item: 'Design, permits and labor', cost: 28_000 },
    ],
    versus: [
      { feature: 'Tile', yours: 'Beige ceramic', theirs: 'New stone or porcelain' },
      { feature: 'Vanity', yours: 'Oak, cultured marble', theirs: 'Stone top, modern fixtures' },
      { feature: 'Shower', yours: 'Framed door, tiled tub', theirs: 'Glass walk-in shower' },
      { feature: 'Lighting', yours: 'Bulb strip over mirror', theirs: 'Sconces and a quiet fan' },
    ],
    nearby: [{ photos: [bathN1], has: [true, true, true, true] }, { photos: [bathN2], has: [true, true, true, true] }, { photos: [bathN3], has: [true, true, true, false] }],
  },
  {
    key: 'interior',
    name: 'Interiors',
    word: 'interiors',
    photos: 9,
    ...base('Interiors'),
    summary: 'Good bones and sound hardwood. Paint, floors and lighting are a light lift with a strong return.',
    weeks: '3–4 weeks',
    appeal: [68, 90],
    today: 'Your hardwood floors are sound, but the paint is worn and the lighting is dated.',
    best: 'Best-selling homes nearby have fresh neutral paint, refinished floors and updated lighting.',
    neighborPhoto: livingUpdated,
    findings: [
      { title: 'Worn paint', text: 'Scuffed walls in warm tones. A fresh, light neutral photographs best and appeals to most buyers.', at: [28, 25] },
      { title: 'Tired hardwood', text: 'The floors are sound but worn. Refinishing brings them back for a fraction of new floors.', at: [30, 85] },
      { title: 'Dated light fixtures', text: 'Brass fixtures and ceiling fans. Simple modern lighting lifts every room.', at: [53, 21] },
      { title: 'Mismatched doors and hardware', text: 'Consistent doors and handles make the home feel finished.', at: [9, 47] },
    ],
    costs: [
      { item: 'Interior paint', cost: 22_000 },
      { item: 'Refinish hardwood floors', cost: 16_000 },
      { item: 'Lighting', cost: 12_000 },
      { item: 'Doors and hardware', cost: 7_000 },
      { item: 'Prep and labor', cost: 8_000 },
    ],
    versus: [
      { feature: 'Walls', yours: 'Warm tones, scuffed', theirs: 'Fresh light neutral' },
      { feature: 'Floors', yours: 'Worn hardwood', theirs: 'Refinished hardwood' },
      { feature: 'Lighting', yours: 'Brass fixtures, fans', theirs: 'Modern and recessed' },
      { feature: 'Doors', yours: 'Mixed styles', theirs: 'Matching doors and handles' },
    ],
    nearby: [{ photos: [livingUpdated], has: [true, true, true, true] }, { photos: [livingN2], has: [true, true, true, false] }, { photos: [livingN3], has: [true, true, false, true] }],
  },
  {
    key: 'exterior',
    name: 'Exteriors',
    word: 'exteriors',
    photos: 4,
    ...base('Exteriors'),
    summary: 'Roof, siding and landscaping are in good condition, in line with the homes that sold recently nearby.',
    weeks: 'None',
    appeal: [84, 84],
    today: 'Your roof, siding and front yard are well kept, with no visible wear.',
    best: 'Best-selling homes nearby are in similar shape outside, so no work is needed here.',
    findings: [
      { title: 'Roof and siding', text: 'Both are in good shape, with no visible wear or damage.', at: [62, 17] },
      { title: 'Curb appeal', text: 'A welcoming entry and well-kept front yard.', at: [57, 67] },
      { title: 'Driveway and paths', text: 'Clean and even, with no cracks that need repair.', at: [18, 81] },
    ],
    costs: [],
    versus: [
      { feature: 'Roof', yours: 'Good shape', theirs: 'Good shape' },
      { feature: 'Siding and paint', yours: 'Good shape', theirs: 'Good shape' },
      { feature: 'Front yard', yours: 'Well kept', theirs: 'Well kept' },
    ],
    nearby: [{ has: [true, true, true] }, { has: [true, true, true] }, { has: [true, true, true] }],
  },
]
