// EQ 곡선 계산: RBJ Audio EQ Cookbook 바이쿼드 계수와 주파수 응답(dB)
// 형태 이름은 X32 표기를 그대로 쓴다. VEQ 는 곡선 모양만 보여주므로 PEQ 와 같이 계산한다.
export type EqType = 'PEQ' | 'VEQ' | 'LShv' | 'HShv' | 'LCut' | 'HCut'

export interface Filter {
  type: EqType
  freq: number
  gain: number // dB, LCut·HCut 에서는 쓰지 않는다
  q: number
}

export const SAMPLE_RATE = 48000

type Coefs = [b0: number, b1: number, b2: number, a0: number, a1: number, a2: number]

export function coefs({ type, freq, gain, q }: Filter, fs = SAMPLE_RATE): Coefs {
  const A = 10 ** (gain / 40)
  const w0 = (2 * Math.PI * freq) / fs
  const cos = Math.cos(w0)
  const alpha = Math.sin(w0) / (2 * q)
  const s = 2 * Math.sqrt(A) * alpha
  switch (type) {
    case 'PEQ':
    case 'VEQ':
      return [1 + alpha * A, -2 * cos, 1 - alpha * A, 1 + alpha / A, -2 * cos, 1 - alpha / A]
    case 'LShv':
      return [
        A * (A + 1 - (A - 1) * cos + s),
        2 * A * (A - 1 - (A + 1) * cos),
        A * (A + 1 - (A - 1) * cos - s),
        A + 1 + (A - 1) * cos + s,
        -2 * (A - 1 + (A + 1) * cos),
        A + 1 + (A - 1) * cos - s,
      ]
    case 'HShv':
      return [
        A * (A + 1 + (A - 1) * cos + s),
        -2 * A * (A - 1 + (A + 1) * cos),
        A * (A + 1 + (A - 1) * cos - s),
        A + 1 - (A - 1) * cos + s,
        2 * (A - 1 - (A + 1) * cos),
        A + 1 - (A - 1) * cos - s,
      ]
    case 'LCut':
      return [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha]
    case 'HCut':
      return [(1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + alpha, -2 * cos, 1 - alpha]
  }
}

/** 필터 하나의 f(Hz)에서 크기 응답(dB) */
export function responseDb(filter: Filter, f: number, fs = SAMPLE_RATE): number {
  const [b0, b1, b2, a0, a1, a2] = coefs(filter, fs)
  const w = (2 * Math.PI * f) / fs
  const c1 = Math.cos(w)
  const s1 = Math.sin(w)
  const c2 = Math.cos(2 * w)
  const s2 = Math.sin(2 * w)
  const num = (b0 + b1 * c1 + b2 * c2) ** 2 + (b1 * s1 + b2 * s2) ** 2
  const den = (a0 + a1 * c1 + a2 * c2) ** 2 + (a1 * s1 + a2 * s2) ** 2
  return 10 * Math.log10(num / den)
}

/** 20Hz–20kHz 로그 간격 points 개 주파수 */
export function logFreqs(points = 200, lo = 20, hi = 20000): number[] {
  const r = Math.log(hi / lo)
  return Array.from({ length: points }, (_, i) => lo * Math.exp((r * i) / (points - 1)))
}

/** 여러 필터를 겹친 곡선. 필터가 없으면 0dB 평평한 선 */
export function curve(filters: Filter[], freqs = logFreqs()): { f: number; db: number }[] {
  return freqs.map((f) => ({ f, db: filters.reduce((sum, x) => sum + responseDb(x, f), 0) }))
}
