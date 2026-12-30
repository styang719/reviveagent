import { ArrowDown, Check, ChevronRight, Plus, X } from 'lucide-react'
import { useContext, useState } from 'react'
import { ExpansionPlan, KINDS, NOW_FT, ROOMS, ROOM_LEFT, estimate, kindOf, totals, type Choice, type Finish, type Kind, type RoomKey } from '@/data/expansion'
import { cn } from '@/lib/utils'

// The expand page's calculator: pick a way to add space, shape it (where, what goes in it, how big, which finish),
// read what it costs and what it adds, then add it to the plan. The plan can hold several; Home finances below
// sells the home with all of them.

const money = (n: number) => (Math.abs(n) >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3).toLocaleString('en-US')}K`)
const ft = (n: number) => `${n.toLocaleString('en-US')} ft²`
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const MIN_FT = 100

/** a choice in the builder: a soft outlined button, light blue with a navy edge when chosen */
function Pill({ on, onClick, children, className }: { on: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'flex items-center gap-1.5 rounded-[12px] border px-3.5 py-2 text-left text-[14px] font-medium transition-colors',
        on ? 'border-[#1b2a52] bg-[#f0f3fa] text-[#1b2a52]' : 'border-[#d5dae3] bg-white text-[#3d4256] hover:border-[#1b2a52]',
        className,
      )}
    >
      {children}
    </button>
  )
}

function Field({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-[16px] font-semibold text-[#1b2a52]">{label}</span>
        {hint && <span className="text-[13px] text-[#8f94a1]">{hint}</span>}
      </span>
      {children}
    </div>
  )
}

/** the cap on size for a choice: the space itself, and for outward or upward what the zoning still allows */
function capFor(kind: Kind, sub: string, used: number) {
  const info = kindOf(kind)
  const s = info.subs.find((x) => x.k === sub) ?? info.subs[0]
  return info.addsArea ? Math.min(s.max, ROOM_LEFT - used) : s.max
}
const start = (kind: Kind, used: number): Choice => {
  const info = kindOf(kind)
  const sub = info.subs[0].k
  const want = info.start.reduce((s, r) => s + ROOMS[r].ft, 0)
  return { kind, sub, rooms: info.start, ft: clamp(want, MIN_FT, Math.max(MIN_FT, capFor(kind, sub, used))), finish: 'standard' }
}

export function ExpansionPlanner({ aside }: { aside?: React.ReactNode }) {
  const plan = useContext(ExpansionPlan)!
  const used = totals(plan.items).area
  const [c, setC] = useState<Choice>(() => start('out', used))
  // once added, the panel keeps showing what was added until the next change
  const [added, setAdded] = useState<{ size: number; e: ReturnType<typeof estimate>; from: number } | null>(null)
  const info = kindOf(c.kind)
  const cap = capFor(c.kind, c.sub, used)
  const full = cap < MIN_FT
  const size = clamp(c.ft, MIN_FT, Math.max(MIN_FT, cap))
  const live = { size, e: estimate({ ...c, ft: size }), from: NOW_FT + totals(plan.items).ft }
  const shown = added ?? live
  const e = shown.e
  const set = (p: Partial<Choice>) => {
    setAdded(null)
    setC((o) => ({ ...o, ...p }))
  }
  // picking rooms sizes the space to fit them; the slider can still change it
  const toggleRoom = (r: RoomKey) => {
    const rooms = c.rooms.includes(r) ? c.rooms.filter((x) => x !== r) : [...c.rooms, r]
    const want = rooms.reduce((s, x) => s + ROOMS[x].ft, 0)
    set({ rooms, ft: rooms.length ? clamp(want, MIN_FT, Math.max(MIN_FT, cap)) : c.ft })
  }
  const pick = (k: Kind) => {
    setAdded(null)
    setC(start(k, used))
  }
  const count = (k: Kind) => plan.items.filter((i) => i.kind === k).length

  return (
    <div className="flex flex-col gap-4">
      {/* step one: the three ways to add space, as photo cards */}
      <div role="radiogroup" aria-label="Ways to expand" className="grid grid-cols-1 gap-4 @min-[640px]:grid-cols-3">
        {KINDS.map((k) => {
          const on = c.kind === k.k
          const n = count(k.k)
          return (
            <button
              key={k.k}
              role="radio"
              aria-checked={on}
              onClick={() => pick(k.k)}
              className={cn('group flex flex-col gap-3 rounded-[20px] border bg-white p-2 pb-4 text-left transition-colors', on ? 'border-[#1b2a52]' : 'border-[#e3e7ef] hover:border-[#c9d0dc]')}
            >
              <span className="relative block aspect-[16/10] overflow-hidden rounded-[12px]">
                <img src={k.photo} alt="" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                {n > 0 && (
                  <span className="absolute left-2.5 top-2.5 flex items-center gap-1 rounded-full bg-white/70 py-1 pl-1.5 pr-2.5 text-[12px] font-semibold leading-4 text-[#1b2a52] ring-1 ring-inset ring-white/60 backdrop-blur-md backdrop-saturate-150">
                    <Check className="size-3.5 text-[var(--green)]" strokeWidth={2.5} /> {n === 1 ? 'In your plan' : `${n} in your plan`}
                  </span>
                )}
              </span>
              <span className="flex items-start justify-between gap-3 px-2">
                <span className="flex flex-col gap-0.5">
                  <span className="text-[16px] font-medium text-[#1b2a52]">{k.title}</span>
                  <span className="text-[14px] leading-5 text-[#5b5f6e]">{k.line}</span>
                </span>
                {on ? (
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-[#1b2a52] text-white">
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                ) : (
                  <ChevronRight className="mt-0.5 size-5 shrink-0 text-[#a3a8b4]" />
                )}
              </span>
            </button>
          )
        })}
      </div>

      {/* step two: shape it, with the estimate beside it */}
      <div className="grid grid-cols-1 overflow-hidden rounded-[20px] border border-[#e3e7ef] bg-white @min-[880px]:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-8 p-5 @min-[480px]:p-7">
          <span className="flex flex-col gap-1">
            <span className="text-[13px] font-medium text-[#8f94a1]">Customize</span>
            <span className="text-[20px] font-medium leading-7 text-[#1b2a52]">{info.title}</span>
          </span>

          <Field label={info.ask}>
            <div className={cn('grid grid-cols-1 gap-2', info.subs.length === 3 ? '@min-[560px]:grid-cols-3' : '@min-[480px]:grid-cols-2')}>
              {info.subs.map((s) => (
                <Pill key={s.k} on={c.sub === s.k} onClick={() => set({ sub: s.k, ft: s.k === 'full' ? capFor(c.kind, s.k, used) : info.addsArea ? c.ft : s.max })} className="flex-col items-start gap-0.5 py-2.5">
                  <span>{s.label}</span>
                  <span className="text-[13px] font-normal leading-[18px] text-[#5b5f6e]">{s.note}</span>
                </Pill>
              ))}
            </div>
          </Field>

          <Field label="What would you like to add?" hint="Pick one or more">
            <div className="flex flex-wrap gap-2">
              {info.rooms.map((r) => {
                const on = c.rooms.includes(r)
                return (
                  <Pill key={r} on={on} onClick={() => toggleRoom(r)}>
                    {on ? <Check className="size-4" strokeWidth={2.25} /> : <Plus className="size-4 text-[#8f94a1]" />}
                    {ROOMS[r].label}
                  </Pill>
                )
              })}
            </div>
          </Field>

          <Field label="Added floor area" hint={info.addsArea ? `${ft(Math.max(0, ROOM_LEFT - used))} left under zoning` : 'Inside the home, so it uses no extra floor area'}>
            <div className="flex flex-col gap-3">
              <span className="flex items-baseline gap-1">
                <span className="text-[32px] font-light leading-9 tracking-[-0.01em] tabular-nums text-[var(--ink)]">{size.toLocaleString('en-US')}</span>
                <span className="text-[16px]">ft²</span>
              </span>
              <input
                type="range"
                aria-label="Added floor area"
                min={MIN_FT}
                max={Math.max(MIN_FT, cap)}
                step={10}
                value={size}
                disabled={full}
                onChange={(ev) => set({ ft: Number(ev.target.value) })}
                className="h-1.5 w-full cursor-pointer accent-[#1b2a52] disabled:cursor-not-allowed"
              />
              <span className="flex justify-between text-[13px] tabular-nums text-[#8f94a1]">
                <span>{ft(MIN_FT)}</span>
                <span>{ft(Math.max(MIN_FT, cap))}</span>
              </span>
            </div>
          </Field>

          <Field label="Finish level">
            <div className="grid grid-cols-1 gap-2 @min-[480px]:grid-cols-2">
              {(
                [
                  ['standard', 'Standard', 'Quality builder-grade finishes'],
                  ['premium', 'Premium', 'Designer finishes, adds more value'],
                ] as [Finish, string, string][]
              ).map(([k, label, note]) => (
                <Pill key={k} on={c.finish === k} onClick={() => set({ finish: k })} className="flex-col items-start gap-0.5 py-2.5">
                  <span>{label}</span>
                  <span className="text-[13px] font-normal leading-[18px] text-[#5b5f6e]">{note}</span>
                </Pill>
              ))}
            </div>
          </Field>
        </div>

        {/* the estimate: what it costs, what it adds, and what that leaves */}
        <div className="flex flex-col gap-5 border-t border-[#e3e7ef] bg-[#f6f8fc] p-5 @min-[480px]:p-7 @min-[880px]:border-l @min-[880px]:border-t-0">
          <span className="text-[13px] font-medium text-[#8f94a1]">Estimate</span>
          {full && !added ? (
            <p className="text-[15px] leading-6 text-[#5b5f6e]">
              Your plan already uses all {ft(ROOM_LEFT)} the zoning allows. Convert a garage, attic or basement instead, or remove an idea from your plan.
            </p>
          ) : (
          <>
          <div className="flex flex-col gap-1">
            <span className="text-[14px] text-[#5b5f6e]">Est. net value gain</span>
            <span className={cn('text-[36px] font-semibold leading-[44px] tabular-nums', e.net >= 0 ? 'text-[var(--green)]' : 'text-[#b42318]')}>
              {e.net >= 0 ? '+' : '−'}
              {money(Math.abs(e.net))}
            </span>
            <span className="text-[14px] text-[#5b5f6e]">
              {e.cost > 0 ? `${(e.value / e.cost).toFixed(2)}× your build cost back in value` : ''}
            </span>
          </div>
          {/* cost and value as two bars on one scale */}
          <div className="flex flex-col gap-3">
            {(
              [
                ['Est. build cost', e.cost, '#1b2a52'],
                ['Est. added value', e.value, 'var(--green)'],
              ] as [string, number, string][]
            ).map(([label, v, color]) => (
              <div key={label} className="flex flex-col gap-1.5">
                <span className="flex items-baseline justify-between gap-3 text-[14px]">
                  <span className="text-[#5b5f6e]">{label}</span>
                  <span className="font-semibold tabular-nums text-[#1b2a52]">{money(v)}</span>
                </span>
                <span className="h-2 overflow-hidden rounded-full bg-white">
                  <span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${(v / Math.max(e.cost, e.value, 1)) * 100}%`, background: color }} />
                </span>
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-2 border-t border-[#e3e7ef] pt-4 text-[14px]">
            <span className="flex justify-between gap-3">
              <span className="text-[#5b5f6e]">Home size</span>
              <span className="font-medium tabular-nums text-[#1b2a52]">
                {ft(shown.from)} → {ft(shown.from + shown.size)}
              </span>
            </span>
            <span className="flex justify-between gap-3">
              <span className="text-[#5b5f6e]">Cost per ft²</span>
              <span className="font-medium tabular-nums text-[#1b2a52]">${Math.round(e.cost / shown.size).toLocaleString('en-US')}</span>
            </span>
          </div>
          </>
          )}
          <button
            onClick={() => {
              plan.add({ ...c, ft: size })
              setAdded(live)
            }}
            disabled={full || !!added}
            className={cn(
              'mt-auto flex h-12 items-center justify-center gap-2 rounded-[12px] text-[15px] font-medium transition-colors',
              added ? 'bg-[#e4f3f0] text-[#0b6b5f]' : 'bg-[#1b2a52] text-white hover:bg-[#2a3c6b] disabled:bg-[#c9d0dc]',
            )}
          >
            {added ? (
              <>
                <Check className="size-4" strokeWidth={2.5} /> Added to your plan
              </>
            ) : full ? (
              'No floor area left under zoning'
            ) : (
              <>
                <Plus className="size-4" strokeWidth={2.25} /> Add to plan
              </>
            )}
          </button>
          <p className="text-[12px] leading-[18px] text-[#8f94a1]">Estimated from building costs and larger homes that sold nearby. Final figures come with your design.</p>
        </div>
      </div>

      {/* the plan so far, with the help panel in the estimate's column */}
      <div className="grid grid-cols-1 gap-4 @min-[880px]:grid-cols-[minmax(0,1fr)_360px]">
        <PlanList />
        {aside}
      </div>
    </div>
  )
}

