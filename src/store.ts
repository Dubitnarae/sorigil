// 기기 안 저장: 기록은 IndexedDB, 설정은 localStorage. 공유·파일 저장·PIN 확인도 여기 둔다.
import { get, set, update } from 'idb-keyval'
import { localDate } from './engine/day'
import { mergeRecords, type Backup, type Rec } from './engine/records'

const RECORDS = 'records'

export const loadRecords = async () => (await get<Rec[]>(RECORDS)) ?? []
export const saveRecords = (all: Rec[]) => set(RECORDS, all)

type NewRec<R> = R extends unknown ? Omit<R, 'id' | 'at' | 'date'> : never // 종류마다 따로 Omit

/** id·시각·날짜를 붙여 기록 하나를 더한다 */
export async function addRecord<R extends Rec = Rec>(r: NewRec<R>): Promise<R> {
  const now = new Date()
  const rec = {
    ...r,
    id: crypto.randomUUID(),
    at: now.toISOString(),
    date: localDate(now),
  } as unknown as R
  await update<Rec[]>(RECORDS, (all) => mergeRecords(all ?? [], [rec]))
  return rec
}

// 설정 이름 → localStorage 키. 백업 파일에도 이 이름으로 들어간다.
const KEYS = {
  name: 'sorigil.name', // 담당자 이름
  leaderNote: 'sorigil.leaderNote', // 리더 연락 안내(전화번호 등, 기기에만)
  pin: 'sorigil.pin',
  theme: 'sorigil.theme', // dark | light
  fontSize: 'sorigil.fontSize',
} as const
export type SettingKey = keyof typeof KEYS

export const getSetting = (k: SettingKey) => localStorage.getItem(KEYS[k]) ?? ''
export function setSetting(k: SettingKey, v: string) {
  if (v) localStorage.setItem(KEYS[k], v)
  else localStorage.removeItem(KEYS[k])
  if (k === 'theme') applyTheme()
}

export function applyTheme() {
  document.documentElement.classList.toggle('light', getSetting('theme') === 'light')
}

export async function makeBackup(withSettings: boolean): Promise<Backup> {
  const settings = Object.fromEntries(
    (Object.keys(KEYS) as SettingKey[]).map((k) => [k, getSetting(k)]).filter(([, v]) => v),
  )
  return { app: 'sorigil', records: await loadRecords(), ...(withSettings && { settings }) }
}

/** 가져온 기록은 합치고(지우지 않음), 설정이 있으면 덮어쓴다. PIN 은 이 기기 것을 그대로 둔다. */
export async function restoreBackup(b: Backup) {
  await saveRecords(mergeRecords(await loadRecords(), b.records))
  for (const [k, v] of Object.entries(b.settings ?? {}))
    if (k in KEYS && k !== 'pin') setSetting(k as SettingKey, v)
}

/** 카톡 등으로 공유. 공유 창이 없으면 클립보드에 복사한다. */
export async function share(text: string) {
  if (navigator.share) {
    try {
      await navigator.share({ text })
    } catch (e) {
      if ((e as Error).name !== 'AbortError') throw e // 사용자가 닫은 건 오류가 아니다
    }
    return
  }
  await navigator.clipboard.writeText(text)
  alert('복사했어요. 카톡 대화창에 붙여 넣으세요.')
}

export function download(name: string, text: string, type: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

/** 지우기 전 확인. PIN 이 있으면 PIN 까지(보안이 아니라 실수 방지용) */
export function confirmDanger(message: string): boolean {
  if (!confirm(message)) return false
  const pin = getSetting('pin')
  if (!pin) return true
  if (prompt('관리자 PIN 4자리를 넣어 주세요') === pin) return true
  alert('PIN이 맞지 않아요.')
  return false
}
