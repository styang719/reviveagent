import { ArrowRight, HardHat, PencilRuler, Wallet } from 'lucide-react'
import avatar from '@/assets/avatar-michelle.jpg'

// what one team takes care of, in a line each
const POINTS = [
  { icon: PencilRuler, title: 'Plans and permits', text: 'Design sized to your home and lot, and the city paperwork.' },
  { icon: HardHat, title: 'The work itself', text: 'Our in-house team builds it, start to finish.' },
  { icon: Wallet, title: 'Funding that fits', text: 'Cash out upfront, or pay once the work is done or the home sells.' },
]

/** A quiet close to the report: what the team does, and an open door to talk when the owner is ready. */
export function ReadyNote() {
  const talk = () => window.dispatchEvent(new Event('revive:help'))
  return (
    <div className="grid grid-cols-1 gap-8 rounded-3xl bg-[#1b2a52] p-6 text-white @min-[640px]:p-10 @min-[960px]:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] @min-[960px]:gap-14">
      <div className="flex flex-col gap-4">
        <h2 className="text-[24px] font-medium leading-8">Whenever you’re ready, we’re here</h2>
        <p className="max-w-[440px] text-[15px] leading-6 text-white/75">
          There’s no rush. If you’d like to talk through any of this, your agent can walk you through your options and what a project here would look like.
        </p>
        <button
          onClick={talk}
          className="group mt-2 flex h-11 items-center gap-2 self-start rounded-xl bg-white pl-1.5 pr-4 text-[15px] font-medium text-[#1b2a52] transition-colors hover:bg-[#eef1f7]"
        >
          <img src={avatar} alt="" className="size-8 rounded-lg object-cover object-top" />
          Talk about your home <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </button>
        <span className="text-[13px] text-white/55">No cost and no commitment.</span>
      </div>
      <ul className="flex flex-col gap-5 @min-[960px]:border-l @min-[960px]:border-white/15 @min-[960px]:pl-14">
        {POINTS.map((p) => (
          <li key={p.title} className="flex items-start gap-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/10 text-[#8fe3d6]">
              <p.icon className="size-[18px]" strokeWidth={1.75} />
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-[16px] font-semibold leading-6">{p.title}</span>
              <span className="text-[14px] leading-[22px] text-white/70">{p.text}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
