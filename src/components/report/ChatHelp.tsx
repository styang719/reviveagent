import { ArrowUp, CalendarClock, X } from 'lucide-react'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import avatar from '@/assets/avatar-michelle.jpg'
import { cn } from '@/lib/utils'

// Ask your agent: a small card in the corner, with the agent's photo, asks a common question, changing every 20 seconds, and
// opens a chat that answers it. The answers are written ahead of time for the prototype; anything else is
// handed to an advisor.

const QA = [
  {
    q: 'Can I access cash upfront?',
    a: 'Yes. You can take cash out at the start of the project, or defer all costs until the work is done or the home sells. Your advisor will walk you through both.',
  },
  {
    q: 'Do I pay anything before the work starts?',
    a: 'No. There is no upfront cost. You can pay once the work is done, or from the sale if you sell.',
  },
  {
    q: 'How long does a renovation take?',
    a: 'Most projects like this one take 3 to 4 months from plan to finish. An ADU usually takes 4 to 6 months, including permits.',
  },
  {
    q: 'Can I build an ADU on my lot?',
    a: 'Your 10,350 ft² lot is eligible for an ADU of up to 1,200 ft² under state rules. A local review confirms the final details.',
  },
  {
    q: 'Who does the work?',
    a: 'Licensed, vetted contractors, managed by our in-house team. You get one point of contact from start to finish.',
  },
  {
    q: 'How is my home’s value estimated?',
    a: 'From recent sales of similar homes nearby, checked against 6 online sources. Your advisor can go through the numbers with you.',
  },
]
const ROTATE_MS = 20_000

type Msg = { from: 'bot' | 'me'; text: string; cta?: boolean }

