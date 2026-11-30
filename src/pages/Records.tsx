import { useEffect, useState } from 'react'
import { localDate } from '../engine/day'
import {
  filterRecords,
  kindName,
  parseBackup,
  shareText,
  shortDate,
  summary,
  toCsv,
  type Rec,
} from '../engine/records'
import {
  addRecord,
  confirmDanger,
  download,
  getSetting,
  loadRecords,
  makeBackup,
  restoreBackup,
  saveRecords,
  share,
} from '../store'

const field = 'min-h-12 rounded-lg bg-zinc-800 px-3'
const btn = 'min-h-12 rounded-lg bg-zinc-800 px-4'

export default function Records() {
  const [all, setAll] = useState<Rec[]>()
  const [kind, setKind] = useState<Rec['kind'] | ''>('')
  const [date, setDate] = useState('')
  const [q, setQ] = useState('')
  const [memo, setMemo] = useState('')

  const reload = () => loadRecords().then(setAll)
  useEffect(() => {
    reload()
  }, [])
  if (!all) return null
  const shown = filterRecords(all, { kind: kind || undefined, date, q })

  const writeMemo = async () => {
    if (!memo.trim()) return
    await addRecord({ kind: 'memo', who: getSetting('name'), text: memo.trim() })
    setMemo('')
    reload()
  }
  const remove = async (r: Rec) => {
    if (!confirmDanger(`이 기록을 지울까요?\n${summary(r)}`)) return
    await saveRecords(all.filter((x) => x.id !== r.id))
    reload()
  }
  const importFile = async (file?: File) => {
    if (!file) return
    const b = parseBackup(await file.text())
    if (typeof b === 'string') return alert(b)
    await restoreBackup({ ...b, settings: undefined }) // 기록 화면에서는 기록만 가져온다
    alert(`기록 ${b.records.length}개를 가져왔어요.`)
    reload()
  }

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">기록</h1>

      <div className="space-y-2 rounded-xl bg-zinc-900 p-4">
        <label htmlFor="memo" className="font-semibold text-amber-400">
          다음 사람에게 메모
        </label>
        <textarea
          id="memo"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          rows={2}
          placeholder="예: AUX2 모니터 케이블 접촉 불량, 예비 케이블 사용 중"
          className="block w-full rounded-lg bg-zinc-800 p-3"
        />
        <button
          type="button"
          onClick={writeMemo}
          className={`${btn} w-full bg-amber-500 font-bold text-zinc-950`}
        >
          메모 남기기
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <select
          aria-label="종류"
          value={kind}
          onChange={(e) => setKind(e.target.value as Rec['kind'] | '')}
          className={field}
        >
          <option value="">모든 기록</option>
          {Object.entries(kindName).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <input
          type="date"
          aria-label="날짜"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={field}
        />
        <input
          type="search"
          aria-label="기록 찾기"
          placeholder="예배·증상 찾기"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className={`${field} col-span-2`}
        />
      </div>

      <ul className="space-y-2">
        {shown.map((r) => (
          <li key={r.id} className="space-y-2 rounded-xl bg-zinc-900 p-4">
            <p className="text-sm text-zinc-400">
              {shortDate(r.date)}{' '}
              {new Date(r.at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })} ·{' '}
              {kindName[r.kind]}
              {r.kind !== 'trouble' && r.who && ` · ${r.who}`}
            </p>
            <p className="text-lg whitespace-pre-line">{summary(r)}</p>
            {r.kind === 'check' && (r.note || r.next) && (
              <p className="text-zinc-300">
                {[r.note, r.next && `다음 사람에게: ${r.next}`].filter(Boolean).join('\n')}
              </p>
            )}
            <div className="flex gap-2">
              <button type="button" onClick={() => share(shareText(r))} className={`${btn} flex-1`}>
                공유
              </button>
              <button type="button" onClick={() => remove(r)} className={`${btn} text-red-400`}>
                지우기
              </button>
            </div>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="text-zinc-400">기록이 없어요.</p>}

      <div className="space-y-2 rounded-xl bg-zinc-900 p-4">
        <h2 className="font-semibold text-zinc-300">다른 기기로 옮기기</h2>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={async () =>
              download(
                `소리길-기록-${localDate(new Date())}.json`,
                JSON.stringify(await makeBackup(false), null, 1),
                'application/json',
              )
            }
            className={btn}
          >
            JSON 내보내기
          </button>
          <button
            type="button"
            // 엑셀이 한글을 깨뜨리지 않게 BOM 을 붙인다
            onClick={() =>
              download(
                `소리길-기록-${localDate(new Date())}.csv`,
                '\uFEFF' + toCsv(all),
                'text/csv',
              )
            }
            className={btn}
          >
            CSV 내보내기
          </button>
        </div>
        <label className={`${btn} flex cursor-pointer items-center justify-center`}>
          JSON 가져오기
          <input
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={(e) => {
              importFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </label>
        <p className="text-sm text-zinc-400">가져오면 이 기기 기록에 더해져요(지워지지 않아요).</p>
      </div>
    </section>
  )
}
