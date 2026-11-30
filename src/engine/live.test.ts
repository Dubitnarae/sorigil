import { describe, expect, it } from 'vitest'
import { diagnose, faderText, ga, parseMessage, type LiveState } from './live.ts'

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