/** `desktopTeaser` false hides the floating question on large screens, where the agent card opens the chat. */
export function ChatHelp({ desktopTeaser = true }: { desktopTeaser?: boolean }) {
  const [shown, setShown] = useState(false)
  const [open, setOpen] = useState(false)
  const [i, setI] = useState(0)
  const [msgs, setMsgs] = useState<Msg[]>([{ from: 'bot', text: 'Hi, I’m Michelle. Ask me anything about your home, this report or how the work gets done.' }])
  const [typing, setTyping] = useState(false)
  const [draft, setDraft] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)

  // slide in shortly after the page opens; "Explore opportunity" buttons elsewhere open the chat
  useEffect(() => {
    const t = setTimeout(() => setShown(true), 1500)
    const openChat = () => (setShown(true), setOpen(true))
    window.addEventListener('revive:help', openChat)
    return () => (clearTimeout(t), window.removeEventListener('revive:help', openChat))
  }, [])

  // a different question every 20 seconds while the chat is closed
  useEffect(() => {
    if (open) return
    const t = setInterval(() => setI((n) => (n + 1) % QA.length), ROTATE_MS)
    return () => clearInterval(t)
  }, [open])

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' })
  }, [msgs, typing])

  const ask = (text: string) => {
    const q = text.trim()
    if (!q || typing) return
    setMsgs((m) => [...m, { from: 'me', text: q }])
    setTyping(true)
    const hit = QA.find((x) => x.q.toLowerCase() === q.toLowerCase())
    window.setTimeout(() => {
      setTyping(false)
      setMsgs((m) => [
        ...m,
        hit
          ? { from: 'bot', text: hit.a }
          : { from: 'bot', text: 'Good question. Let me look into that for your home and get back to you. Want to set up a quick call?', cta: true },
      ])
    }, 900)
  }

  const asked = new Set(msgs.filter((m) => m.from === 'me').map((m) => m.text))
  const suggestions = QA.filter((x) => !asked.has(x.q)).slice(0, 3)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    ask(draft)
    setDraft('')
  }

  return (
    <div className="fixed bottom-4 right-4 z-[1500] flex flex-col items-end gap-3 sm:bottom-10 sm:right-10">
      {open && (
        <div
          role="dialog"
          aria-label="Chat with your agent"
          className="rp-pop flex h-[min(560px,calc(100dvh-120px))] w-[min(380px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl bg-white shadow-[0_16px_48px_rgba(16,24,40,0.18)]"
        >
          <div className="flex items-center gap-3 border-b border-[#eef0f4] px-4 py-3">
            <Avatar />
            <div className="flex flex-1 flex-col">
              <span className="text-[15px] font-semibold text-[#1b2a52]">Michelle Phillips</span>
              <span className="text-[12px] text-[#5b5f6e]">Real estate expert</span>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close chat" className="grid size-8 place-items-center rounded-full text-[#5b5f6e] hover:bg-[#f3f5f9]">
              <X className="size-4" />
            </button>
          </div>

          <div ref={list} className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4" aria-live="polite">
            {msgs.map((m, k) => (
              <div key={k} className={cn('flex flex-col gap-2', m.from === 'me' ? 'items-end' : 'items-start')}>
                <p
                  className={cn(
                    'max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[14px] leading-5',
                    m.from === 'me' ? 'rounded-br-md bg-[#1b2a52] text-white' : 'rounded-bl-md bg-[#f3f5f9] text-[#1b2a52]',
                  )}
                >
                  {m.text}
                </p>
                {m.cta && (
                  <button className="flex h-9 items-center gap-1.5 rounded-lg bg-[#1b2a52] px-3.5 text-[13px] font-medium text-white hover:bg-[#25376a]">
                    <CalendarClock className="size-4" /> Book a call with Michelle
                  </button>
                )}
              </div>
            ))}
            {typing && (
              <div className="flex w-fit gap-1 rounded-2xl rounded-bl-md bg-[#f3f5f9] px-3.5 py-3" aria-label="Typing">
                {[0, 1, 2].map((d) => (
                  <span key={d} className="size-1.5 animate-bounce rounded-full bg-[#8f94a1]" style={{ animationDelay: `${d * 120}ms` }} />
                ))}
              </div>
            )}
          </div>

          {suggestions.length > 0 && (
            <div className="flex flex-wrap gap-1.5 px-4 pb-3">
              {suggestions.map((s) => (
                <button
                  key={s.q}
                  onClick={() => ask(s.q)}
                  className="rounded-full border border-[#d5dae3] bg-white px-3 py-1.5 text-[13px] text-[#1b2a52] transition-colors hover:bg-[#f3f5f9]"
                >
                  {s.q}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={submit} className="flex items-center gap-2 border-t border-[#eef0f4] px-3 py-3">
            <input
              ref={input}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask a question"
              aria-label="Ask a question"
              className="h-10 min-w-0 flex-1 rounded-xl bg-[#f3f5f9] px-3.5 text-[14px] outline-none placeholder:text-[#8f94a1] focus:ring-2 focus:ring-[var(--blue)]/20"
            />
            <button
              type="submit"
              aria-label="Send"
              disabled={!draft.trim()}
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#1b2a52] text-white transition-opacity disabled:opacity-30"
            >
              <ArrowUp className="size-4" />
            </button>
          </form>
        </div>
      )}

      {!open && (
        <button
          onClick={() => {
            setOpen(true)
            ask(QA[i].q)
          }}
          className={cn(
            'flex max-w-[calc(100vw-32px)] items-center gap-3 rounded-2xl bg-white py-2.5 pl-2.5 pr-4 text-left shadow-[0_12px_32px_rgba(16,24,40,0.16)] ring-1 ring-[#e3e7ef] transition-all duration-[600ms] ease-out hover:shadow-[0_14px_36px_rgba(16,24,40,0.22)]',
            shown ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0',
            // short screens keep it: the agent card steps aside there once the reader scrolls
            !desktopTeaser && 'lg:hidden lg:[@media(max-height:819px)]:flex',
          )}
        >
          <Avatar />
          <span className="flex min-w-0 flex-col">
            <span className="text-[12px] text-[#8f94a1]">Ask me about your home</span>
            {/* keyed so each new question fades in */}
            <span key={i} className="rp-fade truncate text-[14px] font-medium text-[#1b2a52] sm:max-w-[260px]">
              {QA[i].q}
            </span>
          </span>
        </button>
      )}
    </div>
  )
}

function Avatar() {
  return (
    <span className="relative shrink-0">
      <img src={avatar} alt="Michelle Phillips" className="size-10 rounded-full bg-[#f0f0fb] object-cover object-top" />
      <span className="absolute bottom-0 right-0 size-2.5 rounded-full bg-[#22c55e] ring-2 ring-white" aria-hidden />
    </span>
  )
}
