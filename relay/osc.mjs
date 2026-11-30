// OSC 1.0 메시지 만들기·읽기(X32 가 쓰는 s·i·f·b 만). 의존성 없이 Node Buffer 로.

const pad4 = (n) => (n + 3) & ~3

function str(s) {
  const b = Buffer.alloc(pad4(Buffer.byteLength(s) + 1)) // 끝에 0 을 하나 이상
  b.write(s)
  return b
}

/** args: [{ t: 's' | 'i' | 'f', v }] */
export function encode(address, args = []) {
  const parts = [str(address), str(',' + args.map((a) => a.t).join(''))]
  for (const a of args) {
    if (a.t === 's') parts.push(str(a.v))
    else {
      const b = Buffer.alloc(4)
      if (a.t === 'i') b.writeInt32BE(a.v)
      else b.writeFloatBE(a.v)
      parts.push(b)
    }
  }
  return Buffer.concat(parts)
}

function readStr(buf, at) {
  const end = buf.indexOf(0, at)
  if (end < 0) throw new Error('OSC 글자 끝이 없음')
  return [buf.toString('utf8', at, end), pad4(end + 1)]
}

/** { address, args: [string | number | Buffer] } */
export function decode(buf) {
  let [address, at] = readStr(buf, 0)
  let tags = ','
  if (at < buf.length) [tags, at] = readStr(buf, at)
  const args = []
  for (const t of tags.slice(1)) {
    if (t === 's') {
      let s
      ;[s, at] = readStr(buf, at)
      args.push(s)
    } else if (t === 'i') {
      args.push(buf.readInt32BE(at))
      at += 4
    } else if (t === 'f') {
      args.push(buf.readFloatBE(at))
      at += 4
    } else if (t === 'b') {
      const n = buf.readInt32BE(at)
      args.push(buf.subarray(at + 4, at + 4 + n))
      at = pad4(at + 4 + n)
    } else throw new Error(`모르는 OSC 형식 ${t}`)
  }
  return { address, args }
}
