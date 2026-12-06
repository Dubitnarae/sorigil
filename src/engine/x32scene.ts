// X32 씬 파일(.scn) 읽기 → channels.yaml 초안(PLAN.md 6.3)
// 형식은 Patrick-Gilles Maillot 의 비공식 X32 OSC 문서 기준: 한 줄에 'OSC 주소 값 값 …', 글자 값은 "따옴표".
//   /ch/01/config "PASTOR" 1 YE 1      이름, 아이콘, 색, 입력 소스 번호
//   /ch/01/preamp +0.0 OFF ON 24 101    트림, 위상, 로우컷 켜짐, 기울기, 로우컷 Hz
//   /ch/01/mix ON -10.0 ON +0 OFF -oo   켜짐(MUTE 아님), 페이더 dB, …
//   /headamp/000 +30.0 ON               프리앰프 게인, 48V
//   /config/routing/IN AN1-8 AN9-16 A1-8 A9-16 AUX1-4   입력 1–8·9–16·17–24·25–32 이 어느 단자에서 오는지
import type { Channel } from '../content/schema.ts'

export interface SceneChannel {
  ch: number
  lcd: string
  color: string
  source?: string // IN01, AUX1, USB L …, OFF 면 없음
  input?: number // IN 소스일 때 입력 번호(1–32)
  phantom?: boolean
  gain?: string
  lowCut?: string
  fader?: string
}

/** 따옴표로 묶인 글자(공백 포함)를 한 토큰으로 */
export function tokens(line: string): string[] {
  return [...line.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2])
}

/** 입력 소스 번호(0–64) → 이름 */
export function sourceName(n: number): string | undefined {
  const two = (i: number) => String(i).padStart(2, '0')
  if (n >= 1 && n <= 32) return `IN${two(n)}`
  if (n >= 33 && n <= 38) return `AUX${n - 32}`
  if (n === 39) return 'USB L'
  if (n === 40) return 'USB R'
  if (n >= 41 && n <= 48) return `FX${Math.ceil((n - 40) / 2)}${n % 2 ? 'L' : 'R'}`
  if (n >= 49 && n <= 64) return `BUS${two(n - 48)}`
}

/** 라우팅 묶음 이름 → 그 묶음 첫 단자의 headamp 번호. AN=본체(000–031), A=AES50 A(032–079), B=AES50 B(080–127). CARD·AUX 는 프리앰프 없음 */
export function routeBase(block: string): number | undefined {
  const m = block.match(/^(AN|A|B)(\d+)-/)
  if (!m) return
  return { AN: 0, A: 32, B: 80 }[m[1] as 'AN' | 'A' | 'B'] + Number(m[2]) - 1
}

const dbText = (v: string) =>
  v === '-oo' ? '-∞dB' : `${Number(v) > 0 ? '+' : ''}${+Number(v).toFixed(1)}dB`

export function parseScene(text: string): SceneChannel[] {
  const chans = new Map<number, SceneChannel>()
  const heads = new Map<number, { gain: string; phantom: boolean }>()
  // 라우팅 줄이 없으면 X32 기본값(입력 1–32 = 본체 단자 1–32)
  let route: (number | undefined)[] = [0, 8, 16, 24]
  const at = (n: number) => {
    if (!chans.has(n)) chans.set(n, { ch: n, lcd: '', color: 'OFF' })
    return chans.get(n)!
  }
  for (const line of text.split(/\r?\n/)) {
    const [addr, ...v] = tokens(line)
    let m = addr?.match(/^\/ch\/(\d\d)\/(config|preamp|mix)$/)
    if (m) {
      const c = at(Number(m[1]))
      if (m[2] === 'config') {
        c.lcd = v[0]?.trim() ?? ''
        c.color = v[2] ?? 'OFF'
        const n = Number(v[3])
        c.source = sourceName(n)
        c.input = n >= 1 && n <= 32 ? n : undefined
      } else if (m[2] === 'preamp') {
        c.lowCut = v[2] === 'ON' ? `${+Number(v[4]).toFixed(0)}Hz` : '끔'
      } else {
        c.fader = dbText(v[1])
      }
      continue
    }
    if (addr === '/config/routing/IN') route = v.slice(0, 4).map(routeBase)
    m = addr?.match(/^\/headamp\/(\d{3})$/)
    if (m) heads.set(Number(m[1]), { gain: dbText(v[0]), phantom: v[1] === 'ON' })
  }
  return [...chans.values()]
    .filter((c) => c.ch >= 1 && c.ch <= 32)
    .sort((a, b) => a.ch - b.ch)
    .map((c) => {
      const base = c.input ? route[Math.floor((c.input - 1) / 8)] : undefined
      const h = base === undefined ? undefined : heads.get(base + ((c.input! - 1) % 8))
      return h ? { ...c, gain: h.gain, phantom: h.phantom } : c
    })
}

/**
 * 씬 값으로 channels.yaml 을 새로 만든다. 씬에서 오는 칸(lcd·색·소스·48V·시작 값)은 씬으로 바꾸고,
 * 사람이 적은 칸(한국어 이름·종류·장비·사진·메모)은 그대로 둔다. 씬에 없는 채널도 지우지 않는다.
 * 이름 없는 빈 채널은 새로 넣지 않는다.
 */
export function mergeChannels(existing: Channel[], scene: SceneChannel[]): Channel[] {
  const old = new Map(existing.map((c) => [c.ch, c]))
  const out = new Map(existing.map((c) => [c.ch, c]))
  for (const s of scene) {
    const prev = old.get(s.ch)
    if (!prev && !s.lcd) continue // X32에서 이름도 안 붙인 빈 채널은 새로 만들지 않는다
    // 씬에 없는 값(예: 게인 줄이 없는 채널)은 원래 적어 둔 값을 지우지 않는다
    const start = Object.fromEntries(
      Object.entries({ gain: s.gain, lowCut: s.lowCut, fader: s.fader }).filter(([, v]) => v),
    )
    out.set(s.ch, {
      ch: s.ch,
      name: prev?.name ?? (s.lcd || `${s.ch}번 채널`),
      ...(s.lcd && { lcd: s.lcd }),
      ...(s.color !== 'OFF' && { color: s.color }),
      kind: prev?.kind ?? (s.input ? 'wired' : 'line'),
      ...(s.source && { source: s.source }),
      ...(prev?.device && { device: prev.device }),
      ...(s.phantom !== undefined
        ? { phantom: s.phantom }
        : prev?.phantom !== undefined && { phantom: prev.phantom }),
      ...((s.gain || s.lowCut || s.fader) && {
        start: { ...prev?.start, ...start },
      }),
      ...(prev?.photo && { photo: prev.photo }),
      ...(prev?.note && { note: prev.note }),
    })
  }
  return [...out.values()].sort((a, b) => a.ch - b.ch)
}
