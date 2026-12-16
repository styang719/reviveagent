import { ArrowRight } from 'lucide-react'
import mark from '@/assets/revive-mark.svg'

// what one team takes care of, in a line each
const POINTS = [
  { title: 'Find the right opportunities', text: 'Expert guidance on which improvements make the most sense for your home and goals.' },
  { title: 'Bring your vision to life', text: 'From design and permits to construction, we manage the entire process.' },
  { title: 'Make the investment possible', text: 'Flexible funding and payment options, including the ability to defer costs.' },
]

type Step = { when: string; title: string; text: string; help: string }

// version B: each tab closes with the road ahead for that kind of project, and what the team takes on at each step
const PATHS: Record<'home' | 'land', { title: string; intro: string; cta: string; steps: Step[] }> = {
  home: {
    title: 'Your next steps to improve your home',
    intro: 'Here is how a typical project comes together, and where our team takes the work off your hands.',
    cta: 'Let’s talk about your home',
    steps: [
      { when: 'Week 1', title: 'Review your report together', text: 'Your agent walks through the findings and helps you choose the improvements that add the most value.', help: 'Expert guidance' },
      { when: 'Weeks 2–4', title: 'Plan, price and permit', text: 'Our designers scope the work and give you a fixed price. We handle any permits.', help: 'Design and permits' },
      { when: 'Week 4', title: 'Choose how to pay', text: 'Pay as you go, or defer the cost until your home sells.', help: 'Flexible funding' },
      { when: 'Weeks 5–12', title: 'Improve and get ready', text: 'One team manages the work from start to finish, with updates at every stage.', help: 'Full project management' },
    ],
  },
  land: {
    title: 'Your next steps to use your land',
    intro: 'Here is how a typical land project comes together, and where our team takes the work off your hands.',
    cta: 'Let’s talk about your land',
    steps: [
      { when: 'Week 1', title: 'Explore your lot’s options', text: 'Your agent reviews what your land allows, from an ADU to a lot split, and what each could earn.', help: 'Expert guidance' },
      { when: 'Months 1–4', title: 'Confirm, design and permit', text: 'We survey the lot, confirm zoning, design the plan and take it through city approval.', help: 'Design and permits' },
      { when: 'Month 4', title: 'Choose how to pay', text: 'Pay as you go, or defer the cost until the unit rents or sells.', help: 'Flexible funding' },
      { when: 'Months 5–10', title: 'Build and finish', text: 'One team builds it, ready to rent, sell or live in.', help: 'Design and build' },
    ],
  },
}

/** The road ahead as a quiet timeline: a numbered node per step on a thin line (across the card when there is room,
 *  down it on phones), with what Revive takes on at each step. */
function Timeline({ steps }: { steps: Step[] }) {
  return (
    <ol className="grid grid-cols-1 @min-[960px]:grid-cols-4 @min-[960px]:gap-8">
      {steps.map((s, i) => {
        const last = i === steps.length - 1
        return (
          <li key={s.title} className="grid grid-cols-[32px_minmax(0,1fr)] gap-x-4 @min-[960px]:flex @min-[960px]:flex-col @min-[960px]:gap-5">
            {/* the node, and the line on to the next one */}
            <div className="flex flex-col items-center @min-[960px]:flex-row">
              <span
                className={
                  i === 0
                    ? 'grid size-8 shrink-0 place-items-center rounded-full bg-white text-[13px] font-semibold text-[#1b2a52]'
                    : 'grid size-8 shrink-0 place-items-center rounded-full border border-white/25 text-[13px] font-semibold text-white/80'
                }
              >
                {i + 1}
              </span>
              {!last && <span className="my-1.5 w-px flex-1 bg-white/15 @min-[960px]:-mr-8 @min-[960px]:my-0 @min-[960px]:ml-3 @min-[960px]:h-px @min-[960px]:w-auto" />}
            </div>
            <div className={`flex flex-col gap-1.5 ${last ? '' : 'pb-8 @min-[960px]:pb-0'}`}>
              <span className="text-[12px] font-medium uppercase tracking-[0.06em] text-white/50">{s.when}</span>
              <span className="text-[16px] font-semibold leading-6">{s.title}</span>
              <span className="text-[14px] leading-[22px] text-white/70">{s.text}</span>
              {/* what Revive takes on at this step */}
              <span className="mt-2 flex items-center gap-2 self-start rounded-full bg-white/[0.08] py-1 pl-1.5 pr-3 text-[12px] font-medium leading-5 text-white/85">
                <img src={mark} alt="" aria-hidden="true" className="size-3.5 brightness-0 invert" />
                {s.help}
              </span>
            </div>
          </li>
        )
      })}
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
      <div className="relative isolate flex flex-col gap-10 overflow-hidden rounded-3xl bg-[#1b2a52] p-6 text-white @min-[640px]:p-10">
        <img
          src={mark}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-16 -z-10 h-[300px] w-auto opacity-[0.06] @min-[960px]:-top-20 @min-[960px]:h-[340px]"
        />
        <div className="flex flex-col gap-6 @min-[960px]:flex-row @min-[960px]:items-end @min-[960px]:justify-between @min-[960px]:gap-14">
          <div className="flex max-w-[560px] flex-col gap-3">
            <h2 className="text-[24px] font-medium leading-8">{path.title}</h2>
            <p className="text-[15px] leading-6 text-white/75">{path.intro}</p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 @min-[960px]:items-end">
            <button
              onClick={talk}
              className="group flex h-11 items-center gap-2 self-start rounded-xl bg-white px-5 text-[15px] font-medium text-[#1b2a52] transition-colors hover:bg-[#eef1f7] @min-[960px]:self-auto"
            >
              {path.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </button>
            <span className="text-[13px] text-white/55">No cost and no commitment.</span>
          </div>
        </div>
        <div className="flex flex-col gap-6 border-t border-white/15 pt-8">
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
