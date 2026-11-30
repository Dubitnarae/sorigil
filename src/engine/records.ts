// 기록·인수인계(PLAN.md 3.7): 기록 모양, 카톡 보고문, CSV, 백업 파일 읽기
import * as z from 'zod'
import { matches } from './search.ts'

const base = { id: z.string().min(1), at: z.string().min(1), date: z.string().min(1) }

export const recordSchema = z.discriminatedUnion('kind', [
  z.object({
    ...base,
    kind: z.literal('check'),
    title: z.string(), // 체크리스트 제목(예: 주일예배 준비)
    service: z.string(), // 예배 이름
    done: z.int().min(0),
    total: z.int().min(0),
    who: z.string(),
    note: z.string().optional(),
    next: z.string().optional(), // 다음 사람에게
  }),
  z.object({
    ...base,
    kind: z.literal('trouble'),
    title: z.string(), // 증상
    path: z.array(z.string()),
    result: z.enum(['solved', 'call-leader']),
  }),
  z.object({ ...base, kind: z.literal('memo'), who: z.string(), text: z.string() }),
])
export type Rec = z.infer<typeof recordSchema>
export type CheckRec = Extract<Rec, { kind: 'check' }>

const backupSchema = z.object({
  app: z.literal('sorigil'),
  records: z.array(recordSchema),
  settings: z.record(z.string(), z.string()).optional(),
})
export type Backup = z.infer<typeof backupSchema>

export const kindName = { check: '체크', trouble: '문제 해결', memo: '메모' } as const
const resultName = { solved: '해결', 'call-leader': '리더에게 연락' } as const
const dayName = ['주일', '월', '화', '수', '목', '금', '토']

/** '2026-12-06' → '12/6(주일)' */
export function shortDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return `${m}/${d}(${dayName[new Date(y, m - 1, d).getDay()]})`
}

/** 카톡에 붙일 글. 체크는 PLAN.md 3.2 보고문 모양 */
export function shareText(r: Rec): string {
  const head = `[소리길] ${shortDate(r.date)}`
  if (r.kind === 'check')
    return [
      `${head} ${r.title} 완료${r.who && ` – 담당 ${r.who}`}`,
      `체크 ${r.done}/${r.total}${r.done === r.total ? ' 완료' : ''}`,
      r.note && `특이사항: ${r.note}`,
      r.next && `다음 사람에게: ${r.next}`,
    ]
      .filter(Boolean)
      .join('\n')
  if (r.kind === 'trouble')
    return `${head} ${r.title} – ${resultName[r.result]}\n${r.path.map((p, i) => `${i + 1}. ${p}`).join('\n')}`
  return `${head} 다음 사람에게${r.who && ` (${r.who})`}\n${r.text}`
}

/** 기록 목록에 한 줄로 보일 요약 */
export function summary(r: Rec): string {
  if (r.kind === 'check') return `${r.title} ${r.done}/${r.total}`
  if (r.kind === 'trouble') return `${r.title} – ${resultName[r.result]}`
  return r.text
}

const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v)

/** 엑셀·구글 시트용 CSV(BOM 은 저장할 때 붙인다) */
export function toCsv(records: Rec[]): string {
  const rows = records.map((r) => [
    r.date,
    r.at,
    kindName[r.kind],
    r.kind === 'memo' ? '' : r.title,
    r.kind === 'trouble' ? resultName[r.result] : r.kind === 'check' ? `${r.done}/${r.total}` : '',
    r.kind === 'trouble' ? '' : r.who,
    r.kind === 'check'
      ? [r.note, r.next && `다음 사람에게: ${r.next}`].filter(Boolean).join(' / ')
      : r.kind === 'trouble'
        ? r.path.join(' → ')
        : r.text,
  ])
  return [['날짜', '시각', '종류', '제목', '결과', '담당', '내용'], ...rows]
    .map((row) => row.map(cell).join(','))
    .join('\n')
}

/** 백업 JSON 읽기. 다른 기기에서 온 파일이라 모양을 꼭 검사한다. */
export function parseBackup(text: string): Backup | string {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return '소리길 백업 파일(JSON)이 아니에요'
  }
  const r = backupSchema.safeParse(data)
  return r.success ? r.data : '소리길 백업 파일 모양이 아니에요(다른 앱 파일이거나 망가졌어요)'
}

/** 같은 id 는 하나만 남기고 최신순 */
export function mergeRecords(a: Rec[], b: Rec[]): Rec[] {
  const byId = new Map([...a, ...b].map((r) => [r.id, r]))
  return [...byId.values()].sort((x, y) => y.at.localeCompare(x.at))
}

export function filterRecords(
  records: Rec[],
  f: { kind?: Rec['kind']; date?: string; q?: string },
): Rec[] {
  return records.filter(
    (r) =>
      (!f.kind || r.kind === f.kind) &&
      (!f.date || r.date === f.date) &&
      matches(f.q ?? '', [summary(r), r.kind === 'check' ? r.service : '']),
  )
}

/** 홈에 보일 가장 최근 '다음 사람에게' */
export function latestNext(records: Rec[]): { rec: Rec; text: string } | undefined {
  for (const r of mergeRecords(records, [])) {
    if (r.kind === 'memo') return { rec: r, text: r.text }
    if (r.kind === 'check' && r.next) return { rec: r, text: r.next }
  }
}
