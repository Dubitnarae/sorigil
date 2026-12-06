// X32 읽기 전용 연결: 값을 묻고(인자 없는 OSC), /xremote 로 바뀐 값을 받아 상태를 만든다.
// 꼭 지킬 것: X32 에 값을 쓰는 메시지는 보내지 않는다(CLAUDE.md 규칙 8). send() 가 허용 목록으로 막는다.
import dgram from 'node:dgram'
import { decode, encode } from './osc.mjs'

export const CHANNELS = 32
export const MUTE_GROUPS = 6
export const DCAS = 8
const two = (n) => String(n).padStart(2, '0')
const three = (n) => String(n).padStart(3, '0')

/** X32 페이더 값(0–1) → dB. X32 문서의 4구간 직선 */
export function faderToDb(f) {
  if (f >= 0.5) return f * 40 - 30
  if (f >= 0.25) return f * 80 - 50
  if (f >= 0.0625) return f * 160 - 70
  if (f > 0) return f * 480 - 90
  return -Infinity
}

/** 보내도 되는 메시지: 인자 없는 질문, 그리고 미터 구독(/meters "/meters/1") */
export function isReadOnly(address, args = []) {
  if (args.length === 0) return true
  return (
    address === '/meters' && args.length === 1 && args[0].t === 's' && args[0].v === '/meters/1'
  )
}

/** X32 프리앰프 게인 값(0–1) → dB(-12 ~ +60 직선), 0.5dB 단위 */
export const headampToDb = (f) => Math.round((f * 72 - 12) * 2) / 2

export const ROUTE_BLOCKS = ['1-8', '9-16', '17-24', '25-32']

/**
 * 입력 라우팅 번호(/config/routing/IN/1-8 등의 값) → 그 묶음 첫 단자의 headamp 번호.
 * 0–3 = 본체 AN(000–031), 4–9 = AES50 A(032–079), 10–15 = AES50 B(080–127), 그 밖(CARD 등)은 프리앰프 없음.
 * src/engine/x32scene.ts routeBase 와 같은 규칙.
 */
export function routeBase(e) {
  if (e >= 0 && e <= 3) return e * 8
  if (e >= 4 && e <= 9) return 32 + (e - 4) * 8
  if (e >= 10 && e <= 15) return 80 + (e - 10) * 8
}

/** 채널 입력 소스(1–32 = 입력 N) → headamp 번호. 프리앰프가 없으면 undefined */
export function headampOf(source, routing) {
  if (!(source >= 1 && source <= 32)) return
  const base = routeBase(routing[Math.floor((source - 1) / 8)])
  return base === undefined ? undefined : base + ((source - 1) % 8)
}

/** 처음에 물어볼 주소 */
export function queries() {
  const q = ['/info', '/-show/prepos/current', '/main/st/mix/on', '/main/st/mix/fader']
  for (const b of ROUTE_BLOCKS) q.push(`/config/routing/IN/${b}`)
  for (let c = 1; c <= CHANNELS; c++)
    q.push(
      `/ch/${two(c)}/config/name`,
      `/ch/${two(c)}/mix/on`,
      `/ch/${two(c)}/mix/fader`,
      `/ch/${two(c)}/config/source`,
    )
  for (let g = 1; g <= MUTE_GROUPS; g++) q.push(`/config/mute/${g}`)
  for (let d = 1; d <= DCAS; d++) q.push(`/dca/${d}/on`, `/dca/${d}/fader`)
  return q
}

export function emptyState() {
  return {
    connected: false,
    scene: { index: -1, name: '' },
    main: { on: true, fader: 0 },
    channels: Array.from({ length: CHANNELS }, (_, i) => ({
      ch: i + 1,
      name: '',
      on: true,
      fader: 0,
      source: 0, // 입력 소스 번호(1–32 = 입력 N)
      headamp: null, // 프리앰프 번호, 없으면 null
      gain: null, // 프리앰프 게인 dB, 모르면 null
      phantom: null,
    })),
    routing: [0, 1, 2, 3], // X32 기본값: 입력 1–32 = 본체 단자
    headamps: {}, // 받은 프리앰프 값 { 번호: { gain, phantom } }
    muteGroups: Array(MUTE_GROUPS).fill(false),
    dca: Array.from({ length: DCAS }, (_, i) => ({ n: i + 1, on: true, fader: 0 })),
  }
}

/**
 * 받은 OSC 하나를 상태에 반영한다. 바뀌었으면 true, 새로 물어볼 주소가 있으면 ask 에 넣는다.
 * 미터는 따로 돌려준다.
 */