/** what is in the plan so far, with its totals and the share of the zoning's floor area it uses */
function PlanList() {
  const plan = useContext(ExpansionPlan)!
  const t = totals(plan.items)
  if (!plan.items.length)
    return (
      <div className="flex flex-col justify-center gap-3 rounded-[20px] border border-dashed border-[#d5dae3] px-6 py-8">
        <span className="flex flex-col gap-0.5">
          <span className="text-[16px] font-medium text-[#1b2a52]">Your expansion plan</span>
          <span className="text-[14px] text-[#5b5f6e]">Add one or more ideas above to see their combined cost, value and finances.</span>
        </span>
      </div>
    )
  return (
    <div className="flex flex-col rounded-[20px] border border-[#e3e7ef] bg-white">
      <div className="flex flex-wrap items-end justify-between gap-4 px-5 pb-4 pt-5 @min-[480px]:px-7">
        <span className="flex flex-col gap-0.5">
          <span className="text-[18px] font-medium text-[#1b2a52]">Your expansion plan</span>
          <span className="text-[14px] text-[#5b5f6e]">
            {plan.items.length} {plan.items.length === 1 ? 'idea' : 'ideas'} · {ft(t.ft)} added
          </span>
        </span>
        {/* how much of the zoning's allowance the plan uses */}
        <span className="flex w-full max-w-[280px] flex-col gap-1.5">
          <span className="flex justify-between text-[13px] text-[#5b5f6e]">
            <span>Floor area used</span>
            <span className="tabular-nums">
              {ft(t.area)} of {ft(ROOM_LEFT)}
            </span>
          </span>
          <span className="h-2 overflow-hidden rounded-full bg-[#eef1f6]">
            <span className="block h-full rounded-full bg-[#3e62b6] transition-[width] duration-500" style={{ width: `${Math.min(100, (t.area / ROOM_LEFT) * 100)}%` }} />
          </span>
        </span>
      </div>
      <ul className="flex flex-col">
        {plan.items.map((i) => {
          const info = kindOf(i.kind)
          const sub = info.subs.find((s) => s.k === i.sub)!
          return (
            <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-t border-[#e3e7ef] px-5 py-4 @min-[480px]:px-7 @min-[720px]:grid-cols-[minmax(0,1fr)_80px_72px_80px_32px]">
              <span className="flex min-w-0 flex-col">
                <span className="text-[15px] font-medium text-[#1b2a52]">
                  {info.title} · {sub.label}
                </span>
                <span className="truncate text-[13px] text-[#5b5f6e]">
                  {[i.rooms.map((r) => ROOMS[r].label).join(', '), i.finish === 'premium' ? 'Premium finish' : 'Standard finish'].filter(Boolean).join(' · ')}
                </span>
              </span>
              <span className="hidden text-right text-[14px] tabular-nums text-[#3d4256] @min-[720px]:block">{ft(i.ft)}</span>
              <span className="hidden text-right text-[14px] tabular-nums text-[#3d4256] @min-[720px]:block">{money(i.cost)}</span>
              <span className="hidden text-right text-[14px] font-medium tabular-nums text-[var(--green)] @min-[720px]:block">+{money(i.value)}</span>
              <button aria-label={`Remove ${info.title}`} onClick={() => plan.remove(i.id)} className="grid size-8 place-items-center rounded-full text-[#8f94a1] transition-colors hover:bg-[#f3f5f9] hover:text-[#1b2a52]">
                <X className="size-4" />
              </button>
              <span className="col-span-2 text-[13px] tabular-nums text-[#5b5f6e] @min-[720px]:hidden">
                {ft(i.ft)} · cost {money(i.cost)} · adds <span className="text-[var(--green)]">+{money(i.value)}</span>
              </span>
            </li>
          )
        })}
      </ul>
      <div className="grid grid-cols-2 gap-4 rounded-b-[20px] border-t border-[#e3e7ef] bg-[#f6f8fc] px-5 py-5 @min-[480px]:px-7 @min-[720px]:grid-cols-[repeat(3,minmax(0,1fr))_auto] @min-[720px]:items-end">
        {(
          [
            ['Total build cost', money(t.cost), 'text-[#1b2a52]'],
            ['Total added value', `+${money(t.value)}`, 'text-[var(--green)]'],
            ['Net value gain', `${t.net >= 0 ? '+' : '−'}${money(Math.abs(t.net))}`, t.net >= 0 ? 'text-[var(--green)]' : 'text-[#b42318]'],
          ] as [string, string, string][]
        ).map(([label, v, tone]) => (
          <span key={label} className="flex flex-col gap-0.5">
            <span className="text-[13px] text-[#5b5f6e]">{label}</span>
            <span className={cn('text-[22px] font-semibold tabular-nums', tone)}>{v}</span>
          </span>
        ))}
        <a href="#equity" className="group col-span-2 flex items-center gap-1.5 self-center text-[15px] font-medium text-[var(--blue)] @min-[720px]:col-span-1">
          See your finances <ArrowDown className="size-4 transition-transform group-hover:translate-y-0.5" />
        </a>
      </div>
    </div>
  )
}
