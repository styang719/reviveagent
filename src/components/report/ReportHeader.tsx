import { Check, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import logo from '@/assets/revive-wordmark-navy.svg'

/** The standalone report's top bar: the Revive logo on the left, Share on the right (copies the link). */
export function ReportHeader() {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  useEffect(() => {
    if (state === 'idle') return
    const t = setTimeout(() => setState('idle'), 2200)
    return () => clearTimeout(t)
  }, [state])
  const share = () => {
    if (!navigator.clipboard) return setState('failed')
    navigator.clipboard.writeText(window.location.href).then(
      () => setState('copied'),
      () => setState('failed'),
    )
  }
  return (
    <header className="px-4 pt-5 sm:px-10 lg:pt-6">
      <div className="mx-auto flex max-w-[1980px] items-center justify-between gap-4">
        <Link to="/report" aria-label="Revive" className="shrink-0">
          <img src={logo} alt="Revive" className="h-7 w-auto" />
        </Link>
        <div className="relative">
          <button
            onClick={share}
            className="flex h-9 items-center gap-2 rounded-lg border border-[#b6b9c3] bg-white px-3.5 text-[14px] font-medium text-[var(--ink)] transition-colors hover:bg-[var(--line-soft)]"
          >
            {state === 'copied' ? <Check className="size-4 text-[var(--green)]" /> : <Share2 className="size-4" />}
            {state === 'copied' ? 'Link copied' : 'Share'}
          </button>
          {state === 'failed' && (
            <p role="status" className="absolute right-0 top-11 z-50 w-[260px] rounded-lg bg-[var(--ink)] px-3 py-2 text-[12px] text-white shadow-lg">
              Couldn’t copy the link here. Copy it from your browser’s address bar.
            </p>
          )}
        </div>
      </div>
    </header>
  )
}
