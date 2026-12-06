import { describe, expect, it } from 'vitest'
import {
  clipWarnings,
  diagnose,
  faderText,
  ga,
  gainAdvice,
  gainNumber,
  parseMessage,
  toDbfs,
  trackClips,
  type LiveState,
} from './live.ts'

const base = (): LiveState => ({
  connected: true,
  scene: { index: 0, name: '주일예배' },
  main: { on: true, fader: 0 },
  channels: Array.from({ length: 32 }, (_, i) => ({ ch: i + 1, name: '', on: true, fader: 0 })),
  muteGroups: Array(6).fill(false),
  dca: Array.from({ length: 8 }, (_, i) => ({ n: i + 1, on: true, fader: 0 })),
})
const watch = [
  { ch: 1, name: '목사님 핀마이크' },
  { ch: 3, name: 'MR 노트북' },
]

describe('실시간 진단', () => {
  it('이상 없으면 빈 목록', () => expect(diagnose(base(), watch)).toEqual([]))

  it('계획서 예시처럼 알려 준다', () => {
    const s = base()
    s.channels[2].on = false
    s.muteGroups[1] = true
    s.channels[9].on = false // 안 쓰는 채널은 알리지 않는다
    expect(diagnose(s, watch)).toEqual([
      '뮤트 그룹 2가 켜져 있어요',
      '3번 채널(MR 노트북)이 MUTE 상태예요',
    ])
  })

  it('메인 LR·DCA·내려간 페이더', () => {
    const s = base()
    s.main.on = false
    s.dca[0].on = false
    s.channels[0].fader = -Infinity
    expect(diagnose(s, watch)).toEqual([
      '메인 LR이 MUTE 상태예요',
      'DCA 1이 MUTE 상태예요',
      '1번 채널(목사님 핀마이크) 페이더가 거의 내려가 있어요',
    ])
  })

  it('중계가 보낸 -∞ 페이더(null)를 되살린다', () => {
    const s = base()
    s.channels[0].fader = -Infinity
    const m = parseMessage(JSON.stringify({ type: 'state', ...s }))
    expect(m.type === 'state' && m.channels[0].fader).toBe(-Infinity)
    expect(m.type === 'state' && diagnose(m, watch)).toEqual([
      '1번 채널(목사님 핀마이크) 페이더가 거의 내려가 있어요',
    ])
  })

  it('조사와 페이더 글자', () => {
    expect([1, 2, 3, 4, 5, 6].map((n) => `${n}${ga(n)}`).join(' ')).toBe('1이 2가 3이 4가 5가 6이')
    expect(faderText(-Infinity)).toBe('-∞')
    expect(faderText(2.5)).toBe('+2.5')
  })
})

describe('게인 알려 주기', () => {
  it('미터 값 → dBFS', () => {
    expect(toDbfs(1)).toBe(0)
    expect(toDbfs(0.1)).toBeCloseTo(-20)
    expect(toDbfs(0)).toBe(-Infinity)
  })

  it('최고값으로 내리기·올리기·적당', () => {
    expect(gainAdvice(-15)).toEqual({ kind: 'ok', text: '게인이 적당해요 ✓' })
    expect(gainAdvice(-3)).toMatchObject({ kind: 'down', by: 12, text: '게인을 약 12dB 내리세요' })
    expect(gainAdvice(-30.4)).toMatchObject({ kind: 'up', by: 15 })
    expect(gainAdvice(-80).kind).toBe('none')
    expect(gainAdvice(-10, { low: -10, high: -6 }).kind).toBe('ok')
  })

  it('씬 기준 게인과 6dB 넘게 다르면 알린다', () => {
    expect(gainNumber('+25dB')).toBe(25)
    expect(gainNumber('-∞dB')).toBeUndefined()
    expect(gainNumber(undefined)).toBeUndefined()
    const s = base()
    s.channels[0].gain = 33
    s.channels[2].gain = 30
    const w = [
      { ch: 1, name: '강대상', startGain: 25 },
      { ch: 3, name: '보컬 1', startGain: 32 },
    ]
    expect(diagnose(s, w)).toEqual([
      '1번 채널(강대상) 게인이 씬 기준(+25dB)보다 8dB 높아요. 누가 돌렸을 수 있어요',
    ])
    s.channels[0].gain = null // 중계가 모르면 알리지 않는다
    expect(diagnose(s, w)).toEqual([])
  })

  it('10초 안에 3번 찌그러지면 경고, 지나면 풀린다', () => {
    const w = [{ ch: 2, name: '보컬' }]
    let h = {}
    for (const t of [0, 1000, 2000]) h = trackClips(h, [0, 0.95, 0.1], t)
    expect(clipWarnings(h, w)).toEqual([
      '2번 채널(보컬) 소리가 너무 커서 찌그러지고 있어요. 게인을 조금 내리세요',
    ])
    h = trackClips(h, [0, 0.1], 11_500)
    expect(clipWarnings(h, w)).toEqual([])
  })
})
