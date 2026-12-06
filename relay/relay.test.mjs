// node --test relay/  (npm run test:relay)
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { test } from 'node:test'
import { decode, encode } from './osc.mjs'
import {
  apply,
  emptyState,
  faderToDb,
  headampOf,
  headampToDb,
  isReadOnly,
  meterLevels,
  queries,
} from './x32.mjs'

test('OSC 만들기·읽기', () => {
  const buf = encode('/ch/01/config/name', [
    { t: 's', v: 'PASTOR' },
    { t: 'i', v: -2 },
    { t: 'f', v: 0.75 },
  ])
  assert.equal(buf.length % 4, 0)
  assert.deepEqual(decode(buf), { address: '/ch/01/config/name', args: ['PASTOR', -2, 0.75] })
  assert.deepEqual(decode(encode('/xremote')), { address: '/xremote', args: [] })
})

test('페이더 값 → dB (X32 4구간)', () => {
  assert.equal(faderToDb(1), 10)
  assert.equal(faderToDb(0.75), 0)
  assert.equal(faderToDb(0.5), -10)
  assert.equal(faderToDb(0.25), -30)
  assert.equal(faderToDb(0.0625), -60)
  assert.equal(faderToDb(0), -Infinity)
})

test('읽기 전용: 인자 있는 메시지는 미터 구독만 허용', () => {
  for (const q of queries()) assert.ok(isReadOnly(q))
  assert.ok(isReadOnly('/xremote'))
  assert.ok(isReadOnly('/meters', [{ t: 's', v: '/meters/1' }]))
  assert.ok(!isReadOnly('/ch/01/mix/on', [{ t: 'i', v: 0 }]))
  assert.ok(!isReadOnly('/-action/goscene', [{ t: 'i', v: 1 }]))
})

test('받은 값으로 상태 만들기, 씬이 바뀌면 이름을 묻는다', () => {
  const s = emptyState()
  apply(s, { address: '/ch/03/mix/on', args: [0] })
  apply(s, { address: '/config/mute/2', args: [1] })
  apply(s, { address: '/dca/1/fader', args: [0.5] })
  const ask = []
  apply(s, { address: '/-show/prepos/current', args: [4] }, ask)
  apply(s, { address: '/-show/showfile/scene/004/name', args: ['주일예배'] })
  assert.equal(s.channels[2].on, false)
  assert.equal(s.muteGroups[1], true)
  assert.equal(s.dca[0].fader, -10)
  assert.deepEqual(ask, ['/-show/showfile/scene/004/name'])
  assert.deepEqual(s.scene, { index: 4, name: '주일예배' })
  assert.equal(apply(s, { address: '/ch/01/eq/1/f', args: [0.5] }), false)
})

test('라우팅·소스로 프리앰프를 찾아 게인을 묻는다(이 교회: 17–32 = AES50 A)', () => {
  assert.equal(headampToDb(0), -12)
  assert.equal(headampToDb(1), 60)
  assert.equal(headampToDb(0.5), 24)
  const routing = [0, 1, 4, 5]
  assert.equal(headampOf(1, routing), 0)
  assert.equal(headampOf(16, routing), 15)
  assert.equal(headampOf(17, routing), 32)
  assert.equal(headampOf(33, routing), undefined) // AUX 는 프리앰프 없음
  assert.equal(headampOf(1, [16, 1, 2, 3]), undefined) // CARD

  const s = emptyState()
  const ask = []
  apply(s, { address: '/config/routing/IN/17-24', args: [4] }, ask)
  apply(s, { address: '/ch/18/config/source', args: [17] }, ask)
  assert.equal(s.channels[17].headamp, 32)
  assert.ok(ask.includes('/headamp/032/gain') && ask.includes('/headamp/032/phantom'))
  apply(s, { address: '/headamp/032/gain', args: [0.5] })
  apply(s, { address: '/headamp/032/phantom', args: [1] })
  assert.equal(s.channels[17].gain, 24)
  assert.equal(s.channels[17].phantom, true)
  // 같은 프리앰프를 쓰는 다른 채널은 다시 묻지 않고 값을 받는다
  const again = []
  apply(s, { address: '/ch/19/config/source', args: [17] }, again)
  assert.equal(s.channels[18].gain, 24)
  assert.ok(!again.includes('/headamp/032/gain'))
})

test('미터 블롭(리틀 엔디언)', () => {
  const b = Buffer.alloc(4 + 40 * 4)
  b.writeInt32LE(40)
  b.writeFloatLE(0.5, 4)
  const lv = meterLevels(b)
  assert.equal(lv.length, 32)
  assert.equal(lv[0], 0.5)
})

// 가짜 X32 ⇄ 중계 ⇄ WebSocket 끝까지
const run = (file, args, env = {}) =>
  spawn(process.execPath, [join(import.meta.dirname, file), ...args], {
    env: { ...process.env, ...env },
  })
const until = (fn, ms = 5000) =>
  new Promise((ok, fail) => {
    const t0 = Date.now()
    const tick = () =>
      fn() ? ok() : Date.now() - t0 > ms ? fail(new Error('시간 초과')) : setTimeout(tick, 10)
    tick()
  })

test('가짜 X32 에서 MUTE 를 누르면 1초 안에 앱에 온다, 쓰기는 보내지 않는다', async (t) => {
  const xPort = 20000 + Math.floor(Math.random() * 10000)
  const wPort = xPort + 1
  const fake = run('fake-x32.mjs', [String(xPort)])
  let writes = ''
  fake.stderr.on('data', (d) => (writes += d))
  await new Promise((ok) => fake.stdout.once('data', ok))
  const relay = run('server.mjs', ['127.0.0.1', String(wPort)], { X32_PORT: String(xPort) })
  t.after(() => {
    relay.kill()
    fake.kill()
  })
  await new Promise((ok) => relay.stdout.once('data', ok))

  let state
  let meters
  const ws = new WebSocket(`ws://127.0.0.1:${wPort}/x32`)
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.type === 'state') state = m
    else meters = m.levels
  }
  await until(
    () =>
      state?.connected && state.channels[0].name === 'PASTOR' && state.scene.name === '주일예배',
  )
  assert.equal(state.channels[2].on, true)
  assert.equal(state.channels[0].fader, 0)
  await until(() => state.channels[16].gain === 25 && state.channels[0].phantom === true)
  assert.equal(state.channels[16].headamp, 32)
  await until(() => meters)
  assert.equal(meters.length, 32)

  const t0 = Date.now()
  fake.stdin.write('mute 3\n')
  await until(() => state.channels[2].on === false, 1000)
  t.diagnostic(`MUTE 반영 ${Date.now() - t0}ms`)

  fake.stdin.write('group 2\nscene 1\n')
  await until(() => state.muteGroups[1] && state.scene.name === '수요예배', 1000)

  fake.stdin.write('gain 17 30\nlevel 5 0.5\n')
  await until(() => state.channels[16].gain === 30 && meters[4] === 0.5, 1000)
  ws.close()
  assert.equal(writes, '')
})
