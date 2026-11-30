import { useState } from 'react'
import { Link, useParams } from 'react-router'
import Glossed from '../components/Glossed'
import { HotspotPhoto } from '../components/PhotoSpots'
import { content } from '../content/load'
import type { Tree } from '../content/schema'
import { matches } from '../engine/search'
import { back, choose, current, start } from '../engine/tree'
import { addRecord, getSetting } from '../store'

const categories = [
  { id: 'quality', name: '소리 품질' },
  { id: 'equipment', name: '장비' },
  { id: 'broadcast', name: '송출·녹음' },
] as const

const row = 'flex min-h-14 items-center rounded-xl bg-zinc-900 px-4 text-lg'

export default function Trouble() {
  const { id } = useParams()
  const tree = content.troubles.find((t) => t.id === id)
  return tree ? <Stepper key={tree.id} tree={tree} /> : <List />
}

function List() {
  const [q, setQ] = useState('')
  const found = content.troubles.filter((t) => matches(q, [t.title, ...(t.aliases ?? [])]))
  const urgent = found.filter((t) => t.category === 'urgent')

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">문제 해결</h1>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="증상 찾기 (예: ㅎㅇㄹ)"
        aria-label="증상 찾기"
        className="block min-h-12 w-full rounded-lg bg-zinc-800 px-3 text-lg"
      />
      {urgent.map((t) => (
        <Link
          key={t.id}
          to={`/trouble/${t.id}`}
          className="flex min-h-20 items-center rounded-2xl bg-red-600 px-4 text-xl font-bold text-white"
        >
          {t.title}
        </Link>
      ))}
      {categories.map((c) => {
        const list = found.filter((t) => t.category === c.id)
        return (
          list.length > 0 && (
            <div key={c.id} className="space-y-2">
              <h2 className="text-lg font-semibold text-zinc-300">{c.name}</h2>
              {list.map((t) => (
                <Link key={t.id} to={`/trouble/${t.id}`} className={row}>
                  {t.title}
                </Link>
              ))}
            </div>
          )
        )
      })}
      {found.length === 0 && (
        <p className="text-zinc-400">찾는 증상이 없어요. 다른 말로 찾아보세요.</p>
      )}
    </section>
  )
}

function Stepper({ tree }: { tree: Tree }) {
  const [state, setState] = useState(() => start(tree))
  const node = current(tree, state)
  const label = (id: string) => {
    const n = tree.nodes[id]
    return n.ask ?? n.do!
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Link to="/trouble" className="flex min-h-12 items-center text-zinc-400">
          ‹ 증상 목록
        </Link>
        <button
          type="button"
          onClick={() => setState(start(tree))}
          className="min-h-12 rounded-lg px-3 text-zinc-400 active:bg-zinc-800"
        >
          처음부터
        </button>
      </div>
      <h1 className="text-2xl font-bold">{tree.title}</h1>

      {state.path.length > 1 && (
        <details className="rounded-xl bg-zinc-900 px-4 py-2 text-zinc-400">
          <summary className="min-h-10 content-center">
            지나온 단계 {state.path.length - 1}개
          </summary>
          <ol className="list-decimal space-y-1 py-2 pl-5">
            {state.path.slice(0, -1).map((id) => (
              <li key={id}>{label(id)}</li>
            ))}
          </ol>
        </details>
      )}

      {state.result ? (
        <div
          role="status"
          className={`rounded-2xl p-5 text-xl font-bold ${
            state.result === 'solved' ? 'bg-emerald-900' : 'bg-red-900'
          }`}
        >
          {state.result === 'solved' ? '해결됐어요. 수고하셨어요!' : content.site.leader.message}
          {state.result === 'call-leader' && getSetting('leaderNote') && (
            <p className="mt-2 text-lg font-normal whitespace-pre-line">
              {getSetting('leaderNote')}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-4 rounded-2xl bg-zinc-900 p-5">
          <p className="text-sm font-semibold text-amber-400">
            {node.ask ? '확인해 주세요' : '이렇게 해 보세요'}
          </p>
          <p className="text-xl leading-relaxed">
            <Glossed text={node.ask ?? node.do!} />
          </p>
          {node.photo && (
            <img src={import.meta.env.BASE_URL + node.photo} alt="" className="rounded-lg" />
          )}
          {node.hotspot && <HotspotPhoto key={node.hotspot} id={node.hotspot} />}
          <div className="space-y-2">
            {node.options.map((o, i) => (
              <button
                key={o.label}
                type="button"
                onClick={() => {
                  const next = choose(tree, state, i)
                  setState(next)
                  // 끝에 닿으면 증상·지나온 단계·결과를 자동으로 기록한다
                  if (next.result)
                    addRecord({
                      kind: 'trouble',
                      title: tree.title,
                      path: next.path.map(label),
                      result: next.result,
                    })
                }}
                className={`min-h-14 w-full rounded-xl px-4 text-lg font-semibold ${
                  o.end === 'solved' ? 'bg-emerald-700' : 'bg-zinc-700'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {state.path.length > 1 || state.result ? (
        <button
          type="button"
          onClick={() => setState(back(state))}
          className="min-h-12 w-full rounded-xl bg-zinc-800 text-lg"
        >
          ‹ 한 단계 뒤로
        </button>
      ) : null}
    </section>
  )
}
