import { describe, expect, it } from 'vitest'
import { localDate, suggestService } from './day.ts'
import { matches } from './search.ts'

describe('matches', () => {
  const words = ['하울링이 나요(삐–, 웅–)', '피드백', 'RTA']
  it('빈 검색어는 모두 통과', () => expect(matches('  ', words)).toBe(true))
  it('글자 일부', () => expect(matches('하울', words)).toBe(true))
  it('띄어쓰기 무시', () => expect(matches('하울 링', words)).toBe(true))
  it('초성', () => expect(matches('ㅎㅇㄹ', words)).toBe(true))
  it('초성 띄어 써도', () => expect(matches('ㅍㄷ ㅂ', words)).toBe(true))
  it('영어 대소문자 무시', () => expect(matches('rta', words)).toBe(true))
  it('없는 말', () => expect(matches('ㅁㅁ', words)).toBe(false))
  it('글자와 초성이 섞이면 글자로만 찾는다', () => expect(matches('하ㅇ', words)).toBe(false))
})

describe('day', () => {
  const services = [
    { id: 'sunday', weekday: 0 },
    { id: 'wed', weekday: 3 },
  ]
  it('요일이 맞는 예배', () =>
    expect(suggestService(services, new Date(2026, 11, 2)).id).toBe('wed')) // 수요일
  it('맞는 예배가 없으면 첫 예배', () =>
    expect(suggestService(services, new Date(2026, 11, 1)).id).toBe('sunday')) // 화요일
  it('날짜 문자열', () => expect(localDate(new Date(2026, 0, 5))).toBe('2026-01-05'))
})
