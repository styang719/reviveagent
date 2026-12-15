import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CompsMap } from '@/components/property/MapPhotos'
import { CompTile } from '@/components/report/CompTile'
import { COMPS, HOME } from '@/data/reportHome'
import { cn } from '@/lib/utils'
import { ReportHeader } from '@/components/report/ReportHeader'

// All of the report's comps: the map large, and every sale as a card, grouped into as-is comps (homes in
// similar condition, which set today's value) and ARV comps (updated homes, which set the value after work).

type Filter = 'all' | 'asis' | 'arv'
const GROUPS = [
  { k: 'asis' as const, title: 'As-is comps', dot: 'bg-[#8f94a1]', note: 'Homes in similar condition. They set your home’s value today.' },
  { k: 'arv' as const, title: 'ARV comps', dot: 'bg-[var(--green)]', note: 'Updated homes. They set what your home could be worth after the work (after-repair value).' },
]

export default function ReportComps() {
  const [filter, setFilter] = useState<Filter>('all')
  const shown = COMPS.filter((c) => filter === 'all' || c.kind === filter)
  const count = (k: Filter) => (k === 'all' ? COMPS.length : COMPS.filter((c) => c.kind === k).length)

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-white print:block print:h-auto print:overflow-visible font-sans text-[var(--ink)]">
      <ReportHeader />
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto px-4 print:overflow-visible pb-6 pt-4 sm:px-10 lg:pb-10 lg:pt-6">
        <div className="mx-auto flex max-w-[1980px] flex-col gap-6">
          <Link to="/report" className="flex items-center gap-1.5 self-start text-[14px] font-medium text-[var(--blue)] hover:underline">
            <ArrowLeft className="size-4" /> Back to report
          </Link>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h1 className="text-[28px] font-medium leading-10">Comparable homes</h1>
              <p className="text-[14px] leading-5 text-[#5b5f6e]">
                {COMPS.length} homes sold near {HOME.address} in the last 4 months.
              </p>
            </div>
            <div role="tablist" className="flex rounded-full border border-[var(--line)] bg-white p-0.5">
              {(['all', 'asis', 'arv'] as const).map((k) => (
                <button
                  key={k}
                  role="tab"
                  aria-selected={filter === k}
                  onClick={() => setFilter(k)}
                  className={cn('rounded-full px-4 py-1.5 text-[14px] font-medium transition-colors', filter === k ? 'bg-[var(--navy)] text-white' : 'text-[var(--ink)] hover:bg-[var(--line-soft)]')}
                >
                  {k === 'all' ? 'All' : k === 'asis' ? 'As-is' : 'ARV'} ({count(k)})
                </button>
              ))}
            </div>
          </div>
          <CompsMap key={filter} home={HOME} comps={shown} className="h-[min(560px,60vh)] min-h-[360px]" />
          {GROUPS.filter((g) => filter === 'all' || filter === g.k).map((g) => (
            <section key={g.k} className="flex flex-col gap-3.5 pt-2">
              <div className="flex flex-col gap-1">
                <h2 className="flex items-center gap-2 text-[22px] font-medium leading-8">
                  <span className={cn('size-3 rounded-full', g.dot)} /> {g.title}
                </h2>
                <p className="text-[14px] leading-5 text-[#5b5f6e]">{g.note}</p>
              </div>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-3">
                {COMPS.filter((c) => c.kind === g.k).map((c) => (
                  <CompTile key={c.address} c={c} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
    </div>
  )
}