export function apply(state, { address, args }, ask = []) {
  const v = args[0]
  let m
  // 라우팅·소스가 바뀌면 채널마다 프리앰프 번호를 다시 정하고, 모르는 프리앰프 값은 묻는다
  const relink = () => {
    for (const c of state.channels) {
      const h = headampOf(c.source, state.routing) ?? null
      c.headamp = h
      const known = h === null ? undefined : state.headamps[h]
      c.gain = known?.gain ?? null
      c.phantom = known?.phantom ?? null
      if (h !== null && !known) {
        state.headamps[h] = {}
        ask.push(`/headamp/${three(h)}/gain`, `/headamp/${three(h)}/phantom`)
      }
    }
  }
  if ((m = address.match(/^\/ch\/(\d\d)\/config\/name$/))) state.channels[+m[1] - 1].name = v
  else if ((m = address.match(/^\/ch\/(\d\d)\/config\/source$/))) {
    state.channels[+m[1] - 1].source = v
    relink()
  } else if ((m = address.match(/^\/config\/routing\/IN\/(\d+-\d+)$/))) {
    const i = ROUTE_BLOCKS.indexOf(m[1])
    if (i < 0) return false
    state.routing[i] = v
    relink()
  } else if ((m = address.match(/^\/headamp\/(\d{3})\/(gain|phantom)$/))) {
    const h = +m[1]
    const val = m[2] === 'gain' ? headampToDb(v) : v === 1
    ;(state.headamps[h] ??= {})[m[2]] = val
    for (const c of state.channels) if (c.headamp === h) c[m[2]] = val
  } else if ((m = address.match(/^\/ch\/(\d\d)\/mix\/on$/))) state.channels[+m[1] - 1].on = v === 1
  else if ((m = address.match(/^\/ch\/(\d\d)\/mix\/fader$/)))
    state.channels[+m[1] - 1].fader = faderToDb(v)
  else if ((m = address.match(/^\/config\/mute\/(\d)$/))) state.muteGroups[+m[1] - 1] = v === 1
  else if ((m = address.match(/^\/dca\/(\d)\/on$/))) state.dca[+m[1] - 1].on = v === 1
  else if ((m = address.match(/^\/dca\/(\d)\/fader$/))) state.dca[+m[1] - 1].fader = faderToDb(v)
  else if (address === '/main/st/mix/on') state.main.on = v === 1
  else if (address === '/main/st/mix/fader') state.main.fader = faderToDb(v)
  else if (address === '/-show/prepos/current') {
    state.scene = { index: v, name: '' }
    if (v >= 0) ask.push(`/-show/showfile/scene/${three(v)}/name`)
  } else if ((m = address.match(/^\/-show\/showfile\/scene\/(\d{3})\/name$/))) {
    if (+m[1] === state.scene.index) state.scene.name = v
  } else return false
  return true
}

/** /meters/1 블롭: 안쪽은 리틀 엔디언(개수 int32, 다음에 float32 들). 앞 32개가 입력 채널(0–1) */
export function meterLevels(blob) {
  const n = blob.readInt32LE(0)
  const out = []
  for (let i = 0; i < Math.min(n, CHANNELS); i++) out.push(blob.readFloatLE(4 + i * 4))
  return out
}

/** X32 에 붙어 상태가 바뀔 때마다 onState, 미터가 올 때마다 onMeters 를 부른다 */
export function connectX32({ host, port = 10023, onState, onMeters, log = console.log }) {
  const sock = dgram.createSocket('udp4')
  const state = emptyState()
  let lastReply = 0

  const send = (address, args = []) => {
    if (!isReadOnly(address, args)) throw new Error(`읽기 전용 위반: ${address}`)
    sock.send(encode(address, args), port, host)
  }
  sock.on('message', (buf) => {
    let msg
    try {
      msg = decode(buf)
    } catch {
      return // 모르는 꾸러미는 버린다
    }
    lastReply = Date.now()
    if (!state.connected) {
      state.connected = true
      log(`X32(${host}) 연결됨`)
      for (const q of queries()) send(q)
    }
    if (msg.address === '/meters/1' && msg.args[0] instanceof Buffer)
      return onMeters?.(meterLevels(msg.args[0]))
    const ask = []
    if (apply(state, msg, ask)) onState(state)
    for (const a of ask) send(a)
  })
  sock.on('error', (e) => log(`UDP 오류: ${e.message}`))

  // X32 는 /xremote·미터 구독을 10초 뒤 끊으므로 8초마다 다시 한다
  const renew = () => {
    send('/xremote')
    send('/meters', [{ t: 's', v: '/meters/1' }])
    send('/info')
    if (state.connected && Date.now() - lastReply > 12000) {
      state.connected = false
      log(`X32(${host}) 응답 없음`)
      onState(state)
    }
  }
  sock.bind(0, () => {
    renew()
    for (const q of queries()) send(q)
  })
  const timer = setInterval(renew, 8000)
  return {
    state,
    close() {
      clearInterval(timer)
      sock.close()
    },
  }
}
