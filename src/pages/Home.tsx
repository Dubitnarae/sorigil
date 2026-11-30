import { useState } from 'react'
import { Link } from 'react-router'
import { content } from '../content/load'
import { suggestService } from '../engine/day'

const { services } = content.site

const big = 'flex min-h-20 items-center justify-center rounded-2xl px-4 text-xl font-bold'

export default function Home() {
  const [serviceId, setServiceId] = useState(() => suggestService(services, new Date()).id)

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
      </nav>
    </section>
  )
}
