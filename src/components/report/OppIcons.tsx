import type { LucideIcon, LucideProps } from 'lucide-react'
import { forwardRef } from 'react'

// Two line icons drawn to sit with lucide's set (24 × 24, round caps and joins, currentColor stroke), typed as lucide
// icons so they drop into the same places.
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

/** Improve home: a house with a four-point sparkle beside its roof, a home made better rather than built. */
export const HouseImprove = draw(
  'HouseImprove',
  <>
    <path d="M2 12.5 10 5.5l8 7" />
    <path d="M4.5 10.5V21h11V10.5" />
    <path d="M8.5 21v-5h3v5" />
    <path d="M19 1.5c.35 1.9 1.35 2.9 3.25 3.25-1.9.35-2.9 1.35-3.25 3.25-.35-1.9-1.35-2.9-3.25-3.25 1.9-.35 2.9-1.35 3.25-3.25z" />
  </>,
)

/** Expand home: a house with a dotted outline of the space that could be added beside it. */
export const HouseExpand = draw(
  'HouseExpand',
  <>
    <path d="M1.5 12.5 8.5 6l7 6.5" />
    <path d="M3.5 10.5V21h10V10.5" />
    <path d="M7 21v-5h3v5" />
    <path d="M13.5 12.5H22V21h-8.5" strokeDasharray="2 2.25" />
  </>,
)
