import { useState } from 'react'
import { contentVersion } from '../content/load'
import { localDate } from '../engine/day'
import { parseBackup } from '../engine/records'
import {
  confirmDanger,
  download,
  getSetting,
  makeBackup,
  restoreBackup,
  saveRecords,
  setSetting,
  type SettingKey,
} from '../store'

const field = 'mt-1 block min-h-12 w-full rounded-lg bg-zinc-800 px-3'
const btn = 'min-h-12 rounded-lg bg-zinc-800 px-4'
const card = 'space-y-3 rounded-xl bg-zinc-900 p-4'

function useSetting(k: SettingKey) {
  const [v, setV] = useState(() => getSetting(k))
  return [v, (x: string) => (setSetting(k, x), setV(x))] as const
}

export default function Settings() {
  const [name, setName] = useSetting('name')
  const [leaderNote, setLeaderNote] = useSetting('leaderNote')
  const [theme, setTheme] = useSetting('theme')
  const [pin, setPin] = useSetting('pin')

  const changePin = () => {
    if (pin && prompt('지금 PIN 4자리를 넣어 주세요') !== pin) return alert('PIN이 맞지 않아요.')
    const next = prompt('새 PIN 4자리(비우면 PIN을 없애요)') ?? null
    if (next === null) return
    if (next && !/^\d{4}$/.test(next)) return alert('숫자 4자리로 넣어 주세요.')
    setPin(next)
    alert(next ? 'PIN을 정했어요.' : 'PIN을 없앴어요.')
  }
  const restore = async (file?: File) => {
    if (!file) return
    const b = parseBackup(await file.text())
    if (typeof b === 'string') return alert(b)
    await restoreBackup(b)
    alert('복원했어요. 화면을 새로 불러와요.')
    location.reload()
  }
  const reset = async () => {
    if (!confirmDanger('이 기기의 기록을 모두 지울까요? 되돌릴 수 없어요.')) return
    await saveRecords([])
    alert('기록을 모두 지웠어요.')
  }

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">설정</h1>

      <div className={card}>
        <p>
          글자 크기는 화면 위쪽 <b>가</b> 버튼을 누를 때마다 보통 → 크게 → 아주 크게로 바뀌어요.
        </p>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="화면 색">
          {[
            { v: '', label: '어둡게(기본)' },
            { v: 'light', label: '밝게' },
          ].map((t) => (
            <button
              key={t.v}
              type="button"
              aria-pressed={theme === t.v}
              onClick={() => setTheme(t.v)}
              className={`${btn} ${theme === t.v ? 'bg-amber-500 font-bold text-zinc-950' : ''}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className={card}>
        <label className="block">
          <span className="text-zinc-400">담당자 이름(체크 완료 보고에 들어가요)</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className={field} />
        </label>
        <label className="block">
          <span className="text-zinc-400">
            리더 연락 안내(예: 김OO 집사 010-…, 이 기기에만 저장)
          </span>
          <textarea
            value={leaderNote}
            onChange={(e) => setLeaderNote(e.target.value)}
            rows={2}
            className={`${field} py-2`}
          />
        </label>
      </div>

      <div className={card}>
        <h2 className="font-semibold text-zinc-300">관리자 PIN</h2>
        <p className="text-zinc-400">
          기록 지우기와 초기화 전에 물어봐요. 보안 장치가 아니라 실수로 지우는 것을 막는 용도예요.
        </p>
        <button type="button" onClick={changePin} className={`${btn} w-full`}>
          {pin ? 'PIN 바꾸기' : 'PIN 정하기'}
        </button>
      </div>

      <div className={card}>
        <h2 className="font-semibold text-zinc-300">백업·복원</h2>
        <button
          type="button"
          onClick={async () =>
            download(
              `소리길-백업-${localDate(new Date())}.json`,
              JSON.stringify(await makeBackup(true), null, 1),
              'application/json',
            )
          }
          className={`${btn} w-full`}
        >
          백업 파일 저장(기록·설정)
        </button>
        <label className={`${btn} flex cursor-pointer items-center justify-center`}>
          백업 파일로 복원
          <input
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={(e) => {
              restore(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </label>
        <button type="button" onClick={reset} className={`${btn} w-full text-red-400`}>
          기록 모두 지우기
        </button>
      </div>

      <p className="text-sm text-zinc-500">
        앱 {__APP_VERSION__} · 콘텐츠 {contentVersion}
      </p>
    </section>
  )
}
