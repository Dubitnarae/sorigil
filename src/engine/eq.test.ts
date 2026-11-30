import { describe, expect, it } from 'vitest'
import type { EqEntry } from '../content/schema.ts'
import { analogGuide, tickText, toFilter, x32Guide, type AnalogProfile } from './eq.ts'

const x32 = {
  bands: ['LOW', 'LO MID', 'HI MID', 'HIGH'],
  types: ['LCut', 'LShv', 'PEQ', 'VEQ', 'HShv', 'HCut'],
  freq: { min: 20, max: 20000 },
  gain: 15,
  q: { min: 0.3, max: 10 },
  defaultBand: [
    { upTo: 250, band: 'LOW' },
    { upTo: 1000, band: 'LO MID' },
    { upTo: 5000, band: 'HI MID' },
    { upTo: 20000, band: 'HIGH' },
  ],
}

// 흔한 아날로그 3밴드: LOW·HIGH 고정, MID 스윕
const analog: AnalogProfile = {
  bands: [
    { name: 'LOW', freq: 80 },
    { name: 'MID', freq: [250, 5000] },
    { name: 'HIGH', freq: 12000 },
  ],
  gainTicks: [-15, -10, -5, 0, 5, 10, 15],
  lowCut: 75,
}

const entry = (o: Partial<EqEntry>): EqEntry => ({
  id: 'x',
  label: 'x',
  sources: ['speech'],
  freq: 300,
  search: [200, 400],
  type: 'PEQ',
  gain: -3,
  q: 1.4,
  ...o,
})
const muddy = entry({ fallback: '고정 밴드 믹서라면 LOW를 조금 줄이고 HPF를 켠다' })

describe('x32Guide', () => {
  it('PLAN.md 예시 그대로', () =>
    expect(x32Guide(muddy, x32, 1)).toBe(
      '1번 채널 SELECT → 이퀄라이저 LO MID → PEQ, 300Hz, -3dB, Q 1.4',
    ))
  it('채널 번호가 없으면 채널 SELECT', () =>
    expect(x32Guide(muddy, x32)).toMatch(/^채널 SELECT → /))
  it('밴드 경계: 250Hz는 LOW, 251Hz는 LO MID, 5kHz는 HI MID', () => {
    expect(x32Guide(entry({ freq: 250 }), x32)).toContain('LOW → ')
    expect(x32Guide(entry({ freq: 251 }), x32)).toContain('LO MID → ')
    expect(x32Guide(entry({ freq: 5000, gain: -2, q: 2 }), x32)).toContain(
      'HI MID → PEQ, 5kHz, -2dB, Q 2',
    )
  })
  it('올리는 값은 + 표시, kHz 소수', () =>
    expect(x32Guide(entry({ freq: 1500, gain: 2, q: 1 }), x32)).toContain('PEQ, 1.5kHz, +2dB, Q 1'))
  it('로우컷은 주파수만', () =>
    expect(x32Guide(entry({ type: 'LCut', freq: 100 }), x32, 1)).toBe(
      '1번 채널 SELECT → 로우컷 켜기, 100Hz',
    ))
  it('고음 쉘프는 HIGH 밴드, Q 없이', () =>
    expect(x32Guide(entry({ type: 'HShv', freq: 10000, gain: 2, q: undefined }), x32)).toBe(
      '채널 SELECT → 이퀄라이저 HIGH → HShv, 10kHz, +2dB',
    ))
  it('믹서 범위를 넘는 값은 범위 끝으로', () => {
    const narrow = { ...x32, gain: 12, q: { min: 0.5, max: 5 } }
    expect(x32Guide(entry({ gain: -15, q: 8 }), narrow)).toContain('-12dB, Q 5')
  })
})

describe('analogGuide', () => {
  it('같은 항목이 아날로그에서는 노브 안내(스윕 MID)', () =>
    expect(analogGuide(muddy, analog)).toBe(
      'MID 주파수 노브를 300Hz에 맞추고, 게인 노브를 -5 ~ 0 눈금 사이에',
    ))
  it('스윕 범위 밖이면 가장 가까운 고정 밴드와 fallback', () =>
    expect(analogGuide(entry({ freq: 120, gain: -3, fallback: 'HPF를 켠다' }), analog)).toBe(
      '가장 가까운 LOW 노브를 -5 ~ 0 눈금 사이에(정확히 120Hz 자리는 아니에요). HPF를 켠다',
    ))
  it('로우컷 버튼', () => {
    expect(analogGuide(entry({ type: 'LCut', freq: 100 }), analog)).toBe(
      '로우컷 버튼 켜기(75Hz 고정)',
    )
    expect(analogGuide(entry({ type: 'LCut', freq: 100 }), { ...analog, lowCut: undefined })).toBe(
      '로우컷 버튼이 없어요. LOW 노브를 조금 내리세요',
    )
  })
})

describe('tickText', () => {
  const t = analog.gainTicks
  it('눈금 위', () => expect(tickText(-5, t)).toBe('-5 눈금'))
  it('눈금 사이', () => expect(tickText(2, t)).toBe('0 ~ 5 눈금 사이'))
  it('범위 밖은 끝 눈금', () => expect(tickText(-20, t)).toBe('-15 눈금'))
})

describe('toFilter', () => {
  it('로우컷은 gain 0, Q 0.707', () =>
    expect(toFilter(entry({ type: 'LCut', gain: undefined, q: undefined }))).toEqual({
      type: 'LCut',
      freq: 300,
      gain: 0,
      q: Math.SQRT1_2,
    }))
})
