// EQ 변환: eqmap 권장값을 우리 믹서에서 그대로 따라 할 수 있는 안내 문구로 바꾼다(PLAN.md 6.3)
import type { EqEntry, Site } from '../content/schema.ts'
import type { Filter } from './biquad.ts'

type ChannelEq = Site['mixer']['channelEq']

/** 아날로그 3밴드 같은 보조 프로필. freq 가 [최소, 최대]면 주파수를 돌릴 수 있는 스윕 밴드 */
export interface AnalogProfile {
  bands: { name: string; freq: number | [number, number] }[]
  gainTicks: number[] // 게인 노브 눈금(dB), 작은 값부터
  lowCut?: number // 로우컷 버튼의 고정 주파수(Hz), 없으면 로우컷 없음
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const num = (v: number) => String(+v.toFixed(2))
export const hz = (f: number) => (f >= 1000 ? `${num(f / 1000)}kHz` : `${num(f)}Hz`)
const db = (g: number) => `${g > 0 ? '+' : ''}${num(g)}dB`
const isCut = (t: Filter['type']) => t === 'LCut' || t === 'HCut'
const isPeak = (t: Filter['type']) => t === 'PEQ' || t === 'VEQ'

/** 곡선 계산용 필터. 값이 없는 칸은 곡선 모양에 영향이 적은 기본값으로 채운다 */
export function toFilter(e: EqEntry): Filter {
  return { type: e.type, freq: e.freq, gain: e.gain ?? 0, q: e.q ?? Math.SQRT1_2 }
}

/** X32: 'n번 채널 SELECT → 이퀄라이저 LO MID → PEQ, 300Hz, -3dB, Q 1.4' */
export function x32Guide(e: EqEntry, eq: ChannelEq, ch?: number): string {
  const head = ch ? `${ch}번 채널 SELECT` : '채널 SELECT'
  const freq = hz(clamp(e.freq, eq.freq.min, eq.freq.max))
  if (e.type === 'LCut') return `${head} → 로우컷 켜기, ${freq}`
  const band =
    e.type === 'LShv'
      ? eq.bands[0]
      : e.type === 'HShv' || e.type === 'HCut'
        ? eq.bands[eq.bands.length - 1]
        : (eq.defaultBand.find((r) => e.freq <= r.upTo)?.band ?? eq.bands[eq.bands.length - 1])
  const parts = [e.type, freq]
  if (!isCut(e.type)) parts.push(db(clamp(e.gain ?? 0, -eq.gain, eq.gain)))
  if (isPeak(e.type)) parts.push(`Q ${num(clamp(e.q ?? 1, eq.q.min, eq.q.max))}`)
  return `${head} → 이퀄라이저 ${band} → ${parts.join(', ')}`
}

/** 게인 노브 눈금: '-5 눈금' 또는 '-5 ~ 0 눈금 사이' */
export function tickText(gain: number, ticks: number[]): string {
  const g = clamp(gain, ticks[0], ticks[ticks.length - 1])
  const hit = ticks.find((t) => Math.abs(t - g) < 0.05)
  if (hit !== undefined) return `${num(hit)} 눈금`
  const i = ticks.findIndex((t) => t > g)
  return `${num(ticks[i - 1])} ~ ${num(ticks[i])} 눈금 사이`
}

/** 아날로그(보조): 스윕 밴드면 주파수·게인 노브, 고정 밴드뿐이면 가장 가까운 밴드와 fallback */
export function analogGuide(e: EqEntry, p: AnalogProfile): string {
  if (e.type === 'LCut')
    return p.lowCut
      ? `로우컷 버튼 켜기(${hz(p.lowCut)} 고정)`
      : `로우컷 버튼이 없어요. ${e.fallback ?? `${p.bands[0].name} 노브를 조금 내리세요`}`
  if (e.type === 'HCut')
    return `하이컷 버튼이 없으면 ${p.bands[p.bands.length - 1].name} 노브를 조금 내리세요`
  const gain = tickText(e.gain ?? 0, p.gainTicks)
  const sweep = p.bands.find(
    (b) => Array.isArray(b.freq) && e.freq >= b.freq[0] && e.freq <= b.freq[1],
  )
  if (sweep) return `${sweep.name} 주파수 노브를 ${hz(e.freq)}에 맞추고, 게인 노브를 ${gain}에`
  // 로그 거리로 가장 가까운 밴드(스윕 밴드는 범위의 가까운 끝)
  const dist = (b: AnalogProfile['bands'][number]) =>
    Math.min(...[b.freq].flat().map((f) => Math.abs(Math.log(e.freq / f))))
  const near = p.bands.reduce((a, b) => (dist(b) < dist(a) ? b : a))
  const text = `가장 가까운 ${near.name} 노브를 ${gain}에(정확히 ${hz(e.freq)} 자리는 아니에요)`
  return e.fallback ? `${text}. ${e.fallback}` : text
}
