import { ArrowRight, MapPin } from 'lucide-react'
import case1 from '@/assets/cases/case-1.jpg'
import case2 from '@/assets/cases/case-2.jpg'
import case3 from '@/assets/cases/case-3.jpg'
import kitchen from '@/assets/report/kitchen.jpg'
import aduBelmont from '@/assets/projects/adu-belmont.webp'
import aduFarmHills from '@/assets/projects/adu-farmhills.webp'
import splitBeresford from '@/assets/projects/split-beresford.webp'
import { cn } from '@/lib/utils'

// Recent projects near the home, as short case studies: what was done, how long it took and what it was worth.
// Sample data for the prototype.

type Project = {
  photo: string
  area: string
  miles: number
  title: string
  status: string
  figures: { label: string; value: string; teal?: boolean }[]
  /** the photo is an aerial of the lot, with its lot line and the new build drawn on */
  map?: 'adu' | 'split'
}

const RENO_1: Project = {
  photo: case2,
  area: 'White Oaks, San Carlos',
  miles: 0.4,
  title: 'Renovated to sell',
  status: 'Sold Aug 2026',
  figures: [
    { label: 'Before', value: '$3.40M' },
    { label: 'Sold for', value: '$4.05M' },
    { label: 'Added', value: '+$650K', teal: true },
  ],
}
const RENO_2: Project = {
  photo: case1,
  area: 'Devonshire, San Carlos',
  miles: 0.9,
  title: 'Renovated to sell',
  status: 'Sold Oct 2026',
  figures: [
    { label: 'Before', value: '$2.95M' },
    { label: 'Sold for', value: '$3.62M' },
    { label: 'Added', value: '+$670K', teal: true },
  ],
}
const ADU_1: Project = {
  photo: case3,
  area: 'Belmont',
  miles: 1.6,
  title: 'Added an ADU',
  status: 'Finished Jun 2026',
  figures: [
    { label: 'Value added', value: '+$410K', teal: true },
    { label: 'Rents for', value: '$3,400/mo' },
  ],
}

// version B's tabs show only the projects like the tab's own: renovations, or ADUs and lot splits
const RENO_3: Project = {
  photo: kitchen,
  area: 'Brittan Heights, San Carlos',
  miles: 1.1,
  title: 'Kitchen and bath refresh',
  status: 'Sold May 2026',
  figures: [
    { label: 'Before', value: '$2.60M' },
    { label: 'Sold for', value: '$2.98M' },
    { label: 'Added', value: '+$380K', teal: true },
  ],
}
const ADU_2: Project = {
  photo: aduFarmHills,
  map: 'adu',
  area: 'Farm Hills, Redwood City',
  miles: 2.1,
  title: 'Built a backyard ADU',
  status: 'Finished Mar 2026',
  figures: [
    { label: 'Value added', value: '+$365K', teal: true },
    { label: 'Rents for', value: '$3,100/mo' },
  ],
}
const SPLIT: Project = {
  photo: splitBeresford,
  map: 'split',
  area: 'Beresford, San Mateo',
  miles: 2.8,
  title: 'Split the lot',
  status: 'Sold Sep 2026',
  figures: [
    { label: 'New lot sold for', value: '$1.45M', teal: true },
    { label: 'Kept', value: 'Original home' },
  ],
}

const ADU_1_MAP: Project = { ...ADU_1, photo: aduBelmont, map: 'adu' }

const SETS = { all: [RENO_1, RENO_2, ADU_1], home: [RENO_1, RENO_2, RENO_3], land: [ADU_1_MAP, ADU_2, SPLIT] }

function ProjectCard({ p }: { p: Project }) {
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-[#e3e7ef] bg-white">
      <div className="relative aspect-[3/2] overflow-hidden bg-[#f3f5f9]">
        <img src={p.photo} alt={`${p.title} in ${p.area}`} className="size-full object-cover" loading="lazy" />
        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[12px] font-medium text-[#1b2a52] shadow-sm">{p.status}</span>
        {p.map && (
          // what the drawing on the aerial means
          <span className="absolute bottom-3 left-3 flex items-center gap-3 rounded-full bg-[#111827]/70 px-3 py-1 text-[12px] font-medium text-white backdrop-blur">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-[3px] border-2 border-[#ffd24d]" /> Lot line
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-[3px] bg-[#058071] ring-1 ring-white" /> {p.map === 'adu' ? 'New ADU' : 'New home'}
            </span>
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex flex-col gap-1">
          <span className="flex items-center gap-1 text-[13px] text-[#5b5f6e]">
            <MapPin className="size-3.5 text-[#8f94a1]" /> {p.area} · {p.miles} mi away
          </span>
          <h3 className="text-[16px] font-semibold leading-6 text-[#1b2a52]">{p.title}</h3>
        </div>
        <dl className={cn('mt-auto grid gap-2 rounded-xl bg-[#f6f8fc] p-3', p.figures.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
          {p.figures.map((f) => (
            <div key={f.label} className="flex flex-col gap-0.5">
              <dt className="text-[12px] text-[#8f94a1]">{f.label}</dt>
              <dd className={cn('text-[15px] font-semibold tabular-nums', f.teal ? 'text-[var(--green)]' : 'text-[#1b2a52]')}>{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </article>
  )
}

export function ProjectsNearYou({ only = 'all' }: { only?: 'all' | 'home' | 'land' }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-[22px] font-medium leading-8">Revive projects near you</h2>
          <p className="text-[14px] leading-5 text-[#5b5f6e]">{only === 'land' ? 'Explore nearby lots where we’ve added a home or split the land, and the value it created.' : 'Explore nearby homes we’ve transformed and the value we’ve helped create.'}</p>
        </div>
        {/* placeholder: point at the real case studies page */}
        <a
          href="https://revive.realestate/"
          target="_blank"
          rel="noreferrer"
          className="group flex items-center gap-1.5 rounded-lg border border-[#d5dae3] px-3.5 py-2 text-[14px] font-medium text-[#1b2a52] transition-colors hover:border-[#b6bdca] hover:bg-[#f7f8fb]"
        >
          See all case studies <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </a>
      </div>
      <div className="grid grid-cols-1 gap-4 @min-[640px]:grid-cols-2 @min-[960px]:grid-cols-3">
        {SETS[only].map((p) => (
          <ProjectCard key={p.area} p={p} />
        ))}
      </div>
    </div>
  )
}
