import { ArrowRight, Gem, Handshake, LineChart } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ScoreRing } from '@/components/report/ConditionAnalysis'
import { HelpPanel, type HelpItem } from '@/components/report/ValueBreakdown'
import LAND from '@/data/landLot.json'
import { HOME_FACTS } from '@/data/reportHome'
import { ADDED, COST, ITEMS } from '@/data/renovation'
import { ALLOWED, OPEN, SCORE } from '@/data/scores'
import { cn } from '@/lib/utils'

const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US')
const short = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(2).replace(/0$/, '')}M` : `$${Math.round(n / 1e3)}K`)
const ft = (n: number) => n.toLocaleString('en-US')
const ROI = Math.round(((ADDED - COST) / COST) * 100)
const GAINS = ITEMS.filter((i) => i.value > 0).sort((a, b) => b.value - a.value).slice(0, 2).map((i) => i.name)
const NOW = parseInt(HOME_FACTS.sqft.replace(/,/g, ''), 10)

// what Revive stands for, in the third column next to the two opportunities
const VALUES: HelpItem[] = [
  { icon: LineChart, title: 'Guided by real sales', text: 'Every recommendation is backed by what buyers paid nearby.' },
  { icon: Handshake, title: 'One accountable team', text: 'Design, permits and construction under one roof.' },
  { icon: Gem, title: 'Flexible funding', text: 'Payment options that fit, including deferring costs.' },
]

type Card = {
  tag: string
  title: string
  ring: ReactNode
  text: string
  stats: [string, ReactNode][]
  back: { figure: string; caption: string; rows: [string, ReactNode][]; note: string }
  to: string
}

const CARDS: Card[] = [
  {
    tag: 'Home condition',
    title: 'Renovation score',
    ring: <ScoreRing value={SCORE} size={168} inside />,
    text: 'Targeted updates could bring your home up to the condition that sells best nearby.',
    stats: [
      ['Potential value', <span key="v" className="text-[var(--green)]">+{short(ADDED)}</span>],
      ['Condition', 'Fair → Great'],
    ],
    back: {
      figure: `+${money(ADDED)}`,
      caption: 'potential value added',
      rows: [
        ['Strategic investment', short(COST)],
        ['Estimated return', `${ROI}%`],
        ['Biggest gains', GAINS.join(', ')],
        ['Estimated timeline', '3–4 months'],
      ],
      note: 'Based on 24 photos and 8 nearby sales.',
    },
    to: '/report-b/renovation',
  },
  {
    tag: 'Your land',
    title: 'Usable land',
    ring: (
      <ScoreRing
        value={OPEN}
        size={168}
        inside
        label={
          <span className="flex flex-col items-center">
            <span className="font-semibold">Usable</span>
            <span>land</span>
          </span>
        }
      />
    ),
    text: `${ft(LAND.openFt)} ft² of your lot is open, with room to build an ADU or split the lot.`,
    stats: [
      ['Open land', `${ft(LAND.openFt)} ft²`],
      ['Options', '2 eligible'],
    ],
    back: {
      figure: `${ft(LAND.openFt)} ft²`,
      caption: 'open land you could build on',
      rows: [
        ['ADU', 'Up to 1,200 ft²'],
        ['Lot split', '2 lots, eligible'],
        ['Zoning allows', `${ft(ALLOWED)} ft² home`],
        ['Room to grow', `+${ft(ALLOWED - NOW)} ft²`],
      ],
      note: 'Setbacks to be confirmed by the city.',
    },
    to: '/report-b/land',
  },
]

/**
 * One opportunity: the score on the front, and on hover (or focus, or a tap) a dark back with what it
 * could mean and a way in to the deeper look.
 */
function FlipCard({ c }: { c: Card }) {
  const [back, setBack] = useState(false)
  const navigate = useNavigate()
  return (
    <div
      tabIndex={0}
      aria-label={`${c.title}. Show details`}
      onMouseEnter={() => setBack(true)}
      onMouseLeave={() => setBack(false)}
      onFocus={() => setBack(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setBack(false)}
      onClick={() => setBack(true)}
      className="relative h-[460px] overflow-hidden rounded-2xl border border-[#e3e7ef] outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-[var(--blue)]/30"
    >
      {/* front */}
      <div className={cn('absolute inset-0 flex flex-col bg-white p-6 transition-opacity duration-300', back ? 'opacity-0' : 'opacity-100')} aria-hidden={back}>
        <Head tag={c.tag} title={c.title} />
        <div className="flex flex-1 items-center justify-center py-4">{c.ring}</div>
        <p className="text-[14px] leading-[22px] text-[#5b5f6e]">{c.text}</p>
        <dl className="mt-5 grid grid-cols-2 border-t border-[#eef0f4] pt-4">
          {c.stats.map(([k, v], i) => (
            <div key={k} className={cn('flex flex-col gap-0.5', i > 0 && 'border-l border-[#eef0f4] pl-5')}>
              <dt className="text-[13px] text-[#8f94a1]">{k}</dt>
              <dd className="text-[17px] font-semibold tabular-nums text-[#1b2a52]">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* back */}
      <div
        className={cn('absolute inset-0 flex flex-col bg-[#1b2a52] p-6 text-white transition-opacity duration-300', back ? 'opacity-100' : 'pointer-events-none opacity-0')}
        aria-hidden={!back}
      >
        <Head tag={c.tag} title={c.title} dark />
        <div className="flex flex-col pt-6">
          <span className="text-[32px] font-semibold leading-10 tabular-nums">{c.back.figure}</span>
          <span className="text-[14px] text-white/65">{c.back.caption}</span>
        </div>
        <dl className="mt-5 flex flex-col">
          {c.back.rows.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-4 border-t border-white/10 py-2.5 text-[14px]">
              <dt className="text-white/70">{k}</dt>
              <dd className="text-right font-medium tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <span className="mt-auto pb-4 text-[13px] text-white/50">{c.back.note}</span>
        <button
          tabIndex={back ? 0 : -1}
          onClick={(e) => {
            e.stopPropagation()
            navigate(c.to)
          }}
          className="group flex h-11 items-center justify-center gap-2 rounded-xl bg-white text-[15px] font-medium text-[#1b2a52] transition-colors hover:bg-[#eef1f7]"
        >
          Explore opportunity <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>
    </div>
  )
}

function Head({ tag, title, dark }: { tag: string; title: string; dark?: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <span className={cn('text-[13px] font-medium uppercase tracking-[0.06em]', dark ? 'text-white/55' : 'text-[#8f94a1]')}>{tag}</span>
      <h3 className="text-[20px] font-medium leading-7">{title}</h3>
    </div>
  )
}

/** Version B's first section: the two ways to add value as cards, beside what Revive stands for. */
export function OpportunityCards() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-[22px] font-medium leading-8">Opportunities for your property</h2>
        <p className="text-[14px] leading-5 text-[#5b5f6e]">Two ways to add value, from your home’s condition and its land. Hover or tap a card for the details.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 @min-[560px]:grid-cols-2 @min-[960px]:grid-cols-3">
        {CARDS.map((c) => (
          <FlipCard key={c.title} c={c} />
        ))}
        <div className="@min-[560px]:col-span-2 @min-[960px]:col-span-1">
          <HelpPanel title="One team, from first idea to final sale" items={VALUES} cta="Schedule a call" />
        </div>
      </div>
    </div>
  )
}
