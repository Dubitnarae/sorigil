// Phase 4 실시간 진단: 중계 프로그램이 보낸 X32 상태를 보고 '왜 소리가 안 나는지' 후보를 쉬운 말로 만든다
export interface LiveState {
  connected: boolean
  scene: { index: number; name: string }
  main: { on: boolean; fader: number }
  channels: {
    ch: number
    name: string
    on: boolean
    fader: number
    gain?: number | null // 프리앰프 게인 dB(중계가 모르면 null)
    phantom?: boolean | null
  }[]
  muteGroups: boolean[]
  dca: { n: number; on: boolean; fader: number }[]
}

const LOW = -60 // 이보다 낮으면 '거의 내려가 있다'

/** 숫자 뒤 조사 이/가(끝자리 읽는 소리로) */
export const ga = (n: number) => ([2, 4, 5, 9].includes(n % 10) ? '가' : '이')

export interface Watch {
  ch: number
  name: string
  startGain?: number // channels.yaml start.gain(씬 기준 게인 dB)
}

/** 씬 기준과 이만큼(dB) 넘게 다르면 '누가 바꿨어요' */
export const GAIN_DRIFT = 6

/** channels.yaml 게인 글자('+25dB') → 숫자. 못 읽으면 undefined */
export function gainNumber(text?: string): number | undefined {
  const n = Number(text?.replace(/dB$/, ''))
  return text && Number.isFinite(n) ? n : undefined
}

/** watch: 우리 교회가 쓰는 채널 번호와 앱 이름(channels.yaml). 안 쓰는 채널의 MUTE 는 알리지 않는다. */
export function diagnose(s: LiveState, watch: Watch[]): string[] {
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
    if (c.gain != null && w.startGain !== undefined) {
      const d = c.gain - w.startGain
      if (Math.abs(d) >= GAIN_DRIFT)
        out.push(
          `${w.ch}번 채널(${w.name}) 게인이 씬 기준(${dbText(w.startGain)})보다 ${Math.abs(d)}dB ${d > 0 ? '높아요' : '낮아요'}. 누가 돌렸을 수 있어요`,
        )
    }
  }
  return out
}

const dbText = (n: number) => `${n > 0 ? '+' : ''}${n}dB`

/** X32 미터 값(0–1 선형, 1 = 0dBFS) → dBFS */
export const toDbfs = (level: number) => (level > 0 ? 20 * Math.log10(level) : -Infinity)

export interface GainTarget {
  low: number // 사운드체크 최고값이 이 사이면 적당(dBFS)
  high: number
}
export const DEFAULT_TARGET: GainTarget = { low: -18, high: -12 }
const SILENT = -60 // 이보다 작으면 소리가 안 들어온 것

/** 사운드체크 동안 잰 최고값(dBFS)으로 게인을 얼마나 돌릴지. 1dB 단위로 반올림 */
export function gainAdvice(peak: number, t: GainTarget = DEFAULT_TARGET) {
  if (peak < SILENT)
    return { kind: 'none' as const, text: '소리가 안 들어와요. 마이크·선·MUTE를 먼저 보세요' }
  if (peak >= t.low && peak <= t.high) return { kind: 'ok' as const, text: '게인이 적당해요 ✓' }
  const by = Math.round(Math.abs(peak - (t.low + t.high) / 2))
  return peak > t.high
    ? { kind: 'down' as const, by, text: `게인을 약 ${by}dB 내리세요` }
    : { kind: 'up' as const, by, text: `게인을 약 ${by}dB 올리세요` }
}

/** 이보다 크면 찌그러지기 직전(dBFS) */
export const CLIP = -1
const CLIP_WINDOW = 10_000
const CLIP_COUNT = 3 // 10초 안에 이만큼 닿으면 경고

/** 채널별로 최근 10초 안에 CLIP 에 닿은 시각을 모은다(새 객체를 돌려준다) */
export function trackClips(
  hits: Record<number, number[]>,
  levels: number[],
  now: number,
): Record<number, number[]> {
  const out: Record<number, number[]> = {}
  levels.forEach((lv, i) => {
    const ch = i + 1
    const keep = (hits[ch] ?? []).filter((t) => now - t < CLIP_WINDOW)
    if (toDbfs(lv) >= CLIP) keep.push(now)
    if (keep.length) out[ch] = keep
  })
  return out
}

export function clipWarnings(hits: Record<number, number[]>, watch: Watch[]): string[] {
  return watch
    .filter((w) => (hits[w.ch]?.length ?? 0) >= CLIP_COUNT)
    .map(
      (w) => `${w.ch}번 채널(${w.name}) 소리가 너무 커서 찌그러지고 있어요. 게인을 조금 내리세요`,
    )
}

/** 페이더 dB 글자 */
export const faderText = (db: number) =>
  db === -Infinity ? '-∞' : `${db > 0 ? '+' : ''}${db.toFixed(1)}`

export type LiveMessage = ({ type: 'state' } & LiveState) | { type: 'meters'; levels: number[] }

/** 중계 메시지 읽기. JSON 은 -∞ 를 null 로 보내므로 페이더 null 은 -∞ 로 되돌린다(게인 null 은 '모름' 그대로). */
export function parseMessage(text: string): LiveMessage {
  return JSON.parse(text, (k, v) => (k === 'fader' && v === null ? -Infinity : v))
}
