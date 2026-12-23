import { ArrowRight, Compass, HardHat, Ruler, Wallet, type LucideIcon } from 'lucide-react'
import avatar from '@/assets/avatar-michelle.jpg'
import mark from '@/assets/revive-mark.svg'

// what one team takes care of, in a line each
const POINTS = [
  { title: 'Find the right opportunities', text: 'Expert guidance on which improvements make the most sense for your home and goals.' },
  { title: 'Bring your vision to life', text: 'From design and permits to construction, we manage the entire process.' },
  { title: 'Make the investment possible', text: 'Flexible funding and payment options, including the ability to defer costs.' },
]

// the overview page's close: the same block, its own words and the whole path from advice to funding
const OVERVIEW_NOTE = {
  title: 'From property potential to a plan that works for you',
  intro: 'Whether you’re planning to stay, sell, or generate rental income, Revive helps you evaluate your options and bring the right opportunities to life.',
  cta: 'Talk to a property advisor',
  note: 'No cost. No commitment.',
  points: [
    { title: 'Expert guidance', text: 'Evaluate opportunities based on your property, goals, and local market.' },
    { title: 'Design & planning', text: 'Develop a clear plan with realistic costs, scope, and timelines.' },
    { title: 'Project execution', text: 'Get support with permits, licensed contractors, and project management.' },
    { title: 'Flexible funding', text: 'Explore payment and funding options suited to your project.' },
  ],
}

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

/** The road ahead as a short list: a quiet marker (a number, or an icon when the points are not a sequence), a title
 *  and one line of what happens. */
function Timeline({ steps, icons }: { steps: Step[]; icons?: LucideIcon[] }) {
  return (
    <ol className="flex flex-col gap-6">
      {steps.map((s, i) => {
        const Icon = icons?.[i]
        return (
          <li key={s.title} className="grid grid-cols-[32px_minmax(0,1fr)] gap-x-4">
            <span
              className={
                i === 0 && !Icon
                  ? 'grid size-8 place-items-center rounded-full bg-white text-[13px] font-semibold text-[#1b2a52]'
                  : 'grid size-8 place-items-center rounded-full bg-white/10 text-[13px] font-semibold text-white/85'
              }
            >
              {Icon ? <Icon className="size-4" strokeWidth={1.75} aria-hidden /> : i + 1}
            </span>
            <div className="flex flex-col gap-1 pt-1">
              <span className="text-[16px] font-semibold leading-6">{s.title}</span>
              <span className="text-[14px] leading-[22px] text-white/70">{s.text}</span>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/** A quiet close to the report, the same block on every page: the message and a way to talk on the left, with the
 *  agent's face at its foot so the left holds its weight; on the right, what happens next or how the team helps. */
export function ReadyNote({ steps, overview }: { steps?: 'home' | 'land'; overview?: boolean }) {
  const talk = () => window.dispatchEvent(new Event('revive:help'))
  const copy = overview
    ? { ...OVERVIEW_NOTE, eyebrow: 'How we can help', steps: OVERVIEW_NOTE.points, icons: [Compass, Ruler, HardHat, Wallet] }
    : steps
      ? { ...PATHS[steps], note: 'No cost and no commitment.', eyebrow: 'What happens next', icons: undefined }
      : {
          title: 'Explore your next steps',
          intro: 'Have questions about your property’s potential? Your agent can help you understand your options and what it would take to bring them to life.',
          cta: 'Let’s talk about your home',
          note: 'No cost and no commitment.',
          eyebrow: 'How we can help',
          steps: POINTS,
          icons: [Compass, Ruler, Wallet],
        }
  return (
    <div className="relative isolate grid grid-cols-1 gap-10 overflow-hidden rounded-3xl bg-[#1b2a52] p-6 text-white @min-[640px]:p-10 @min-[960px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @min-[960px]:gap-16">
      {/* the Revive mark as a faint watermark, bleeding off the far corner, clear of the agent */}
      <img
        src={mark}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -right-10 -z-10 h-[300px] w-auto opacity-[0.05] @min-[960px]:-bottom-20 @min-[960px]:h-[340px]"
      />
      <div className="flex flex-col gap-8 @min-[960px]:justify-between">
        <div className="flex flex-col gap-7">
          <div className="flex flex-col gap-4">
            <h2 className="text-[24px] font-medium leading-8">{copy.title}</h2>
            <p className="max-w-[460px] text-[15px] leading-6 text-white/75">{copy.intro}</p>
          </div>
          <div className="flex flex-col gap-3">
            <button
              onClick={talk}
              className="group flex h-11 items-center gap-2 self-start rounded-xl bg-white px-5 text-[15px] font-medium text-[#1b2a52] transition-colors hover:bg-[#eef1f7]"
            >
              {copy.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </button>
            <span className="text-[13px] text-white/55">{copy.note}</span>
          </div>
        </div>
        {/* who picks up: the same agent as in the sidebar, so the button leads to a person */}
        <div className="flex items-center gap-3 border-t border-white/10 pt-6">
          <span className="relative shrink-0">
            <img src={avatar} alt="" className="size-11 rounded-full bg-white/10 object-cover object-top" />
            <span className="absolute bottom-0 right-0 size-2.5 rounded-full border-2 border-[#1b2a52] bg-[#22c55e]" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-[15px] font-medium leading-5">Michelle Phillips</span>
            <span className="text-[13px] leading-5 text-white/60">Real Estate Expert</span>
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-6">
        <span className="text-[13px] font-medium uppercase tracking-[0.06em] text-white/55">{copy.eyebrow}</span>
        <Timeline steps={copy.steps} icons={copy.icons} />
      </div>
    </div>
  )
}
