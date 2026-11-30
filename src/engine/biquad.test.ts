import { describe, expect, it } from 'vitest'
import { curve, logFreqs, responseDb, type Filter } from './biquad.ts'

const peq: Filter = { type: 'PEQ', freq: 1000, gain: 6, q: 1.4 }

describe('biquad', () => {
  it('1kHz +6dB 피킹은 1kHz에서 +6dB(±0.1)', () =>
    expect(Math.abs(responseDb(peq, 1000) - 6)).toBeLessThan(0.1))
  it('피킹은 멀리 떨어진 주파수에서 거의 0dB', () => {
    expect(Math.abs(responseDb(peq, 20))).toBeLessThan(0.1)
    expect(Math.abs(responseDb(peq, 18000))).toBeLessThan(0.3)
  })
  it('깎는 피킹 -3dB', () =>
    expect(responseDb({ ...peq, freq: 300, gain: -3 }, 300)).toBeCloseTo(-3, 1))
  it('로우컷(Q 0.707)은 차단 주파수에서 약 -3dB, 아래로 갈수록 크게 깎인다', () => {
    const hpf: Filter = { type: 'LCut', freq: 100, gain: 0, q: Math.SQRT1_2 }
    expect(responseDb(hpf, 100)).toBeCloseTo(-3, 0)
    expect(responseDb(hpf, 25)).toBeLessThan(-20)
    expect(Math.abs(responseDb(hpf, 2000))).toBeLessThan(0.1)
  })
  it('하이컷은 높은 쪽을 깎는다', () => {
    const lpf: Filter = { type: 'HCut', freq: 5000, gain: 0, q: Math.SQRT1_2 }
    expect(responseDb(lpf, 5000)).toBeCloseTo(-3, 0)
    expect(Math.abs(responseDb(lpf, 100))).toBeLessThan(0.1)
  })
  it('고음 쉘프 +2dB는 높은 쪽만 +2dB', () => {
    const hs: Filter = { type: 'HShv', freq: 10000, gain: 2, q: Math.SQRT1_2 }
    expect(responseDb(hs, 19000)).toBeCloseTo(2, 0)
    expect(Math.abs(responseDb(hs, 100))).toBeLessThan(0.1)
  })
  it('저음 쉘프 -4dB는 낮은 쪽만 -4dB', () => {
    const ls: Filter = { type: 'LShv', freq: 200, gain: -4, q: Math.SQRT1_2 }
    expect(responseDb(ls, 20)).toBeCloseTo(-4, 0)
    expect(Math.abs(responseDb(ls, 10000))).toBeLessThan(0.1)
  })
  it('곡선은 20Hz–20kHz 200점, 필터가 없으면 평평', () => {
    const fs = logFreqs()
    expect(fs).toHaveLength(200)
    expect(fs[0]).toBeCloseTo(20)
    expect(fs[199]).toBeCloseTo(20000)
    expect(curve([]).every((p) => p.db === 0)).toBe(true)
  })
  it('필터 둘은 dB가 더해진다', () => {
    const two = curve([peq, peq], [1000])[0].db
    expect(two).toBeCloseTo(2 * responseDb(peq, 1000), 6)
  })
})
