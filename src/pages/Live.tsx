// Phase 4 실시간 연동(읽기 전용). 빼려면 이 파일·engine/live.ts·relay/ 와 App.tsx 라우트·Home.tsx 메뉴 한 줄을 지운다.
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { content } from '../content/load'
import {
  clipWarnings,
  DEFAULT_TARGET,
  diagnose,
  faderText,
  gainAdvice,
  gainNumber,
  parseMessage,
  toDbfs,
  trackClips,
  type LiveState,
  type Watch,
} from '../engine/live'

const watch: Watch[] = content.channels.map((c) => ({
  ch: c.ch,
  name: c.name,
  startGain: gainNumber(c.start?.gain),
}))
const target = content.site.mixer.gainTarget ?? DEFAULT_TARGET
const MEASURE_SEC = 15
const gainText = (g: number) => `${g > 0 ? '+' : ''}${g}dB`

/** 중계 주소: ?relay=IP:포트 가 있으면 그것, 없으면 이 앱을 내준 방송실 PC */
function relayUrl(param: string | null): string | undefined {
  if (param) return `ws://${param}/x32`
  if (location.protocol === 'http:') return `ws://${location.host}/x32`
}

function useRelay(url?: string) {
  const [state, setState] = useState<LiveState>()
  const [meters, setMeters] = useState<number[]>([])
  const [open, setOpen] = useState(false)
  const [clips, setClips] = useState<Record<number, number[]>>({})
  const hits = useRef<Record<number, number[]>>({})
  const peaksRef = useRef<number[]>([]) // 채널별 최고 미터 값(게인 도우미가 비운다)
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
        else {
          setMeters(m.levels)
          peaksRef.current = m.levels.map((l, i) => Math.max(l, peaksRef.current[i] ?? 0))
          hits.current = trackClips(hits.current, m.levels, Date.now())
          setClips(hits.current)
        }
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
  return { state: open ? state : undefined, meters, clips, peaksRef, open }
}

/** 사운드체크 게인 도우미: 소리를 내는 동안 미터 최고값을 모아 게인을 얼마나 돌릴지 알려 준다(값은 바꾸지 않음) */
function GainHelper({
  state,
  peaksRef,
}: {
  state: LiveState
  peaksRef: React.RefObject<number[]>
}) {
  const [ch, setCh] = useState(watch[0]?.ch ?? 1)
  const [left, setLeft] = useState(0) // 남은 초, 0 이면 측정 안 함
  const [peak, setPeak] = useState<number>()
  const measuring = left > 0

  useEffect(() => {
    if (!measuring) return
    const t = setTimeout(() => {
      setPeak(toDbfs(peaksRef.current[ch - 1] ?? 0))
      setLeft(left - 1)
    }, 1000)
    return () => clearTimeout(t)
  }, [measuring, left, ch, peaksRef])

  const gain = state.channels.find((c) => c.ch === ch)?.gain
  const advice = !measuring && peak !== undefined ? gainAdvice(peak, target) : undefined
  const to =
    advice?.by !== undefined && gain != null
      ? gain + (advice.kind === 'down' ? -advice.by : advice.by)
      : undefined
  return (
    <div className="space-y-3 rounded-xl bg-zinc-900 p-4">
      <h2 className="text-lg font-semibold text-zinc-300">사운드체크 게인 도우미</h2>
      <label className="block">
        <span className="text-sm text-zinc-400">채널</span>
        <select
          className="mt-1 block w-full rounded-lg bg-zinc-800 p-3"
          value={ch}
          disabled={measuring}
          onChange={(e) => {
            setCh(Number(e.target.value))
            setPeak(undefined)
          }}
        >
          {watch.map((w) => (
            <option key={w.ch} value={w.ch}>
              {w.ch}번 {w.name}
            </option>
          ))}
        </select>
      </label>
      <p className="text-sm text-zinc-400">
        지금 게인 {gain != null ? gainText(gain) : '모름'}. 버튼을 누르고 {MEASURE_SEC}초 동안 예배
        때처럼(가장 크게 부를 때처럼) 소리를 내 주세요.
      </p>
      <button
        className="w-full rounded-xl bg-amber-600 p-3 text-lg font-bold disabled:opacity-60"
        disabled={measuring}
        onClick={() => {
          peaksRef.current = []
          setPeak(undefined)
          setLeft(MEASURE_SEC)
        }}
      >
        {measuring ? `듣는 중… ${left}초` : '소리 듣기 시작'}
      </button>
      {peak !== undefined && (
        <p className="tabular-nums text-zinc-300">
          가장 큰 소리 {peak === -Infinity ? '-∞' : peak.toFixed(1)}dBFS (적당: {target.low} ~{' '}
          {target.high})
        </p>
      )}
      {advice && (
        <p
          role="status"
          className={`rounded-xl p-4 text-lg font-semibold ${advice.kind === 'ok' ? 'bg-emerald-950' : 'bg-amber-950'}`}
        >
          {advice.text}
          {to !== undefined && ` (${gainText(gain!)} → 약 ${gainText(to)})`}
        </p>
      )}
      <p className="text-sm text-zinc-400">
        앱은 알려 주기만 해요. 게인은 X32 에서 손으로 돌려 주세요.
      </p>
    </div>
  )
}

export default function Live() {
  const [params] = useSearchParams()
  const url = relayUrl(params.get('relay'))
  const { state, meters, clips, peaksRef, open } = useRelay(url)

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

  const problems = state?.connected
    ? [...diagnose(state, watch), ...clipWarnings(clips, watch)]
    : []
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
                MUTE·뮤트 그룹·페이더·게인에서 이상한 곳이 안 보여요.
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
                      {c.gain != null && (
                        <span className="ml-2 text-sm text-zinc-400">
                          게인 {gainText(c.gain)}
                          {c.phantom && ' · 48V'}
                        </span>
                      )}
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

          <GainHelper state={state} peaksRef={peaksRef} />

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
