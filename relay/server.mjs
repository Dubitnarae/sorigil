// 소리길 X32 중계 프로그램(Phase 4, 읽기 전용)
// X32 ⇄ OSC(UDP 10023) ⇄ 이 프로그램 ⇄ WebSocket(/x32) ⇄ 앱. 앱 빌드(dist/)도 같은 주소로 내준다.
// 실행: node relay/server.mjs <X32 IP> [포트 8080]   예) node relay/server.mjs 192.168.0.64
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { attachWebSocket } from './ws.mjs'
import { connectX32 } from './x32.mjs'

const [host, portArg] = process.argv.slice(2)
if (!host) {
  console.error('X32 IP 주소를 적어 주세요. 예) node relay/server.mjs 192.168.0.64')
  console.error('X32 화면 SETUP → network 탭에서 IP 를 볼 수 있어요.')
  process.exit(1)
}
const port = Number(portArg ?? process.env.PORT ?? 8080)
const x32Port = Number(process.env.X32_PORT ?? 10023) // 가짜 X32 시험용
const dist = join(import.meta.dirname, '..', 'dist')

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
}

// 앱은 /sorigil/ 아래에 빌드되어 있다(vite base)
const http = createServer((req, res) => {
  const url = new URL(req.url, 'http://x')
  if (url.pathname === '/') return res.writeHead(302, { location: '/sorigil/' }).end()
  if (!url.pathname.startsWith('/sorigil/')) return res.writeHead(404).end()
  let file = normalize(join(dist, decodeURIComponent(url.pathname.slice('/sorigil/'.length))))
  if (!file.startsWith(dist)) return res.writeHead(403).end() // ../ 로 밖을 읽지 못하게
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(dist, 'index.html')
  if (!existsSync(file))
    return res.writeHead(503).end('앱 빌드가 없어요. npm run build 를 먼저 하세요.')
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' })
  createReadStream(file).pipe(res)
})

let lastState = ''
const broadcast = attachWebSocket(http, '/x32', (send) => lastState && send(lastState))

let pending
const x32 = connectX32({
  host,
  port: x32Port,
  // 바뀐 값이 몰려 와도 50ms 에 한 번만 보낸다(1초 안 반영에는 충분)
  onState(state) {
    clearTimeout(pending)
    pending = setTimeout(() => {
      lastState = JSON.stringify({ type: 'state', ...state })
      broadcast(lastState)
    }, 50)
  },
  onMeters: (levels) => broadcast(JSON.stringify({ type: 'meters', levels })),
})

http.listen(port, () => {
  console.log(`소리길 중계 시작: X32 ${host}:${x32Port}`)
  console.log(`방송실 기기에서 http://이 PC의 IP:${port}/sorigil/#/live 를 여세요.`)
})
process.on('SIGINT', () => {
  x32.close()
  http.close()
  process.exit(0)
})
