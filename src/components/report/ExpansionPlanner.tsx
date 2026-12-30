import { ArrowDown, ChevronDown } from 'lucide-react'
import { type ReactNode, useContext, useEffect, useState } from 'react'
import { ExpansionPlan, KINDS, NOW_FT, ROOM_LEFT, estimate, kindOf, type Choice, type Finish, type Kind, type PlanItem } from '@/data/expansion'
import { cn } from '@/lib/utils'
import iconConvert from '@/assets/expand/convert.png'
import iconOut from '@/assets/expand/out.png'
import iconUp from '@/assets/expand/up.png'

// The expand page's calculator, kept simple: three cards, one per way to add space, each with a project, a size and a
// finish, and a fourth card that adds them up. Every way with a size above zero counts; Home finances below sells the
// home with all of them.

const money = (n: number) => (Math.abs(n) >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3).toLocaleString('en-US')}K`)
const signed = (n: number) => `${n >= 0 ? '+' : '−'}${money(Math.abs(n))}`
const ft = (n: number) => `${n.toLocaleString('en-US')} ft²`
const ICON: Record<Kind, string> = { out: iconOut, up: iconUp, convert: iconConvert }

/** the projects each way offers, with a typical size; a conversion also names the space it uses */
const PROJECTS: Record<Kind, { label: string; ft: number; sub?: string }[]> = {
  out: [
    { label: 'Larger living room', ft: 300 },
    { label: 'Primary suite', ft: 450 },
    { label: 'Bedroom and bath', ft: 310 },
    { label: 'Family room', ft: 350 },
    { label: 'Bigger kitchen', ft: 180 },
  ],
  up: [
    { label: 'Primary suite', ft: 450 },
    { label: '2 bedrooms and bath', ft: 530 },
    { label: 'Home office', ft: 160 },
    { label: 'Full second story', ft: 965 },
  ],
  convert: [
    { label: 'Garage to office', ft: 200, sub: 'garage' },
    { label: 'Garage to living space', ft: 400, sub: 'garage' },
    { label: 'Attic bedroom', ft: 320, sub: 'attic' },
    { label: 'Basement family room', ft: 600, sub: 'basement' },
  ],
}
const START: Record<Kind, number> = { out: 0, up: 0, convert: 0 }

/** the three ways' set-ups, and the plan they make: every way with a size above zero */
function useBuilder() {
  const plan = useContext(ExpansionPlan)!
  const [project, setProject] = useState<Record<Kind, number>>(START)
  const [drafts, setDrafts] = useState<Record<Kind, Choice>>(() => {
    const d = {} as Record<Kind, Choice>
    for (const k of KINDS) {
      const p = PROJECTS[k.k][0]
      d[k.k] = { kind: k.k, sub: p.sub ?? k.subs[0].k, rooms: [], ft: p.ft, finish: 'standard' }
    }
    return d
  })
  // the most a way can add: outward and upward share what the zoning allows, a conversion is limited by its space
  const capFor = (k: Kind) => {
    const info = kindOf(k)
    if (!info.addsArea) return (info.subs.find((s) => s.k === drafts[k].sub) ?? info.subs[0]).max
    return ROOM_LEFT - KINDS.filter((x) => x.k !== k && x.addsArea).reduce((s, x) => s + drafts[x.k].ft, 0)
  }
  const items: PlanItem[] = KINDS.filter((k) => drafts[k.k].ft > 0).map((k, i) => ({ ...drafts[k.k], ...estimate(drafts[k.k]), id: i + 1 }))
  // the plan feeds Home finances below
  const key = JSON.stringify(items)
  useEffect(() => {
    plan.replace(items)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const set = (k: Kind, p: Partial<Choice>) => setDrafts((d) => ({ ...d, [k]: { ...d[k], ...p } }))
  const pickProject = (k: Kind, i: number) => {
    const p = PROJECTS[k][i]
    setProject((x) => ({ ...x, [k]: i }))
    const info = kindOf(k)
    const room = info.addsArea ? ROOM_LEFT - KINDS.filter((x) => x.k !== k && x.addsArea).reduce((s, x) => s + drafts[x.k].ft, 0) : p.ft
    set(k, { sub: p.sub ?? drafts[k].sub, ft: Math.max(0, Math.min(p.ft, room)) })
  }
  return { drafts, project, items, capFor, set, pickProject }
}
type B = ReturnType<typeof useBuilder>

/** a small radio choice, for the finish */
function Radio({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className="group flex items-center gap-2 text-[14px]">
      <span className={cn('grid size-[18px] place-items-center rounded-full border-[1.5px] bg-white transition-colors', on ? 'border-[#1b2a52]' : 'border-[#c9d0dc] group-hover:border-[#8f94a1]')}>
        <span className={cn('size-2 rounded-full bg-[#1b2a52] transition-transform duration-150', on ? 'scale-100' : 'scale-0')} />
      </span>
      <span className={on ? 'font-medium text-[#1b2a52]' : 'text-[#5b5f6e]'}>{children}</span>
    </button>
  )
}

function WayCard({ b, k }: { b: B; k: Kind }) {
  const info = kindOf(k)
  const c = b.drafts[k]
  const cap = Math.max(0, b.capFor(k))
  const e = estimate(c)
  const rate = (info.subs.find((s) => s.k === c.sub)?.cost ?? info.cost)[c.finish]
  return (
    <div className={cn('flex flex-col rounded-[20px] border bg-white px-5 pb-5 pt-4 transition-colors', c.ft ? 'border-[#e3e7ef] hover:border-[#c9d0dc]' : 'border-dashed border-[#d5dae3]')}>
      <img src={ICON[k]} alt="" className="mx-auto -mb-1 size-[96px] object-contain" />
      <span className="text-center text-[16px] font-semibold text-[#1b2a52]">{info.title}</span>

      {/* what to build */}
      <span className="relative mt-4">
        <select
          aria-label={`${info.title} project`}
          value={b.project[k]}
          onChange={(ev) => b.pickProject(k, Number(ev.target.value))}
          className="h-11 w-full cursor-pointer appearance-none rounded-[12px] border border-[#d5dae3] bg-white pl-3.5 pr-9 text-[14px] font-medium text-[#1b2a52] transition-colors hover:border-[#1b2a52] focus:border-[#1b2a52] focus:outline-none"
        >
          {PROJECTS[k].map((p, i) => (
            <option key={p.label} value={i}>
              {p.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#5b5f6e]" />
      </span>

      {/* how big */}
      <span className="mt-5 flex items-baseline justify-between gap-3 text-[14px]">
        <span className="text-[#5b5f6e]">{info.addsArea ? 'Added space' : 'Area to convert'}</span>
        <span className="font-semibold tabular-nums text-[#1b2a52]">{ft(c.ft)}</span>
      </span>
      <input
        type="range"
        aria-label={`${info.title} size`}
        min={0}
        max={cap}
        step={10}
        value={Math.min(c.ft, cap)}
        onChange={(ev) => b.set(k, { ft: Math.min(cap, Number(ev.target.value)) })}
        className="mt-2.5 h-1.5 w-full cursor-pointer accent-[#1b2a52]"
      />

      {/* which finish */}
      <span role="radiogroup" aria-label={`${info.title} finish`} className="mt-5 flex items-center gap-5">
        {(['standard', 'premium'] as Finish[]).map((f) => (
          <Radio key={f} on={c.finish === f} onClick={() => b.set(k, { finish: f })}>
            {f === 'standard' ? 'Standard' : 'Premium'}
          </Radio>
        ))}
      </span>

      {/* what it costs */}
      <span className="mt-5 flex items-baseline justify-between gap-3 border-t border-[#eef1f6] pt-4">
        <span className="flex items-baseline gap-1.5">
          <span className="text-[14px] text-[#5b5f6e]">From</span>
          <span className="text-[22px] font-semibold tabular-nums text-[#1b2a52]">{c.ft ? money(e.cost) : '$0'}</span>
        </span>
        <span className="text-[13px] tabular-nums text-[#8f94a1]">${rate}/ft²</span>
      </span>
    </div>
  )
}

/** the fourth card: every way added up */
function TotalCard({ b }: { b: B }) {
  const items = b.items
  const added = items.reduce((s, i) => s + i.ft, 0)
  const area = items.filter((i) => kindOf(i.kind).addsArea).reduce((s, i) => s + i.ft, 0)
  const cost = items.reduce((s, i) => s + i.cost, 0)
  const value = items.reduce((s, i) => s + i.value, 0)
  const row = 'flex items-baseline justify-between gap-3 text-[14px]'
  return (
    <div className="flex flex-col rounded-[20px] bg-[#f3f5f9] p-5">
      <span className="text-[16px] font-semibold text-[#1b2a52]">Your total</span>
      <span className="mt-4 text-[13px] text-[#5b5f6e]">Added living space</span>
      <span className="text-[28px] font-light leading-9 tracking-[-0.01em] tabular-nums text-[var(--ink)]">+{ft(added)}</span>
      <span className="text-[13px] tabular-nums text-[#5b5f6e]">
        {ft(NOW_FT)} → {ft(NOW_FT + added)}
      </span>
      {/* the share of the zoning limit that building outward and upward use */}
      <span className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e3e7ef]">
        <span className="block h-full rounded-full bg-[#1b2a52] transition-[width] duration-500" style={{ width: `${Math.min(100, (area / ROOM_LEFT) * 100)}%` }} />
      </span>
      <span className="mt-1.5 text-[12px] tabular-nums text-[#8f94a1]">
        {area.toLocaleString('en-US')} of {ft(ROOM_LEFT)} zoning limit used
      </span>
      <span className="mt-4 flex flex-col gap-1.5 border-t border-[#e3e7ef] pt-4">
        <span className={row}>
          <span className="text-[#5b5f6e]">Build cost</span>
          <span className="font-semibold tabular-nums text-[#1b2a52]">{money(cost)}</span>
        </span>
        <span className={row}>
          <span className="text-[#5b5f6e]">Added value</span>
          <span className="font-semibold tabular-nums text-[#1b2a52]">{signed(value)}</span>
        </span>
        <span className={row}>
          <span className="font-medium text-[#1b2a52]">Net gain</span>
          <span className="text-[18px] font-semibold tabular-nums text-[var(--green)]">{signed(value - cost)}</span>
        </span>
      </span>
      <span className="min-h-5 flex-1" />
      <a
        href="#equity"
        className={cn('flex h-11 items-center justify-center gap-1.5 rounded-[12px] text-[14px] font-medium transition-colors', items.length ? 'bg-[#1b2a52] text-white hover:bg-[#2a3c6b]' : 'pointer-events-none bg-[#c9d0dc] text-white')}
      >
        See your finances <ArrowDown className="size-4" />
      </a>
    </div>
  )
}

export function ExpansionPlanner({ aside }: { aside?: ReactNode }) {
  const b = useBuilder()
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 @min-[560px]:grid-cols-2 @min-[960px]:grid-cols-4">
        {KINDS.map((k) => (
          <WayCard key={k.k} b={b} k={k.k} />
        ))}
        <TotalCard b={b} />
      </div>
      <p className="text-[13px] leading-5 text-[#8f94a1]">Sample sizes and starting costs. Your home’s layout, structure and local rules determine what’s possible. Set a size to zero to leave a way out.</p>
      {aside}
    </div>
  )
}
