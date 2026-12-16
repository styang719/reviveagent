import { ArrowRight } from 'lucide-react'
import mark from '@/assets/revive-mark.svg'

// what one team takes care of, in a line each
const POINTS = [
  { title: 'Plans and permits', text: 'Design sized to your home and lot, and the city paperwork.' },
  { title: 'The work itself', text: 'Our in-house team builds it, start to finish.' },
  { title: 'Funding that fits', text: 'Cash out upfront, or pay once the work is done or the home sells.' },
]

/** A quiet close to the report: what the team does, and an open door to talk when the owner is ready. */
export function ReadyNote() {
  const talk = () => window.dispatchEvent(new Event('revive:help'))
  return (
    <div className="relative isolate grid grid-cols-1 gap-8 overflow-hidden rounded-3xl bg-[#1b2a52] p-6 text-white @min-[640px]:p-10 @min-[960px]:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] @min-[960px]:gap-14">
      {/* the Revive mark as a faint watermark, bleeding off the corner */}
      <img
        src={mark}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -right-10 -z-10 h-[300px] w-auto opacity-[0.06] @min-[960px]:-bottom-20 @min-[960px]:h-[360px]"
      />
      <div className="flex flex-col gap-4">
        <h2 className="text-[24px] font-medium leading-8">Explore your next steps</h2>
        <p className="max-w-[440px] text-[15px] leading-6 text-white/75">
          Have questions about your property’s potential? Your agent can help you understand your options and what it would take to bring them to life.
        </p>
        <button
          onClick={talk}
          className="group mt-2 flex h-11 items-center gap-2 self-start rounded-xl bg-white px-5 text-[15px] font-medium text-[#1b2a52] transition-colors hover:bg-[#eef1f7]"
        >
          Let’s talk about your home <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </button>
        <span className="text-[13px] text-white/55">No cost and no commitment.</span>
      </div>
      <ul className="flex flex-col @min-[960px]:border-l @min-[960px]:border-white/15 @min-[960px]:pl-14">
        {POINTS.map((p, i) => (
          <li key={p.title} className={`flex flex-col gap-1 py-4 ${i ? 'border-t border-white/10' : 'pt-0'} ${i === POINTS.length - 1 ? 'pb-0' : ''}`}>
            <span className="text-[16px] font-semibold leading-6">{p.title}</span>
            <span className="text-[14px] leading-[22px] text-white/70">{p.text}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
