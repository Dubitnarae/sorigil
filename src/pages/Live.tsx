// Phase 4 실시간 연동(읽기 전용). 빼려면 이 파일·engine/live.ts·relay/ 와 App.tsx 라우트·Home.tsx 메뉴 한 줄을 지운다.
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { content } from '../content/load'
import { diagnose, faderText, parseMessage, type LiveState } from '../engine/live'

const watch = content.channels.map((c) => ({ ch: c.ch, name: c.name }))

/** 중계 주소: ?relay=IP:포트 가 있으면 그것, 없으면 이 앱을 내준 방송실 PC */
function relayUrl(param: string | null): string | undefined {
  if (param) return `ws://${param}/x32`
  if (location.protocol === 'http:') return `ws://${location.host}/x32`
}

function useRelay(url?: string) {
  const [state, setState] = useState<LiveState>()
  const [meters, setMeters] = useState<number[]>([])
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!url) return
    let ws: WebSocket
    let retry: ReturnType<typeof setTimeout>
    let alive = true
    const connect = () => {
      ws = new WebSocket(url)
      ws.onopen = () => setOpen(true)
      ws.onmessage = (e) => {
        const m = parseMessage(e.data)
        if (m.type === 'state') setState(m)
        else setMeters(m.levels)
      }
      ws.onclose = () => {
        setOpen(false)
        if (alive) retry = setTimeout(connect, 3000) // 중계를 나중에 켜도 저절로 붙는다
      }
    }
    connect()
    return () => {
      alive = false
      clearTimeout(retry)
      ws.close()
    }
  }, [url])
  return { state: open ? state : undefined, meters, open }
}

export default function Live() {
  const [params] = useSearchParams()
  const url = relayUrl(params.get('relay'))
  const { state, meters, open } = useRelay(url)

  if (!url)
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-bold">X32 실시간</h1>
        <p className="rounded-xl bg-zinc-900 p-4">
          이 화면은 방송실 PC의 중계 프로그램 주소(예: http://192.168.0.10:8080/sorigil/)로 열어야
          해요. 인터넷 주소(https)에서는 보안 규칙 때문에 방송실 PC에 붙을 수 없어요.
        </p>
      </section>
    )

  const problems = state?.connected ? diagnose(state, watch) : []
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">X32 실시간</h1>
      <p
        role="status"
        className={`rounded-xl p-4 font-semibold ${state?.connected ? 'bg-emerald-950' : 'bg-zinc-900'}`}
      >
        {!open
          ? '중계 프로그램에 연결되지 않았어요. 방송실 PC에서 중계 프로그램이 켜져 있는지 보세요. (3초마다 다시 시도해요)'
          : !state?.connected
            ? '중계 프로그램은 켜져 있지만 X32가 답하지 않아요. X32 전원과 네트워크 선을 보세요.'
            : `X32 연결됨 · 지금 씬: ${state.scene.name || '(이름 없음)'}`}
      </p>
      <p className="text-sm text-zinc-400">읽기만 해요. 이 화면에서 X32 값을 바꾸지 않아요.</p>

      {state?.connected && (
        <>
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-zinc-300">확인할 곳</h2>
            {problems.length ? (
              problems.map((p) => (
                <p key={p} className="rounded-xl bg-red-950 p-4 text-lg font-semibold">
                  {p}
                </p>
              ))
            ) : (
              <p className="rounded-xl bg-zinc-900 p-4">
                MUTE·뮤트 그룹·페이더에서 이상한 곳이 안 보여요.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-zinc-300">우리 채널</h2>
            {watch.map((w) => {
              const c = state.channels.find((x) => x.ch === w.ch)
              if (!c) return null
              const level = meters[w.ch - 1] ?? 0
              return (
                <div key={w.ch} className="rounded-xl bg-zinc-900 p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span>
                      <b className="text-amber-400">{w.ch}번</b> {w.name}
                    </span>
                    <span
                      className={c.on ? 'tabular-nums text-zinc-300' : 'font-bold text-red-400'}
                    >
                      {c.on ? `${faderText(c.fader)}dB` : 'MUTE'}
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-800" aria-hidden>
                    <div
                      className="h-full bg-emerald-500"
                      style={{ width: `${Math.min(1, level) * 100}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>

          <div className="flex flex-wrap gap-2" aria-label="뮤트 그룹">
            {state.muteGroups.map((on, i) => (
              <span
                key={i}
                className={`rounded-lg px-3 py-2 ${on ? 'bg-red-700 font-bold' : 'bg-zinc-800 text-zinc-400'}`}
              >
                뮤트 그룹 {i + 1} {on ? '켜짐' : '꺼짐'}
              </span>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
