import type { LucideIcon, LucideProps } from 'lucide-react'
import { forwardRef } from 'react'

// The four opportunity icons, one family: the same house in each, with what the opportunity adds beside it, dashed
// where it is only a possibility. Drawn to lucide's grid (24 × 24, round caps and joins, currentColor stroke) and typed
// as lucide icons, so they drop into the same places.
const draw = (name: string, paths: React.ReactNode) => {
  const Icon = forwardRef<SVGSVGElement, LucideProps>(({ size = 24, strokeWidth = 2, ...props }, ref) => (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      {paths}
    </svg>
  ))
  Icon.displayName = name
  return Icon as LucideIcon
}

// the house all four share, on the left of the grid
const HOUSE = (
  <>
    <path d="M2 12.5 9 6l7 6.5" />
    <path d="M4 10.5V21h10V10.5" />
    <path d="M7.5 21v-4.5h3V21" />
  </>
)

/** Improve home: the house with a four-point sparkle above its roof, a home made better rather than built. */
export const HouseImprove = draw(
  'HouseImprove',
  <>
    {HOUSE}
    <path d="M19 2c.3 1.7 1.2 2.6 2.9 2.9-1.7.3-2.6 1.2-2.9 2.9-.3-1.7-1.2-2.6-2.9-2.9C17.8 4.6 18.7 3.7 19 2z" />
  </>,
)

/** Expand home: the house with a dotted outline of the space that could be added beside it. */
export const HouseExpand = draw(
  'HouseExpand',
  <>
    {HOUSE}
    <path d="M14 13.5h8V21h-8" strokeDasharray="2 2.2" />
  </>,
)

/** Add an ADU: the house with a small second house beside it. */
export const HouseAdu = draw(
  'HouseAdu',
  <>
    {HOUSE}
    <path d="M15.5 16.5 18.75 13.5 22 16.5" />
    <path d="M16.5 15.5V21h4.5v-5.5" />
  </>,
)

/** Split your lot: the house with a dashed lot line beside it, where the new lot would begin. */
export const HouseSplit = draw(
  'HouseSplit',
  <>
    {HOUSE}
    <path d="M19 3v18" strokeDasharray="2 2.2" />
  </>,
)
