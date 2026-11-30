import { useState } from 'react'
import { content } from '../content/load'
import { matches } from '../engine/search'

export default function Glossary() {
  const [q, setQ] = useState('')
  const found = content.glossary.filter((g) => matches(q, [g.term, ...(g.aliases ?? [])]))
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">용어 사전</h1>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="용어 찾기 (예: ㄱㅇ)"
        aria-label="용어 찾기"
        className="block min-h-12 w-full rounded-lg bg-zinc-800 px-3 text-lg"
      />
      <dl className="space-y-2">
        {found.map((g) => (
          <div key={g.term} className="rounded-xl bg-zinc-900 p-4">
            <dt className="text-lg font-bold text-amber-400">
              {g.term}
              {g.aliases && (
                <span className="ml-2 text-sm font-normal text-zinc-500">
                  {g.aliases.join(', ')}
                </span>
              )}
            </dt>
            <dd className="text-zinc-200">{g.short}</dd>
            {g.detail && <dd className="mt-1 text-zinc-400">{g.detail}</dd>}
          </div>
        ))}
      </dl>
      {found.length === 0 && <p className="text-zinc-400">찾는 용어가 없어요.</p>}
    </section>
  )
}
