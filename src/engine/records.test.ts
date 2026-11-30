import { describe, expect, it } from 'vitest'
import {
  filterRecords,
  latestNext,
  mergeRecords,
  parseBackup,
  shareText,
  shortDate,
  toCsv,
  type Rec,
} from './records.ts'

const check: Rec = {
  kind: 'check',
  id: 'c1',
  at: '2026-12-06T09:30:00.000Z',
  date: '2026-12-06',
  title: '주일예배 준비',
  service: '주일예배',
  done: 18,
  total: 18,
  who: '김OO',
  note: '2번 무선마이크 배터리 교체',
  next: 'AUX2 모니터 케이블 접촉 불량, 예비 케이블 사용 중',
}
const trouble: Rec = {
  kind: 'trouble',
  id: 't1',
  at: '2026-12-06T10:00:00.000Z',
  date: '2026-12-06',
  title: '하울링이 나요',
  path: ['페이더를 살짝 내리세요', '마이크 위치'],
  result: 'solved',
}
const memo: Rec = {
  kind: 'memo',
  id: 'm1',
  at: '2026-12-01T10:00:00.000Z',
  date: '2026-12-01',
  who: '',
  text: '건전지, "AA" 두 개 남음',
}

describe('기록', () => {
  it('날짜는 12/6(주일) 모양', () => expect(shortDate('2026-12-06')).toBe('12/6(주일)'))

  it('카톡 보고문은 계획서 3.2 예시 그대로', () =>
    expect(shareText(check)).toBe(
      [
        '[소리길] 12/6(주일) 주일예배 준비 완료 – 담당 김OO',
        '체크 18/18 완료',
        '특이사항: 2번 무선마이크 배터리 교체',
        '다음 사람에게: AUX2 모니터 케이블 접촉 불량, 예비 케이블 사용 중',
      ].join('\n'),
    ))

  it('덜 끝낸 체크와 빈 칸은 줄을 빼고 보여준다', () =>
    expect(shareText({ ...check, done: 16, who: '', note: undefined, next: undefined })).toBe(
      '[소리길] 12/6(주일) 주일예배 준비 완료\n체크 16/18',
    ))

  it('CSV 는 쉼표·따옴표를 감싼다', () => {
    const lines = toCsv([memo, trouble]).split('\n')
    expect(lines[0]).toBe('날짜,시각,종류,제목,결과,담당,내용')
    expect(lines[1]).toBe('2026-12-01,2026-12-01T10:00:00.000Z,메모,,,,"건전지, ""AA"" 두 개 남음"')
    expect(lines[2]).toContain('하울링이 나요,해결,,페이더를 살짝 내리세요 → 마이크 위치')
  })

  it('백업 파일은 모양을 검사한다', () => {
    const ok = parseBackup(JSON.stringify({ app: 'sorigil', records: [check, memo] }))
    expect(typeof ok !== 'string' && ok.records).toEqual([check, memo])
    expect(parseBackup('엉망')).toBe('소리길 백업 파일(JSON)이 아니에요')
    expect(parseBackup(JSON.stringify({ app: 'sorigil', records: [{ kind: 'check' }] }))).toMatch(
      /모양이 아니에요/,
    )
  })

  it('가져오기는 같은 id 를 하나로, 최신순으로', () =>
    expect(mergeRecords([memo, check], [check, trouble]).map((r) => r.id)).toEqual([
      't1',
      'c1',
      'm1',
    ]))

  it('종류·날짜·글자로 거른다', () => {
    const all = [check, trouble, memo]
    expect(filterRecords(all, { kind: 'trouble' })).toEqual([trouble])
    expect(filterRecords(all, { date: '2026-12-01' })).toEqual([memo])
    expect(filterRecords(all, { q: 'ㅎㅇㄹ' })).toEqual([trouble])
  })

  it('홈의 다음 사람에게는 가장 최근 메모나 체크의 next', () => {
    expect(latestNext([memo, check])?.text).toBe(check.next)
    expect(latestNext([trouble])).toBeUndefined()
  })
})
