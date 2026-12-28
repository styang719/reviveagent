import type { MapComp } from '@/components/property/MapPhotos'
import farmhouse from '@/assets/homes/05-modern-farmhouse.jpg'
import modern from '@/assets/homes/09-california-modern.jpg'
import mediterranean from '@/assets/homes/10-mediterranean.jpg'

/* The overview's "Your neighborhood at a glance". SAMPLE DATA: the report has no days-on-market, ADU or lot split
 * records yet, so everything in this file is illustrative and labelled that way wherever it shows. The sales
 * themselves (as-is, renovated and larger homes) are the report's own comps. */

/** The neighborhood every figure is measured in, and over what time. */
export const AREA = { miles: 1, salesMonths: 12, splitYears: 5, aduYears: 5 }

/** Each nearby ADU's size in ft² (sample), keyed by the home's address. */
export const ADU_FT: Record<string, number> = {
  '41 Arbor Ln': 800,
  '1207 Cedar St': 1000,
  '88 Vista Ct': 850,
  '512 Hillcrest Dr': 640,
  '27 Wakefield Dr': 1200,
  '1440 Cordilleras Ave': 950,
  '9 Coronet Ct': 750,
}
/** The ADUs nearby in short (sample): the most common kind, the median lot they sit on, the median rent they earn. */
export const ADU_FACTS = { type: 'Detached', lotFt: 9_200, rent: 3_200 }

/** The lot splits nearby in short (sample): how many lots a split most often makes, and the median time from filing to
 *  recorded split. */
export const SPLIT_FACTS = { lots: 2, months: 9 }
/** The year each nearby lot split was recorded (sample), keyed by the lot's address. */
export const SPLIT_YEAR: Record<string, number> = {
  '230 Oak Hill Rd': 2024,
  '76 Ridgeview Way': 2022,
  '1530 Alameda Dr': 2025,
  '61 Crestwood Ln': 2023,
}

/** What the nearby homes sold for against their list price, as a median (sample). */
export const SALE_TO_LIST = 1.02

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
  '27 Wakefield Dr': 35,
  '1440 Cordilleras Ave': 29,
  '9 Coronet Ct': 40,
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

/** Whether reliable ADU and lot split records exist for the area. Without them the card says so instead of showing a
 *  number; with them, the count is every documented one on the map, never more. */
export const RECORDS = { adus: true, splits: true }

/** A size group needs at least this many sales before its days on market count. */
export const MIN_GROUP = 3
