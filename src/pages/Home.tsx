import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { content } from '../content/load'
import { suggestService } from '../engine/day'
import { latestNext, shortDate } from '../engine/records'
import { loadRecords } from '../store'

const { services } = content.site

const big = 'flex min-h-20 items-center justify-center rounded-2xl px-4 text-xl font-bold'

export default function Home() {
  const [serviceId, setServiceId] = useState(() => suggestService(services, new Date()).id)
  const [next, setNext] = useState<ReturnType<typeof latestNext>>()
  useEffect(() => {
    loadRecords().then((r) => setNext(latestNext(r)))
  }, [])

  return (
    <section className="space-y-4">
      <label className="block">
        <span className="text-zinc-400">오늘 예배</span>
        <select
          value={serviceId}
          onChange={(e) => setServiceId(e.target.value)}
          className="mt-1 block min-h-12 w-full rounded-lg bg-zinc-800 px-3 text-lg"
        >
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>

      {next && (
        <Link to="/records" className="block rounded-xl border border-amber-500/50 p-4">
          <span className="text-sm text-amber-400">
            다음 사람에게 · {shortDate(next.rec.date)}
            {'who' in next.rec && next.rec.who && ` · ${next.rec.who}`}
          </span>
          <span className="block text-lg whitespace-pre-line">{next.text}</span>
        </Link>
      )}

      <Link to={`/check?service=${serviceId}`} className={`${big} bg-amber-500 text-zinc-950`}>
        예배 준비 시작
      </Link>
      <Link to="/trouble" className={`${big} bg-red-600 text-white`}>
        지금 문제 생겼어요
      </Link>
      <div className="grid grid-cols-2 gap-4">
        <Link to="/gear" className={`${big} bg-zinc-800`}>
          우리 장비
        </Link>
        <Link to="/eq" className={`${big} bg-zinc-800`}>
          EQ 지도
        </Link>
      </div>
      <nav aria-label="메뉴" className="flex flex-wrap gap-2">
        <Link to="/glossary" className="flex min-h-12 items-center rounded-lg bg-zinc-900 px-4">
          용어 사전
        </Link>
        <Link to="/records" className="flex min-h-12 items-center rounded-lg bg-zinc-900 px-4">
          기록
        </Link>
        <Link to="/settings" className="flex min-h-12 items-center rounded-lg bg-zinc-900 px-4">
          설정
        </Link>
        <Link to="/editor" className="flex min-h-12 items-center rounded-lg bg-zinc-900 px-4">
          콘텐츠 편집
        </Link>
        <Link to="/ear" className="flex min-h-12 items-center rounded-lg bg-zinc-900 px-4">
          귀 훈련
        </Link>
        <Link to="/live" className="flex min-h-12 items-center rounded-lg bg-zinc-900 px-4">
          X32 실시간
        </Link>
      </nav>
    </section>
  )
}
