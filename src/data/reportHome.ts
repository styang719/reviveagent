import type { MapComp, MapPhotosHome } from '@/components/property/MapPhotos'
import hero from '@/assets/report/hero.jpg'
import kitchen from '@/assets/report/kitchen.jpg'
import living from '@/assets/report/room2.jpg'
import bath from '@/assets/rooms/bath-today.jpg'
import comp1 from '@/assets/report/comp-1.jpg'
import comp3 from '@/assets/report/comp-3.jpg'
import ranch from '@/assets/homes/03-midcentury-ranch.jpg'
import craftsman from '@/assets/homes/01-craftsman-bungalow.jpg'
import spanish from '@/assets/homes/02-spanish-revival.jpg'
import colonial from '@/assets/homes/04-colonial.jpg'

// The report's home and its comps. The home is real (its location and county parcel); the comps are sample sales.

export const HOME: MapPhotosHome = {
  address: '743 Crestview Drive',
  city: 'San Carlos, CA 94070',
  lat: 37.4896355, // the centre of its county parcel
  lng: -122.2889433,
  apn: '049430040',
  photoCount: 24,
  photos: [
    { src: hero, alt: 'Front of the home' },
    { src: kitchen, alt: 'Kitchen' },
    { src: living, alt: 'Living room' },
    { src: bath, alt: 'Primary bath' },
  ],
}

export const COMPS: MapComp[] = [
  { address: '23 Emerald Glen', kind: 'arv', price: '$5.71M', sold: 'Oct 4', beds: 4, baths: 3, sqft: '3,237', distMi: 0.4, bearing: 210, condition: 'Excellent', photo: comp1 },
  { address: '902 Elm St', kind: 'asis', price: '$3.98M', sold: 'Aug 28', beds: 3, baths: 3, sqft: '3,050', distMi: 0.3, bearing: 40, condition: 'Fair', photo: colonial },
  { address: '118 Laurel Ave', kind: 'asis', price: '$3.41M', sold: 'Sep 12', beds: 4, baths: 2, sqft: '3,410', distMi: 0.6, bearing: 95, condition: 'Fair', photo: comp3 },
  { address: '56 Hillcrest Ct', kind: 'arv', price: '$4.62M', sold: 'Sep 30', beds: 4, baths: 3, sqft: '3,480', distMi: 0.45, bearing: 330, condition: 'Great', photo: craftsman },
  { address: '310 Oakview Way', kind: 'asis', price: '$4.15M', sold: 'Jul 19', beds: 4, baths: 2.5, sqft: '3,120', distMi: 0.5, bearing: 150, condition: 'Fair', photo: ranch },
  { address: '775 Ridgecrest Rd', kind: 'arv', price: '$5.24M', sold: 'Nov 2', beds: 5, baths: 3.5, sqft: '3,890', distMi: 0.55, bearing: 265, condition: 'Excellent', photo: spanish },
  { address: '41 Alameda Ter', kind: 'asis', price: '$3.76M', sold: 'Aug 7', beds: 3, baths: 2, sqft: '2,940', distMi: 0.6, bearing: 15, condition: 'Fair', photo: comp3 },
  { address: '1290 Summit Pl', kind: 'arv', price: '$4.88M', sold: 'Oct 21', beds: 4, baths: 3.5, sqft: '3,610', distMi: 0.35, bearing: 120, condition: 'Great', photo: comp1 },
]

/** Larger homes that sold nearby: what the home could be with added floor area (sample sales). */
export const BIG_COMPS: MapComp[] = [
  { address: '18 Brittan Heights', kind: 'arv', price: '$7.12M', sold: 'Oct 12', beds: 5, baths: 4.5, sqft: '5,240', distMi: 0.5, bearing: 70, condition: 'Excellent', photo: spanish },
  { address: '604 Club Dr', kind: 'arv', price: '$6.78M', sold: 'Sep 3', beds: 5, baths: 4, sqft: '5,060', distMi: 0.7, bearing: 300, condition: 'Excellent', photo: comp1 },
  { address: '2215 Melendy Dr', kind: 'arv', price: '$6.45M', sold: 'Aug 22', beds: 5, baths: 4, sqft: '4,980', distMi: 0.8, bearing: 185, condition: 'Great', photo: craftsman },
  { address: '97 Crestview Ct', kind: 'arv', price: '$7.36M', sold: 'Nov 6', beds: 6, baths: 5, sqft: '5,410', distMi: 0.32, bearing: 352, condition: 'Excellent', photo: colonial },
  { address: '330 Wessex Way', kind: 'arv', price: '$6.92M', sold: 'Jul 30', beds: 5, baths: 4.5, sqft: '5,180', distMi: 0.65, bearing: 235, condition: 'Great', photo: ranch },
]

/** The home's facts for the address block and the "All property details" dialog (sample record details). */
export const HOME_FACTS = {
  city: 'San Carlos, CA 94070',
  beds: 4,
  baths: 3.5,
  sqft: '3,760',
  lot: '10,350',
  groups: [
    {
      title: 'Overview',
      rows: [
        ['Property type', 'Single-family home'],
        ['Year built', '1962'],
        ['Stories', '2'],
        ['Style', 'Traditional'],
      ],
    },
    {
      title: 'Interior',
      rows: [
        ['Bedrooms', '4'],
        ['Bathrooms', '3 full, 1 half'],
        ['Living area', '3,760 ft²'],
        ['Heating', 'Forced air'],
        ['Cooling', 'Central air'],
        ['Fireplace', '1, living room'],
      ],
    },
    {
      title: 'Lot and parking',
      rows: [
        ['Lot size', '10,350 ft² (0.24 acres)'],
        ['Zoning', 'R-1, single-family'],
        ['Garage', '2-car, attached'],
        ['Pool', 'None'],
      ],
    },
    {
      title: 'Public record',
      rows: [
        ['Parcel number (APN)', '049-430-040'],
        ['County', 'San Mateo'],
        ['Last sold', 'Jul 26, 2017'],
        ['Property tax (2025)', '$22,480'],
      ],
    },
  ],
} as const

/** The expand page's map: every nearby sale tagged with its size, green (as the map's ARV colour) when it is more
 *  than a tenth larger than this home, grey when it is about the same or smaller. */
const NOW_FT = Number(HOME_FACTS.sqft.replace(/,/g, ''))
// four similar-size sales spread around the home, so the size tags stay clear of each other
const SIMILAR = new Set(['41 Alameda Ter', '775 Ridgecrest Rd', '118 Laurel Ave', '310 Oakview Way'])
export const SIZE_COMPS: MapComp[] = [...COMPS.filter((c) => SIMILAR.has(c.address)), ...BIG_COMPS].map((c) => ({ ...c, tag: `${c.sqft} ft²`, kind: Number(c.sqft.replace(/,/g, '')) > NOW_FT * 1.1 ? 'arv' : 'asis' }))
export const LARGER_COUNT = SIZE_COMPS.filter((c) => c.kind === 'arv').length
