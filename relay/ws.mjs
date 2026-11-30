// 아주 작은 WebSocket 서버(RFC 6455): 서버 → 앱 글자 보내기만 한다. 앱이 보내는 것은 닫기·핑만 처리.
// shortcut: 앱에서 받는 데이터가 없어 조각난 프레임은 다루지 않는다. 앱이 무언가 보내게 되면 'ws' 패키지로 바꾼다.
import { createHash } from 'node:crypto'

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'

function frame(opcode, payload) {
  const n = payload.length
  const head =
    n < 126 ? Buffer.from([0x80 | opcode, n]) : n < 65536 ? Buffer.alloc(4) : Buffer.alloc(10)
  if (n >= 126) {
    head[0] = 0x80 | opcode
    if (n < 65536) {
      head[1] = 126
      head.writeUInt16BE(n, 2)
    } else {
      head[1] = 127
      head.writeBigUInt64BE(BigInt(n), 2)
    }
  }
  return Buffer.concat([head, payload])
}

/** httpServer 의 path 로 오는 WebSocket 을 받는다. onOpen(send) 는 새 연결마다 불린다. 모두에게 보내는 함수를 돌려준다. */
export function attachWebSocket(httpServer, path, onOpen) {
  const clients = new Set()
  httpServer.on('upgrade', (req, socket) => {
    const key = req.headers['sec-websocket-key']
    if (new URL(req.url, 'http://x').pathname !== path || !key) return socket.destroy()
    const accept = createHash('sha1')
      .update(key + GUID)
      .digest('base64')
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
        `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
    )
    socket.setNoDelay(true)
    const send = (text) => socket.writable && socket.write(frame(1, Buffer.from(text)))
    clients.add(send)
    socket.on('data', (buf) => {
      const op = buf[0] & 0x0f
      if (op === 8) socket.end(frame(8, Buffer.alloc(0)))
      else if (op === 9) {
        // 핑: 마스크를 풀어 같은 내용으로 퐁
        const len = buf[1] & 0x7f
        const mask = buf.subarray(2, 6)
        const data = Buffer.from(buf.subarray(6, 6 + len).map((b, i) => b ^ mask[i % 4]))
        socket.write(frame(10, data))
      }
    })
    const drop = () => clients.delete(send)
    socket.on('close', drop)
    socket.on('error', drop)
    onOpen(send)
  })
  return (text) => {
    for (const send of clients) send(text)
  }
}
