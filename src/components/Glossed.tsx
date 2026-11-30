import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import { content } from '../content/load'
import type { GlossaryEntry } from '../content/schema'
import { splitTerms } from '../engine/terms'

const byTerm = new Map(content.glossary.map((g) => [g.term, g]))
const words = new Map(
  content.glossary.flatMap((g) => [g.term, ...(g.aliases ?? [])].map((w) => [w, g.term] as const)),
)

/** 글 속 용어에 점선 밑줄을 긋고, 누르면 짧은 설명을 띄운다 */
export default function Glossed({ text }: { text: string }) {
  const [open, setOpen] = useState<GlossaryEntry>()
  return (
    <>
      {splitTerms(text, words).map((p, i) =>
        typeof p === 'string' ? (
          p
        ) : (
          <button
            key={i}
            type="button"
            onClick={() => setOpen(byTerm.get(p.term))}
            className="underline decoration-zinc-400 decoration-dotted underline-offset-4"
          >
            {p.text}
          </button>
        ),
      )}
      {open && <TermSheet entry={open} onClose={() => setOpen(undefined)} />}
    </>
  )
}

function TermSheet({ entry, onClose }: { entry: GlossaryEntry; onClose: () => void }) {
  // 글 중간(버튼·목록 안)에서 열려도 화면 맨 위에 뜨게 body 에 붙인다
  return createPortal(
    <div className="fixed inset-0 z-30 flex items-end bg-black/60" onClick={onClose}>
      <div
        role="dialog"
        aria-label={`용어: ${entry.term}`}
        onClick={(e) => e.stopPropagation()}
        className="mx-auto w-full max-w-3xl space-y-3 rounded-t-2xl bg-zinc-800 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        <h2 className="text-xl font-bold text-amber-400">{entry.term}</h2>
        <p className="text-lg">{entry.short}</p>
        {entry.detail && <p className="text-zinc-300">{entry.detail}</p>}
        <div className="flex gap-2">
          <Link
            to="/glossary"
            onClick={onClose}
            className="flex min-h-12 flex-1 items-center justify-center rounded-xl bg-zinc-700"
          >
            용어 사전
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 flex-1 rounded-xl bg-amber-500 font-bold text-zinc-950"
          >
            닫기
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
