import type { MapComp } from '@/components/property/MapPhotos'
import farmhouse from '@/assets/homes/05-modern-farmhouse.jpg'
import modern from '@/assets/homes/09-california-modern.jpg'
import mediterranean from '@/assets/homes/10-mediterranean.jpg'

/* The overview's "Your neighborhood at a glance". SAMPLE DATA: the report has no days-on-market, ADU or lot split
 * records yet, so everything in this file is illustrative and labelled that way wherever it shows. The sales
 * themselves (as-is, renovated and larger homes) are the report's own comps. */

/** The neighborhood every figure is measured in, and over what time. */
export const AREA = { miles: 1, salesWindow: 'the past 12 months', splitYears: 5 }

/** Days on market for each sale (sample), keyed by address. */
export const DOM: Record<string, number> = {
  '23 Emerald Glen': 22,
  '902 Elm St': 34,
  '118 Laurel Ave': 41,
  '56 Hillcrest Ct': 26,
  '310 Oakview Way': 29,
  '775 Ridgecrest Rd': 27,
  '41 Alameda Ter': 36,
  '1290 Summit Pl': 21,
  '18 Brittan Heights': 39,
  '604 Club Dr': 47,
  '2215 Melendy Dr': 44,
  '97 Crestview Ct': 52,
  '330 Wessex Way': 36,
  '41 Arbor Ln': 24,
  '1207 Cedar St': 31,
  '88 Vista Ct': 33,
  '512 Hillcrest Dr': 38,
  '4 Belle Monti Ct': 15,
  '1820 Brittan Ave': 18,
  '65 Edgewood Rd': 24,
}

/** Sales between 4,000 and 4,500 ft² (sample), so the size groups cover the range around this home. */
export const MID_COMPS: MapComp[] = [
  { address: '4 Belle Monti Ct', price: '$5.62M', sold: 'Oct 15', beds: 5, baths: 4, sqft: '4,080', distMi: 0.55, bearing: 345, condition: 'Great', photo: modern },
  { address: '1820 Brittan Ave', price: '$5.18M', sold: 'Sep 9', beds: 5, baths: 3.5, sqft: '4,260', distMi: 0.75, bearing: 110, condition: 'Good', photo: farmhouse },
  { address: '65 Edgewood Rd', price: '$6.31M', sold: 'Nov 1', beds: 5, baths: 4.5, sqft: '4,410', distMi: 0.85, bearing: 240, condition: 'Excellent', photo: mediterranean },
]

/** How many documented ADUs and completed lot splits the area has (sample counts). null would mean no reliable
 *  records, and the card says so instead of showing a number. The map shows only the examples we have. */
export const RECORDS: { adus: number | null; splits: number | null } = { adus: 18, splits: 6 }

/** A size group needs at least this many sales before its days on market count. */
export const MIN_GROUP = 3
