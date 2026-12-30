import { useId } from 'react'
import { cn } from '@/lib/utils'
import house from '@/assets/finance/glass-house.png'
import arrow from '@/assets/finance/glass-arrow.png'
import bill from '@/assets/finance/glass-bill.png'
import tag from '@/assets/finance/glass-tag.png'

export type PlanKind = 'improve' | 'cash' | 'asis'

/**
 * The plan cards' glass houses, laid out as in the design's SVGs (320 × 320). Until `play` turns on only the house shows;
 * then its companion comes in once: the growth arrow draws itself up and to the right, three bills drop onto a stack, the
 * price tag swings in on its hole. Remount it (a new key) to play it again. Without motion, everything simply shows.
 */
export function PlanIcon({ kind, play, className }: { kind: PlanKind; play: boolean; className?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 320 320" aria-hidden className={cn('rv-plan shrink-0', play && 'is-on', className)}>
      {kind === 'improve' && (
        <defs>
          <mask id={`draw-${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="320" height="320">
            <path className="rv-plan-draw" d="M124 270L173 208L200 233L259 169L271 153" fill="none" stroke="white" strokeWidth="72" strokeLinecap="round" strokeDasharray="250 350" />
          </mask>
        </defs>
      )}
      <image href={house} x="25" y="38" width="241" height="212.848" />
      {kind === 'improve' && (
        <g mask={`url(#draw-${id})`}>
          <image href={arrow} x="117" y="151" width="155" height="127.647" />
        </g>
      )}
      {kind === 'cash' &&
        [201, 188, 175].map((y, i) => (
          <g key={y} className="rv-plan-bill" style={{ animationDelay: `${150 + i * 260}ms` }}>
            <image href={bill} x="147" y={y} width="139" height="79.668" />
          </g>
        ))}
      {kind === 'asis' && (
        <g transform="translate(255.12 174.469)">
          <g className="rv-plan-tag">
            <image href={tag} x="-102.12" y="-27.469" width="138" height="130.807" />
          </g>
        </g>
      )}
    </svg>
  )
}
