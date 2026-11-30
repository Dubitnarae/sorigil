import { get, set } from 'idb-keyval'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import Glossed from '../components/Glossed'
import { HotspotPhoto } from '../components/PhotoSpots'
import { content } from '../content/load'
import { localDate, suggestService } from '../engine/day'
import { shareText, type CheckRec } from '../engine/records'
import { addRecord, getSetting, setSetting, share } from '../store'

const { services } = content.site

/** 체크하는 동안 화면이 꺼지지 않게(지원 브라우저에서만). 다른 앱에 갔다 오면 다시 요청한다. */
function useWakeLock() {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined
    let alive = true
    const request = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock.request('screen').then(
        (l) => {
          if (alive) lock = l
          else l.release()
        },
        () => {}, // 배터리 절약 모드 등으로 거절되면 그냥 둔다
      )
    }
    request()
    document.addEventListener('visibilitychange', request)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', request)
      lock?.release()
    }
  }, [])
}

export default function Checklist() {
  const [params, setParams] = useSearchParams()
  // 화면을 연 날짜로 고정(자정을 넘겨 체크해도 같은 예배로 이어 간다)
  const [today] = useState(() => new Date())
  const service =
    services.find((s) => s.id === params.get('service')) ?? suggestService(services, today)
  const when = params.get('list') === 'after' && service.after ? 'after' : 'before'
  const list = content.checklists.find((c) => c.id === service[when])!
  const key = `check:${localDate(today)}:${list.id}`

  // 불러온 체크 상태와 완료 표시는 어느 목록(key) 것인지 같이 들고 있다가, 목록이 바뀌면 버린다
  const [saved, setSaved] = useState<{ key: string; ids: Set<string> } | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [doneKey, setDoneKey] = useState<string | null>(null) // 완료 입력 칸을 연 목록
  const [report, setReport] = useState<{ key: string; rec: CheckRec }>()
  useWakeLock()

  useEffect(() => {
    let alive = true
    get<string[]>(key).then((ids) => alive && setSaved({ key, ids: new Set(ids) }))
    return () => {
      alive = false
    }
  }, [key])
  const checked = saved?.key === key ? saved.ids : null
  const done = doneKey === key
  const report_ = report?.key === key ? report.rec : undefined

  const items = list.sections.flatMap((s) => s.items)
  const toggle = (id: string) => {
    const next = new Set(checked)
    if (!next.delete(id)) next.add(id)
    setSaved({ key, ids: next })
    set(key, [...next])
  }
  const go = (patch: Record<string, string>) =>
    setParams({ service: service.id, list: when, ...patch }, { replace: true })

  if (!checked) return null
  const count = items.filter((it) => checked.has(it.id)).length
  const criticalLeft = items.filter((it) => it.critical && !checked.has(it.id)).length

  const finish = () => {
    // 예배 직전에 막으면 안 되므로 경고만 한다
    if (
      criticalLeft &&
      !confirm(`꼭 해야 하는 항목이 ${criticalLeft}개 남았어요. 그래도 끝낼까요?`)
    )
      return
    setDoneKey(key)
  }

  return (
    <section className="space-y-4">
      <div className="flex gap-2">
        <select
          aria-label="예배"
          value={service.id}
          onChange={(e) => go({ service: e.target.value, list: 'before' })}
          className="min-h-12 flex-1 rounded-lg bg-zinc-800 px-3"
        >
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        {service.after && (
          <button
            type="button"
            onClick={() => go({ list: when === 'after' ? 'before' : 'after' })}
            className="min-h-12 rounded-lg bg-zinc-800 px-4"
          >
            {when === 'after' ? '예배 전 보기' : '예배 후 보기'}
          </button>
        )}
      </div>

      <div className="sticky top-14 z-[5] -mx-4 bg-zinc-950/95 px-4 py-2">
        <h1 className="text-2xl font-bold">{list.title}</h1>
        <div className="mt-2 flex items-center gap-3">
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full bg-amber-500"
              style={{ width: `${(count / items.length) * 100}%` }}
            />
          </div>
          <span className="tabular-nums">
            {count}/{items.length}
          </span>
        </div>
      </div>

      {list.sections.map((sec) => (
        <div key={sec.title} className="space-y-2">
          <h2 className="text-lg font-semibold text-zinc-300">{sec.title}</h2>
          {sec.items.map((it) => {
            const on = checked.has(it.id)
            const hasInfo = it.detail || it.photo || it.hotspot
            return (
              <div
                key={it.id}
                className={`rounded-xl bg-zinc-900 ${it.critical && !on ? 'ring-2 ring-red-500' : ''}`}
              >
                <div className="flex">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(it.id)}
                    className="flex min-h-14 flex-1 items-center gap-3 px-3 py-2 text-left"
                  >
                    <span
                      aria-hidden
                      className={`flex size-7 shrink-0 items-center justify-center rounded-md border-2 ${
                        on ? 'border-amber-500 bg-amber-500 text-zinc-950' : 'border-zinc-500'
                      }`}
                    >
                      {on && '✓'}
                    </span>
                    <span className={on ? 'text-zinc-500 line-through' : ''}>
                      {it.critical && <span className="mr-1 font-bold text-red-400">필수</span>}
                      {it.text}
                    </span>
                  </button>
                  {hasInfo && (
                    <button
                      type="button"
                      aria-expanded={open === it.id}
                      aria-label="설명 보기"
                      onClick={() => setOpen(open === it.id ? null : it.id)}
                      className="min-h-14 min-w-12 text-xl text-zinc-400"
                    >
                      ⓘ
                    </button>
                  )}
                </div>
                {open === it.id && (
                  <div className="space-y-2 px-3 pb-3 text-zinc-300">
                    {it.detail && (
                      <p>
                        <Glossed text={it.detail} />
                      </p>
                    )}
                    {it.hotspot && <HotspotPhoto id={it.hotspot} />}
                    {it.photo && (
                      <img
                        src={import.meta.env.BASE_URL + it.photo}
                        alt=""
                        className="rounded-lg"
                      />
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ))}

      {report_ ? (
        <div role="status" className="space-y-3 rounded-xl bg-emerald-900 p-4">
          <p className="text-lg font-semibold">
            {list.title} 끝! 체크 {count}/{items.length}
          </p>
          <pre className="font-sans whitespace-pre-wrap text-emerald-100">{shareText(report_)}</pre>
          <button
            type="button"
            onClick={() => share(shareText(report_))}
            className="min-h-14 w-full rounded-xl bg-amber-500 text-lg font-bold text-zinc-950"
          >
            카톡으로 보고하기
          </button>
        </div>
      ) : done ? (
        <form
          className="space-y-3 rounded-xl bg-zinc-900 p-4"
          onSubmit={async (e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            const text = (k: string) => String(f.get(k) ?? '').trim() || undefined
            const who = text('who') ?? ''
            setSetting('name', who)
            const rec = await addRecord<CheckRec>({
              kind: 'check',
              title: list.title,
              service: service.name,
              done: count,
              total: items.length,
              who,
              note: text('note'),
              next: text('next'),
            })
            setReport({ key, rec })
          }}
        >
          <label className="block">
            <span className="text-zinc-400">담당자 이름</span>
            <input
              name="who"
              defaultValue={getSetting('name')}
              className="mt-1 block min-h-12 w-full rounded-lg bg-zinc-800 px-3"
            />
          </label>
          <label className="block">
            <span className="text-zinc-400">특이사항(없으면 비워 두세요)</span>
            <textarea
              name="note"
              rows={2}
              className="mt-1 block w-full rounded-lg bg-zinc-800 p-3"
            />
          </label>
          <label className="block">
            <span className="text-zinc-400">다음 사람에게(홈 화면에 보여요)</span>
            <textarea
              name="next"
              rows={2}
              className="mt-1 block w-full rounded-lg bg-zinc-800 p-3"
            />
          </label>
          <button
            type="submit"
            className="min-h-14 w-full rounded-xl bg-amber-500 text-lg font-bold text-zinc-950"
          >
            기록하고 보고문 만들기
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={finish}
          className="min-h-14 w-full rounded-xl bg-amber-500 text-lg font-bold text-zinc-950"
        >
          다 했어요
        </button>
      )}
    </section>
  )
}
