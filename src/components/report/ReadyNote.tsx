import { ArrowRight } from 'lucide-react'
import mark from '@/assets/revive-mark.svg'

// what one team takes care of, in a line each
const POINTS = [
  { title: 'Find the right opportunities', text: 'Expert guidance on which improvements make the most sense for your home and goals.' },
  { title: 'Bring your vision to life', text: 'From design and permits to construction, we manage the entire process.' },
  { title: 'Make the investment possible', text: 'Flexible funding and payment options, including the ability to defer costs.' },
]

/** A quiet close to the report: what the team does, and an open door to talk when the owner is ready. */
export function ReadyNote() {
  const talk = () => window.dispatchEvent(new Event('revive:help'))
  return (
    <div className="relative isolate grid grid-cols-1 gap-8 overflow-hidden rounded-3xl bg-[#1b2a52] p-6 text-white @min-[640px]:p-10 @min-[960px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] @min-[960px]:gap-14">
      {/* the Revive mark as a faint watermark, bleeding off the corner */}
      <img
        src={mark}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -right-10 -z-10 h-[300px] w-auto opacity-[0.06] @min-[960px]:-bottom-20 @min-[960px]:h-[360px]"
      />
      {/* the message and button, centred against the list beside it */}
      <div className="flex flex-col gap-7 @min-[960px]:justify-center">
        <div className="flex flex-col gap-4">
          <h2 className="text-[24px] font-medium leading-8">Explore your next steps</h2>
          <p className="text-[15px] leading-6 text-white/75">
            Have questions about your property’s potential? Your agent can help you understand your options and what it would take to bring them to life.
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <button
            onClick={talk}
            className="group flex h-11 items-center gap-2 self-start rounded-xl bg-white px-5 text-[15px] font-medium text-[#1b2a52] transition-colors hover:bg-[#eef1f7]"
          >
            Let’s talk about your home <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </button>
          <span className="text-[13px] text-white/55">No cost and no commitment.</span>
        </div>
      </div>
      <div className="flex flex-col gap-4 @min-[960px]:border-l @min-[960px]:border-white/15 @min-[960px]:pl-14">
      <span className="text-[13px] font-medium uppercase tracking-[0.06em] text-white/55">How we can help</span>
      <ul className="flex flex-col">
        {POINTS.map((p, i) => (
          <li key={p.title} className={`flex flex-col gap-1 py-4 ${i ? 'border-t border-white/10' : 'pt-0'} ${i === POINTS.length - 1 ? 'pb-0' : ''}`}>
            <span className="text-[16px] font-semibold leading-6">{p.title}</span>
            <span className="text-[14px] leading-[22px] text-white/70">{p.text}</span>
          </li>
        ))}
      </ul>
      </div>
    </div>
  )
}
