// Phase 4 실시간 진단: 중계 프로그램이 보낸 X32 상태를 보고 '왜 소리가 안 나는지' 후보를 쉬운 말로 만든다
export interface LiveState {
  connected: boolean
  scene: { index: number; name: string }
  main: { on: boolean; fader: number }
  channels: { ch: number; name: string; on: boolean; fader: number }[]
  muteGroups: boolean[]
  dca: { n: number; on: boolean; fader: number }[]
}

const LOW = -60 // 이보다 낮으면 '거의 내려가 있다'

/** 숫자 뒤 조사 이/가(끝자리 읽는 소리로) */
export const ga = (n: number) => ([2, 4, 5, 9].includes(n % 10) ? '가' : '이')

/** watch: 우리 교회가 쓰는 채널 번호와 앱 이름(channels.yaml). 안 쓰는 채널의 MUTE 는 알리지 않는다. */
export function diagnose(s: LiveState, watch: { ch: number; name: string }[]): string[] {
  const out: string[] = []
  if (!s.main.on) out.push('메인 LR이 MUTE 상태예요')
  else if (s.main.fader <= LOW) out.push('메인 LR 페이더가 거의 내려가 있어요')
  s.muteGroups.forEach((on, i) => {
    if (on) out.push(`뮤트 그룹 ${i + 1}${ga(i + 1)} 켜져 있어요`)
  })
  s.dca.forEach((d) => {
    if (!d.on) out.push(`DCA ${d.n}${ga(d.n)} MUTE 상태예요`)
  })
  for (const w of watch) {
    const c = s.channels.find((x) => x.ch === w.ch)
    if (!c) continue
    if (!c.on) out.push(`${w.ch}번 채널(${w.name})이 MUTE 상태예요`)
    else if (c.fader <= LOW) out.push(`${w.ch}번 채널(${w.name}) 페이더가 거의 내려가 있어요`)
  }
  return out
}

/** 페이더 dB 글자 */
export const faderText = (db: number) =>
  db === -Infinity ? '-∞' : `${db > 0 ? '+' : ''}${db.toFixed(1)}`

export type LiveMessage = ({ type: 'state' } & LiveState) | { type: 'meters'; levels: number[] }

/** 중계 메시지 읽기. JSON 은 -∞ 를 null 로 보내므로 페이더 null 은 -∞ 로 되돌린다. */
export function parseMessage(text: string): LiveMessage {
  return JSON.parse(text, (k, v) => (k === 'fader' && v === null ? -Infinity : v))
}
