// Phase 3 귀 훈련: 핑크 노이즈의 한 대역을 올려 들려주고 어느 대역인지 맞힌다(봉사자 교육용)

export const BANDS = [125, 250, 500, 1000, 2000, 4000, 8000]
export const BOOST_DB = 9 // 처음 배우는 사람도 들리는 크기
export const BOOST_Q = 1.4

export interface Question {
  answer: number
  choices: number[] // 낮은 소리부터
}

/** rand 는 0 이상 1 미만(시험할 때는 고정 값을 넣는다) */
export function makeQuestion(rand: () => number = Math.random, count = 4): Question {
  const answer = BANDS[Math.floor(rand() * BANDS.length)]
  const rest = BANDS.filter((b) => b !== answer)
  const picked = new Set([answer])
  while (picked.size < Math.min(count, BANDS.length))
    picked.add(rest[Math.floor(rand() * rest.length)])
  return { answer, choices: [...picked].sort((a, b) => a - b) }
}

/** 핑크 노이즈(Paul Kellet 필터). 가장 큰 값이 0.9 가 되게 맞춘다. */
export function pinkNoise(length: number, rand: () => number = Math.random): Float32Array {
  const out = new Float32Array(length)
  let b0 = 0
  let b1 = 0
  let b2 = 0
  let b3 = 0
  let b4 = 0
  let b5 = 0
  let b6 = 0
  let peak = 0
  for (let i = 0; i < length; i++) {
    const w = rand() * 2 - 1
    b0 = 0.99886 * b0 + w * 0.0555179
    b1 = 0.99332 * b1 + w * 0.0750759
    b2 = 0.969 * b2 + w * 0.153852
    b3 = 0.8665 * b3 + w * 0.3104856
    b4 = 0.55 * b4 + w * 0.5329522
    b5 = -0.7616 * b5 - w * 0.016898
    out[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362
    b6 = w * 0.115926
    peak = Math.max(peak, Math.abs(out[i]))
  }
  if (peak > 0) for (let i = 0; i < length; i++) out[i] *= 0.9 / peak
  return out
}
