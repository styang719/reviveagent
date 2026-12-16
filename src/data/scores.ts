import LAND from '@/data/landLot.json'
import { HOME_FACTS } from '@/data/reportHome'

// the headline numbers shared by the report's sections and the version B opportunity cards
export const SCORE = 82 // renovation score out of 100: how much updates could add to the value
export const LOT = parseInt(HOME_FACTS.lot.replace(/,/g, ''), 10)
export const OPEN = Math.round((LAND.openFt / LOT) * 100) // share of the lot that is open and usable
export const ALLOWED = 5_175 // floor area the zoning allows on this lot
