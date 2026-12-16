import { ArrowRight } from 'lucide-react'
import mark from '@/assets/revive-mark.svg'

// what one team takes care of, in a line each
const POINTS = [
  { title: 'Find the right opportunities', text: 'Expert guidance on which improvements make the most sense for your home and goals.' },
  { title: 'Bring your vision to life', text: 'From design and permits to construction, we manage the entire process.' },
  { title: 'Make the investment possible', text: 'Flexible funding and payment options, including the ability to defer costs.' },
]

type Step = { title: string; text: string }

// version B: each tab closes with the road ahead for that kind of project, the team's part written into each step
const PATHS: Record<'home' | 'land', { title: string; intro: string; cta: string; steps: Step[] }> = {
  home: {
    title: 'Your next steps to improve your home',
    intro: 'Here is what happens next, and how our team takes the work off your hands at every step.',
    cta: 'Let’s talk about your home',
    steps: [
      { title: 'Review your options', text: 'Your agent helps you choose the improvements that add the most value.' },
      { title: 'Plan and price', text: 'We design the work, handle permits and give you a fixed price.' },
      { title: 'Choose how to pay', text: 'Pay as you go, or defer the cost until your home sells.' },
      { title: 'Improve and sell', text: 'One team manages every step, from start to finish.' },
    ],
  },
  land: {
    title: 'Your next steps to use your land',
    intro: 'Here is what happens next, and how our team takes the work off your hands at every step.',
    cta: 'Let’s talk about your land',
    steps: [
      { title: 'Explore your options', text: 'Your agent shows what your lot allows, from an ADU to a lot split.' },
      { title: 'Design and permit', text: 'We survey, design the plan and take it through city approval.' },
      { title: 'Choose how to pay', text: 'Pay as you go, or defer the cost until the unit rents or sells.' },
      { title: 'Build and finish', text: 'One team builds it, ready to rent, sell or live in.' },
    ],
  },
}

/** The road ahead as a short numbered list: a quiet number, a title and one line of what happens. */
function Timeline({ steps }: { steps: Step[] }) {
  return (
    <ol className="flex flex-col gap-6">
      {steps.map((s, i) => (
        <li key={s.title} className="grid grid-cols-[32px_minmax(0,1fr)] gap-x-4">
          <span
            className={
              i === 0
                ? 'grid size-8 place-items-center rounded-full bg-white text-[13px] font-semibold text-[#1b2a52]'
                : 'grid size-8 place-items-center rounded-full bg-white/10 text-[13px] font-semibold text-white/85'
            }
          >
            {i + 1}
          </span>
          <div className="flex flex-col gap-1 pt-1">
            <span className="text-[16px] font-semibold leading-6">{s.title}</span>
            <span className="text-[14px] leading-[22px] text-white/70">{s.text}</span>
          </div>
        </li>
      ))}
    </ol>
  )
}

/** A quiet close to the report: what the team does, and an open door to talk when the owner is ready. With `steps`, the
 *  close is specific to that tab, and the help is shown as part of a timeline of what happens next. */
export function ReadyNote({ steps }: { steps?: 'home' | 'land' }) {
  const talk = () => window.dispatchEvent(new Event('revive:help'))
  const path = steps ? PATHS[steps] : null
  if (path) {
    return (
      <div className="relative isolate grid grid-cols-1 gap-10 overflow-hidden rounded-3xl bg-[#1b2a52] p-6 text-white @min-[640px]:p-10 @min-[960px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @min-[960px]:gap-16">
        {/* the Revive mark as a faint watermark, bleeding off the corner */}
        <img
          src={mark}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -left-10 -z-10 h-[300px] w-auto opacity-[0.06] @min-[960px]:-bottom-20 @min-[960px]:h-[340px]"
        />
        <div className="flex flex-col gap-7 @min-[960px]:justify-center">
          <div className="flex flex-col gap-4">
            <h2 className="text-[24px] font-medium leading-8">{path.title}</h2>
            <p className="text-[15px] leading-6 text-white/75">{path.intro}</p>
          </div>
          <div className="flex flex-col gap-3">
            <button
              onClick={talk}
              className="group flex h-11 items-center gap-2 self-start rounded-xl bg-white px-5 text-[15px] font-medium text-[#1b2a52] transition-colors hover:bg-[#eef1f7]"
            >
              {path.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </button>
            <span className="text-[13px] text-white/55">No cost and no commitment.</span>
          </div>
        </div>
        <div className="flex flex-col gap-6">
          <span className="text-[13px] font-medium uppercase tracking-[0.06em] text-white/55">What happens next</span>
          <Timeline steps={path.steps} />
        </div>
      </div>
    )
  }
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
