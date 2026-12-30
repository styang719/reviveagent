import { ArrowRight, Compass, HardHat, Ruler, Wallet, type LucideIcon } from 'lucide-react'
import mark from '@/assets/revive-mark.svg'
import gridLines from '@/assets/help/grid-lines.svg'
import logo from '@/assets/help/logo.svg'
import check from '@/assets/help/check.svg'
import hero from '@/assets/report/hero.jpg'

/** Which closing layout to build, picked at build time: 0 two columns, 1 a header with the points in a row under it,
 *  2 the home's photo holding the message, 3 the message beside a grid of tiles, 4 the website's closing block (logo,
 *  message and two actions beside a checklist, over faint grid lines). */
const LOOK = Number(import.meta.env.VITE_CLOSE_LOOK ?? 4)

// what one team takes care of, in a line each
const POINTS = [
  { title: 'Find the right opportunities', text: 'Expert guidance on which improvements make the most sense for your home and goals.' },
  { title: 'Bring your vision to life', text: 'From design and permits to construction, we manage the entire process.' },
  { title: 'Make the investment possible', text: 'Flexible funding and payment options, including the ability to defer costs.' },
]

// the overview page's close: the same block, its own words and the whole path from advice to funding
const OVERVIEW_NOTE = {
  title: 'From property potential to a plan that works for you',
  intro: 'One team guides you from the first idea to the finished project, with funding options when you need them.',
  cta: 'Let’s talk about your home',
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
const PATHS: Record<'home' | 'land' | 'expand', { title: string; intro: string; cta: string; steps: Step[] }> = {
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
  // the expand page closes on what Revive does for you, in place of a separate panel
  expand: {
    title: 'More room for the life you want',
    intro: 'Revive helps you plan, design, build and fund your expansion, with expert guidance every step of the way.',
    cta: 'Let’s talk about your expansion',
    steps: [
      { title: 'Explore your options', text: 'Understand what’s possible for your home, your goals and your budget.' },
      { title: 'Design & permitting', text: 'Create a plan tailored to your home and manage the approval process.' },
      { title: 'Construction management', text: 'One dedicated team coordinates contractors and manages your build.' },
      { title: 'Flexible funding', text: 'Pay as you go or explore options to defer payment until completion.' },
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
 *  Revive mark faint beneath it; on the right, what happens next or how the team helps. */
export function ReadyNote({ steps, overview }: { steps?: 'home' | 'land' | 'expand'; overview?: boolean }) {
  const talk = () => window.dispatchEvent(new Event('revive:help'))
  const copy = overview
    ? { ...OVERVIEW_NOTE, eyebrow: 'How we can help', steps: OVERVIEW_NOTE.points, icons: [Compass, Ruler, HardHat, Wallet] }
    : steps
      ? { ...PATHS[steps], note: steps === 'expand' ? 'No cost. No commitment.' : 'No cost and no commitment.', eyebrow: steps === 'expand' ? 'How we can help' : 'What happens next', icons: undefined }
      : {
          title: 'Explore your next steps',
          intro: 'Have questions about your property’s potential? Your agent can help you understand your options and what it would take to bring them to life.',
          cta: 'Let’s talk about your home',
          note: 'No cost and no commitment.',
          eyebrow: 'How we can help',
          steps: POINTS,
          icons: [Compass, Ruler, Wallet],
        }
  const marker = (i: number, light?: boolean) => {
    const Icon = copy.icons?.[i]
    return (
      <span className={light ? 'grid size-10 shrink-0 place-items-center rounded-full bg-white/10 text-[14px] font-semibold text-white' : 'grid size-8 shrink-0 place-items-center rounded-full bg-white/10 text-[13px] font-semibold text-white/85'}>
        {Icon ? <Icon className={light ? 'size-[18px]' : 'size-4'} strokeWidth={1.75} aria-hidden /> : i + 1}
      </span>
    )
  }
  const cta = (row?: boolean) => (
    <div className={row ? 'flex flex-col items-start gap-3 @min-[960px]:items-end' : 'flex flex-col gap-3'}>
      <button
        onClick={talk}
        className="group flex h-11 items-center gap-2 self-start rounded-[12px] bg-white px-5 text-[15px] font-medium text-[#1b2a52] transition-colors hover:bg-[#eef1f7] @min-[960px]:[.items-end>&]:self-end"
      >
        {copy.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </button>
      <span className="mt-4 text-[13px] text-white/55">{copy.note}</span>
    </div>
  )
  const watermark = (className: string) => <img src={mark} alt="" aria-hidden="true" className={`pointer-events-none absolute -z-10 w-auto ${className}`} />

  // 1: the message and the button share a header row; the points run across the full width beneath, one column each
  if (LOOK === 1)
    return (
      <div className="relative isolate flex flex-col gap-10 overflow-hidden rounded-[20px] bg-[#1b2a52] p-6 text-white @min-[640px]:p-10">
        {watermark("-bottom-20 -left-10 h-[320px] opacity-[0.05]")}
        <div className="flex flex-col gap-6 @min-[960px]:flex-row @min-[960px]:items-end @min-[960px]:justify-between @min-[960px]:gap-16">
          <div className="flex max-w-[640px] flex-col gap-4">
            <h2 className="text-balance text-[26px] font-medium leading-9">{copy.title}</h2>
            <p className="text-[15px] leading-6 text-white/75">{copy.intro}</p>
          </div>
          {cta(true)}
        </div>
        <ul className="grid grid-cols-1 gap-6 border-t border-white/10 pt-8 @min-[640px]:grid-cols-2 @min-[960px]:grid-cols-4 @min-[960px]:gap-8">
          {copy.steps.map((p, i) => (
            <li key={p.title} className="flex flex-col gap-3">
              {marker(i, true)}
              <span className="text-[16px] font-semibold leading-6">{p.title}</span>
              <span className="text-[14px] leading-[22px] text-white/70">{p.text}</span>
            </li>
          ))}
        </ul>
      </div>
    )

  // 2: the left half is the home itself, the message laid over its photo; the points sit beside it
  if (LOOK === 2)
    return (
      <div className="grid grid-cols-1 overflow-hidden rounded-[20px] bg-[#1b2a52] text-white @min-[960px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="relative isolate flex min-h-[360px] flex-col justify-end gap-6 p-6 @min-[640px]:p-10">
          <img src={hero} alt="" aria-hidden="true" className="absolute inset-0 -z-20 size-full object-cover" />
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(27,42,82,0.15)_0%,rgba(27,42,82,0.7)_45%,#1b2a52_100%)]" />
          <div className="flex flex-col gap-4">
            <h2 className="text-balance text-[26px] font-medium leading-9">{copy.title}</h2>
            <p className="max-w-[460px] text-[15px] leading-6 text-white/80">{copy.intro}</p>
          </div>
          {cta()}
        </div>
        <div className="flex flex-col gap-6 p-6 @min-[640px]:p-10">
          <span className="text-[13px] font-medium uppercase tracking-[0.06em] text-white/55">{copy.eyebrow}</span>
          <Timeline steps={copy.steps} icons={copy.icons} />
        </div>
      </div>
    )

  // 4: the website's closing block: logo, message and two actions on the left, what the team covers as a checklist
  // on the right, all over a faint grid of lines that fades out from the middle
  if (LOOK === 4)
    return (
      <div className="relative isolate grid grid-cols-1 gap-12 overflow-hidden rounded-[20px] bg-[#1b2a52] p-8 text-white @min-[640px]:p-12 @min-[960px]:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] @min-[960px]:items-center @min-[960px]:gap-14 @min-[960px]:p-14">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 [mask-position:center] [mask-repeat:no-repeat] [mask-size:1462.5px_1253.78px]"
          style={{ backgroundImage: 'radial-gradient(50% 50% at 50% 50%, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0) 100%)', maskImage: `url("${gridLines}")`, WebkitMaskImage: `url("${gridLines}")` }}
        />
        <div className="flex min-w-0 flex-col gap-8">
          <div className="flex flex-col gap-1.5">
            <img src={logo} alt="" aria-hidden width={32} height={32} className="relative -top-2 size-8" />
            <div className="flex flex-col gap-2">
              <h2 className="text-[26px] font-medium leading-[34px]">{copy.title}</h2>
              {copy.intro && <p className="text-pretty text-[15px] leading-6 text-[#f0f3fa]/80">{copy.intro}</p>}
            </div>
          </div>
          <div className="flex flex-col items-start gap-3">
            <button onClick={talk} className="group flex h-11 items-center gap-2 rounded-[12px] bg-white px-5 text-[15px] font-medium text-[#1b2a52] transition-colors hover:bg-[#eef1f7]">
              {copy.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </button>
            <span className="text-[13px] text-white/55">{copy.note}</span>
          </div>
        </div>
        {/* what the team covers, as a checklist in two columns */}
        <div className="flex flex-col gap-5">
          <p className="text-[15px] font-medium leading-6 text-[#f0f3fa]">{copy.eyebrow}{steps === 'expand' ? '' : ':'}</p>
          <ul className="grid grid-cols-1 gap-x-8 gap-y-6 @min-[640px]:grid-cols-2">
            {copy.steps.map((p) => (
              <li key={p.title} className="flex gap-4">
                <img src={check} alt="" aria-hidden width={16} height={16} className="mt-1 size-4 shrink-0" />
                <span className="flex flex-col gap-1">
                  <span className="text-[16px] font-medium leading-6">{p.title}</span>
                  <span className="text-[14px] leading-[22px] text-white/70">{p.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    )

  // 3: the message, centred, beside the points as a grid of quiet tiles, so both halves carry the same weight
  if (LOOK === 3)
    return (
      <div className="relative isolate grid grid-cols-1 gap-10 overflow-hidden rounded-[20px] bg-[#1b2a52] p-6 text-white @min-[640px]:p-10 @min-[960px]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] @min-[960px]:gap-12">
        <div className="relative flex flex-col gap-14 @min-[960px]:justify-between @min-[960px]:pb-16">
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium uppercase tracking-[0.06em] text-white/55">{copy.eyebrow}</span>
            <h2 className="text-balance text-[28px] font-medium leading-9">{copy.title}</h2>
            {copy.intro && <p className="text-[15px] leading-6 text-white/75">{copy.intro}</p>}
          </div>
          {cta()}
        </div>
        {/* no tiles and no lines: the points sit in a 2x2 grid kept apart by space alone */}
        <ul className="grid grid-cols-1 gap-x-8 gap-y-7 @min-[640px]:grid-cols-2">
          {copy.steps.map((p, i) => (
            <li
              key={p.title}
              className="flex flex-col gap-3"
            >
              {marker(i, true)}
              <span className="text-[16px] font-semibold leading-6">{p.title}</span>
              <span className="text-[14px] leading-[22px] text-white/70">{p.text}</span>
            </li>
          ))}
        </ul>
      </div>
    )

  return (
    <div className="relative isolate grid grid-cols-1 gap-10 overflow-hidden rounded-[20px] bg-[#1b2a52] p-6 text-white @min-[640px]:p-10 @min-[960px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @min-[960px]:gap-16">
      {/* the Revive mark as a faint watermark, bleeding off the corner under the message */}
      <img
        src={mark}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-10 -z-10 h-[300px] w-auto opacity-[0.06] @min-[960px]:-bottom-20 @min-[960px]:h-[340px]"
      />
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-7">
          <div className="flex flex-col gap-4">
            <h2 className="text-[24px] font-medium leading-8">{copy.title}</h2>
            <p className="max-w-[460px] text-[15px] leading-6 text-white/75">{copy.intro}</p>
          </div>
          <div className="flex flex-col gap-3">
            <button
              onClick={talk}
              className="group flex h-11 items-center gap-2 self-start rounded-[12px] bg-white px-5 text-[15px] font-medium text-[#1b2a52] transition-colors hover:bg-[#eef1f7]"
            >
              {copy.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </button>
            <span className="text-[13px] text-white/55">{copy.note}</span>
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-6">
        <span className="text-[13px] font-medium uppercase tracking-[0.06em] text-white/55">{copy.eyebrow}</span>
        <Timeline steps={copy.steps} icons={copy.icons} />
      </div>
    </div>
  )
}
