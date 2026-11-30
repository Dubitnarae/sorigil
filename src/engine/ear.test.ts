import { describe, expect, it } from 'vitest'
import { BANDS, makeQuestion, pinkNoise } from './ear.ts'

// 같은 값을 다시 내는 간단한 난수(시험용)
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

describe('귀 훈련', () => {
  it('문제: 정답이 보기 안에 있고, 보기 4개는 서로 다르고 낮은 순', () => {
    const rand = seeded(7)
    for (let i = 0; i < 50; i++) {
      const q = makeQuestion(rand)
      expect(q.choices).toContain(q.answer)
      expect(new Set(q.choices).size).toBe(4)
      expect(q.choices).toEqual([...q.choices].sort((a, b) => a - b))
      expect(q.choices.every((c) => BANDS.includes(c))).toBe(true)
    }
  })

  it('핑크 노이즈: 가장 큰 값 0.9, 낮은 소리가 더 크다(이웃 값이 비슷하다)', () => {
    const x = pinkNoise(48000, seeded(1))
    expect(Math.max(...x.map(Math.abs))).toBeCloseTo(0.9, 5)
    // 흰 노이즈는 이웃 값 상관이 0 근처, 핑크 노이즈는 높다
    let num = 0
    let den = 0
    for (let i = 1; i < x.length; i++) {
      num += x[i] * x[i - 1]
      den += x[i] * x[i]
    }
    expect(num / den).toBeGreaterThan(0.5)
  })
})
