import { Link, useSearchParams } from 'react-router'
import EqCurve from '../components/EqCurve'
import Glossed from '../components/Glossed'
import { content } from '../content/load'
import { hz, toFilter, x32Guide } from '../engine/eq'

const { eqmap, channels, site } = content
const sources = [...new Set(eqmap.flatMap((e) => e.sources))]

const pick = 'flex min-h-14 items-center rounded-xl px-4 text-left text-lg'

function Principles() {
  return (
    <details open className="sticky top-14 z-[5] -mx-4 bg-zinc-950/95 px-4 py-2">
      <summary className="min-h-10 content-center font-semibold text-amber-400">EQ 원칙</summary>
      <ol className="list-decimal space-y-1 pl-5 text-zinc-300">
        <li>
          <Glossed text="EQ 전에 게인과 마이크 위치부터" />
        </li>
        <li>올리기보다 깎기 먼저</li>
        <li>한 번에 2–3dB만, 하나씩 바꾸고 전과 비교</li>
      </ol>
    </details>
  )
}

export default function EqMap() {
  const [params, setParams] = useSearchParams()
  const src = sources.find((s) => s === params.get('src'))
  const entry = src && eqmap.find((e) => e.id === params.get('sym') && e.sources.includes(src))
  const ch = channels.find((c) => String(c.ch) === params.get('ch'))
  const go = (p: Record<string, string>) => setParams(p)

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">EQ 지도</h1>
      <Principles />

      {!src ? (
        <>
          <h2 className="text-lg font-semibold text-zinc-300">어떤 소리인가요?</h2>
          <div className="grid grid-cols-2 gap-2">
            {sources.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => go({ src: s })}
                className={`${pick} justify-center bg-zinc-800 font-semibold`}
              >
                {s}
              </button>
            ))}
          </div>
        </>
      ) : !entry ? (
        <>
          <button type="button" onClick={() => go({})} className="min-h-12 text-zinc-400">
            ‹ 소리 다시 고르기
          </button>
          <h2 className="text-lg font-semibold text-zinc-300">{src}: 어떻게 들리나요?</h2>
          <div className="space-y-2">
            {eqmap
              .filter((e) => e.sources.includes(src))
              .map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => go({ src, sym: e.id })}
                  className={`${pick} w-full bg-zinc-800`}
                >
                  {e.label}
                </button>
              ))}
          </div>
        </>
      ) : (
        <>
          <button type="button" onClick={() => go({ src })} className="min-h-12 text-zinc-400">
            ‹ 증상 다시 고르기
          </button>
          <h2 className="text-xl font-bold">
            {src}: {entry.label}
          </h2>

          {entry.first && (
            <div className="rounded-xl bg-zinc-900 p-4">
              <p className="text-sm font-semibold text-amber-400">먼저 확인</p>
              <p className="text-lg">
                <Glossed text={entry.first} />
              </p>
            </div>
          )}

          <label className="block">
            <span className="text-zinc-400">채널(고르면 번호가 안내에 들어가요)</span>
            <select
              value={ch?.ch ?? ''}
              onChange={(e) =>
                go({ src, sym: entry.id, ...(e.target.value && { ch: e.target.value }) })
              }
              className="mt-1 block min-h-12 w-full rounded-lg bg-zinc-800 px-3"
            >
              <option value="">채널 고르지 않음</option>
              {channels.map((c) => (
                <option key={c.ch} value={c.ch}>
                  {c.ch}번 {c.name}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-3 rounded-2xl bg-zinc-900 p-5">
            <p className="text-sm font-semibold text-amber-400">{site.mixer.model}에서</p>
            <p className="text-xl leading-relaxed font-semibold">
              <Glossed text={x32Guide(entry, site.mixer.channelEq, ch?.ch)} />
            </p>
            <p className="text-zinc-300">
              귀로 찾아볼 범위: {hz(entry.search[0])}–{hz(entry.search[1])}
            </p>
            {site.mixer.rta && (
              <p className="text-zinc-300">
                <Glossed text="X32 화면의 RTA를 켜 두고 이 범위에서 튀는 곳을 보며 조금씩 움직여 보세요." />
              </p>
            )}
            <EqCurve filter={toFilter(entry)} search={entry.search} />
            <p className="text-sm text-zinc-400">
              회색 선은 조정 전(평평), 주황 선은 조정 후, 옅은 칸은 찾아볼 범위예요.
            </p>
          </div>

          <p role="note" className="rounded-xl border border-amber-500/50 p-4 text-amber-200">
            이 값은 시작점이에요. 꼭 귀로 들어 보고 확인하세요.
          </p>
        </>
      )}

      <Link to="/glossary" className="block min-h-12 content-center text-zinc-400">
        모르는 말이 있으면 용어 사전 ›
      </Link>
    </section>
  )
}
