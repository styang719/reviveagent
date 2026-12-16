import { ArrowLeft, Check, ChevronDown, Download, Link2, Share2, UserPlus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import logo from '@/assets/revive-wordmark-navy.svg'

type Note = { kind: 'ok' | 'warn'; text: string } | null
type View = 'menu' | 'invite'

/** The standalone report's top bar: the Revive logo on the left, a Share menu on the right
 *  (copy link · download report · invite). */
/** `dark` gives the button a white pill look, for a dark top bar. */
export function ShareMenu({ dark }: { dark?: boolean } = {}) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<View>('menu')
  const [email, setEmail] = useState('')
  const [note, setNote] = useState<Note>(null)
  const box = useRef<HTMLDivElement>(null)

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => setNote(null), note.kind === 'warn' ? 3600 : 2400)
    return () => clearTimeout(t)
  }, [note])

  const toggle = () => {
    setView('menu')
    setOpen((o) => !o)
  }
  const copy = () => {
    setOpen(false)
    if (!navigator.clipboard) return setNote({ kind: 'warn', text: 'Couldn’t copy here. Copy the link from your browser’s address bar.' })
    navigator.clipboard.writeText(window.location.href).then(
      () => setNote({ kind: 'ok', text: 'Link copied' }),
      () => setNote({ kind: 'warn', text: 'Couldn’t copy here. Copy the link from your browser’s address bar.' }),
    )
  }
  const download = () => {
    setOpen(false)
    setNote({ kind: 'ok', text: 'Preparing your PDF…' })
    // Let the menu close before the print dialog opens (choose “Save as PDF”).
    setTimeout(() => window.print(), 300)
  }
  const invite = (e: React.FormEvent) => {
    e.preventDefault()
    setOpen(false)
    setNote({ kind: 'ok', text: `Invite sent to ${email.trim()}` })
    setEmail('')
  }
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())

  return (
    <div ref={box} className="relative print:hidden">
          <button
            onClick={toggle}
            aria-haspopup="menu"
            aria-expanded={open}
            className={
              dark
                ? 'flex h-9 items-center gap-2 rounded-full bg-white pl-3.5 pr-2.5 text-[14px] font-medium text-[#1b2a52] transition-colors hover:bg-[#e8ecf5]'
                : 'flex h-9 items-center gap-2 rounded-lg border border-[#b6b9c3] bg-white pl-3.5 pr-2.5 text-[14px] font-medium text-[var(--ink)] transition-colors hover:bg-[var(--line-soft)]'
            }
          >
            <Share2 className="size-4" />
            Share
            <ChevronDown className={`size-4 text-[#8f94a1] transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>

          {open && (
            <div role="menu" className="rp-menu absolute right-0 top-11 z-[1100] w-[288px] overflow-hidden rounded-xl border border-[#e1e7f5] bg-white p-1.5 shadow-[0_12px_32px_-8px_#1b1f4f33]">
              {view === 'menu' ? (
                <>
                  <MenuItem icon={<Link2 className="size-[18px]" />} title="Copy link" sub="Anyone with the link can view" onClick={copy} />
                  <MenuItem icon={<Download className="size-[18px]" />} title="Download report" sub="Save a PDF copy" onClick={download} />
                  <div className="mx-2 my-1 h-px bg-[#eef0f4]" />
                  <MenuItem icon={<UserPlus className="size-[18px]" />} title="Invite" sub="Send the report by email" onClick={() => setView('invite')} />
                </>
              ) : (
                <form onSubmit={invite} className="flex flex-col gap-3 p-2">
                  <button type="button" onClick={() => setView('menu')} className="flex items-center gap-1.5 self-start text-[13px] font-medium text-[#5b5f6e] hover:text-[var(--ink)]">
                    <ArrowLeft className="size-4" /> Invite
                  </button>
                  <label className="flex flex-col gap-1.5 text-[13px] text-[#5b5f6e]">
                    Email address
                    <input
                      autoFocus
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@email.com"
                      className="h-10 rounded-lg border border-[#d8dadf] px-3 text-[15px] text-[var(--ink)] outline-none transition-colors placeholder:text-[#b6b9c3] focus:border-[#3e62b6]"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={!validEmail}
                    className="h-10 rounded-lg bg-[#1b2a52] text-[14px] font-medium text-white transition-opacity disabled:opacity-40"
                  >
                    Send invite
                  </button>
                </form>
              )}
            </div>
          )}

          {note && (
            <p role="status" className={`rp-menu absolute right-0 top-11 z-[1100] flex w-max max-w-[280px] items-center gap-2 rounded-lg bg-[var(--ink)] px-3 py-2 text-[13px] text-white shadow-lg ${open ? 'hidden' : ''}`}>
              {note.kind === 'ok' && <Check className="size-4 shrink-0 text-[#5fd3c3]" />}
              {note.text}
            </p>
          )}
    </div>
  )
}

export function ReportLogo() {
  return (
    <Link to="/report" aria-label="Revive" className="shrink-0 self-start">
      <img src={logo} alt="Revive" className="h-8 w-auto lg:h-9" />
    </Link>
  )
}

/** Logo on the left, Share on the right, for pages that keep them in one top bar. */
export function ReportHeader({ className }: { className?: string }) {
  return (
    <header className={`relative z-[1100] shrink-0 bg-white px-4 py-4 sm:px-10 lg:py-5 print:hidden ${className ?? ''}`}>
      <div className="mx-auto flex max-w-[1980px] items-center justify-between gap-4">
        <ReportLogo />
        <ShareMenu />
      </div>
    </header>
  )
}

function MenuItem({ icon, title, sub, onClick }: { icon: React.ReactNode; title: string; sub: string; onClick: () => void }) {
  return (
    <button role="menuitem" onClick={onClick} className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors hover:bg-[#f4f6fb]">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#eef2fb] text-[#3e62b6]">{icon}</span>
      <span className="flex flex-col">
        <span className="text-[14px] font-medium leading-5 text-[var(--ink)]">{title}</span>
        <span className="text-[12px] leading-[18px] text-[#8f94a1]">{sub}</span>
      </span>
    </button>
  )
}
