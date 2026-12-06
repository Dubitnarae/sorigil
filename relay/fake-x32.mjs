// 시험용 가짜 X32: 질문에 답하고, /xremote 를 보낸 곳에 바뀐 값을 밀어 준다.
// 실행: node relay/fake-x32.mjs [포트 10023]. 입력창에 'mute 3', 'unmute 3', 'group 2', 'scene 1' 을 치면 바뀐다.
// 'level 3 0.5' 는 3번 채널 미터(0–1), 'gain 3 30' 은 3번 채널 프리앰프 게인(dB)을 바꾼다.
// 라우팅은 이 교회처럼 입력 1–16 = 본체 단자, 17–32 = AES50 A 무대 박스.
// 받은 메시지 중 인자가 있는 것(쓰기)이 오면 stderr 에 '쓰기 시도' 로 적는다(읽기 전용 시험용).
import dgram from 'node:dgram'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { decode, encode } from './osc.mjs'
import { headampOf } from './x32.mjs'

const two = (n) => String(n).padStart(2, '0')
const port = Number(process.argv[2] ?? 10023)
const vals = new Map() // 주소 → { t, v }
for (let c = 1; c <= 32; c++) {
  vals.set(`/ch/${two(c)}/config/name`, {
    t: 's',
    v: c <= 3 ? ['PASTOR', 'LEAD', 'MR'][c - 1] : '',
  })
  vals.set(`/ch/${two(c)}/mix/on`, { t: 'i', v: 1 })
  vals.set(`/ch/${two(c)}/mix/fader`, { t: 'f', v: 0.75 })
  vals.set(`/ch/${two(c)}/config/source`, { t: 'i', v: c })
}
const routing = [0, 1, 4, 5] // AN1-8 AN9-16 A1-8 A9-16
routing.forEach((v, i) =>
  vals.set(`/config/routing/IN/${['1-8', '9-16', '17-24', '25-32'][i]}`, { t: 'i', v }),
)
const three = (n) => String(n).padStart(3, '0')
const headamp = (c) => `/headamp/${three(headampOf(c, routing))}`
// 시작 게인은 채널 맵(channels.yaml start.gain)과 같게, 없으면 +24dB
const startGain = {}
const yaml = readFileSync(join(import.meta.dirname, '..', 'content', 'channels.yaml'), 'utf8')
for (const [, ch, body] of yaml.matchAll(/^- ch: (\d+)\r?\n((?:[ #].*\r?\n?)*)/gm)) {
  const g = body.match(/gain: ([+-]?[\d.]+)dB/)
  if (g) startGain[+ch] = +g[1]
}
for (let c = 1; c <= 32; c++) {
  vals.set(`${headamp(c)}/gain`, { t: 'f', v: ((startGain[c] ?? 24) + 12) / 72 })
  vals.set(`${headamp(c)}/phantom`, { t: 'i', v: c === 1 ? 1 : 0 })
}
const levels = Array.from({ length: 32 }, (_, i) => (i < 3 ? 0.3 : 0))
for (let g = 1; g <= 6; g++) vals.set(`/config/mute/${g}`, { t: 'i', v: 0 })
for (let d = 1; d <= 8; d++) {
  vals.set(`/dca/${d}/on`, { t: 'i', v: 1 })
  vals.set(`/dca/${d}/fader`, { t: 'f', v: 0.75 })
}
vals.set('/main/st/mix/on', { t: 'i', v: 1 })
vals.set('/main/st/mix/fader', { t: 'f', v: 0.75 })
vals.set('/-show/prepos/current', { t: 'i', v: 0 })
vals.set('/-show/showfile/scene/000/name', { t: 's', v: '주일예배' })
vals.set('/-show/showfile/scene/001/name', { t: 's', v: '수요예배' })
vals.set('/info', { t: 's', v: 'V2.07' })

const sock = dgram.createSocket('udp4')
const remotes = new Map() // 'ip:port' → { address, port }
const meterSubs = new Map() // 'ip:port' → { to, until }

sock.on('message', (buf, from) => {
  const { address, args } = decode(buf)
  if (address === '/xremote') return remotes.set(`${from.address}:${from.port}`, from)
  if (address === '/meters') {
    // 실제 X32 처럼 구독한 뒤 10초 동안 계속 보낸다
    meterSubs.set(`${from.address}:${from.port}`, { to: from, until: Date.now() + 10000 })
    return
  }
  if (args.length) {
    console.error(`쓰기 시도: ${address}`)
    return
  }
  const v = vals.get(address)
  if (v) sock.send(encode(address, [v]), from.port, from.address)
})

function sendMeters(to) {
  const blob = Buffer.alloc(4 + 96 * 4)
  blob.writeInt32LE(96, 0)
  for (let i = 0; i < 96; i++) blob.writeFloatLE(levels[i] ?? 0, 4 + i * 4)
  // 블롭 인자 하나짜리 OSC: 주소, ',b', 길이, 내용
  const head = encode('/meters/1')
  const tags = Buffer.from(',b\0\0')
  const len = Buffer.alloc(4)
  len.writeInt32BE(blob.length)
  sock.send(Buffer.concat([head.subarray(0, 12), tags, len, blob]), to.port, to.address)
}

setInterval(() => {
  for (const [k, s] of meterSubs) {
    if (Date.now() > s.until) meterSubs.delete(k)
    else sendMeters(s.to)
  }
}, 100).unref()

function change(address, value) {
  const v = vals.get(address)
  v.v = value
  for (const r of remotes.values()) sock.send(encode(address, [v]), r.port, r.address)
}

createInterface({ input: process.stdin }).on('line', (line) => {
  const [cmd, n, x] = line.trim().split(/\s+/)
  if (cmd === 'mute') change(`/ch/${two(+n)}/mix/on`, 0)
  else if (cmd === 'unmute') change(`/ch/${two(+n)}/mix/on`, 1)
  else if (cmd === 'group') change(`/config/mute/${+n}`, 1)
  else if (cmd === 'scene') change('/-show/prepos/current', +n)
  else if (cmd === 'level') levels[+n - 1] = +x
  else if (cmd === 'gain') change(`${headamp(+n)}/gain`, (+x + 12) / 72)
})

sock.bind(port, () => console.log(`가짜 X32 준비: UDP ${port}`))
