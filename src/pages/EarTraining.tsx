// Phase 3 귀 훈련(봉사자 교육용). 빼려면 이 파일, App.tsx 라우트 한 줄, Home.tsx 메뉴 한 줄을 지운다.
import { useEffect, useRef, useState } from 'react'
import { BOOST_DB, BOOST_Q, makeQuestion, pinkNoise } from '../engine/ear'
import { hz } from '../engine/eq'

const btn = 'min-h-14 rounded-xl px-4 text-lg font-semibold'

/** 핑크 노이즈 → 피킹 EQ → 작은 볼륨. 처음 누를 때 만든다(브라우저는 사용자가 눌러야 소리를 낸다) */
function useNoise() {
  const ref = useRef<{ ctx: AudioContext; eq: BiquadFilterNode; src?: AudioBufferSourceNode }>(
    undefined,
  )
  useEffect(() => () => void ref.current?.ctx.close(), [])

  const play = (freq: number, boosted: boolean) => {
    if (!ref.current) {
      const ctx = new AudioContext()
      const eq = new BiquadFilterNode(ctx, { type: 'peaking', Q: BOOST_Q })
      const vol = new GainNode(ctx, { gain: 0.15 })
      eq.connect(vol).connect(ctx.destination)
      ref.current = { ctx, eq }
    }
    const a = ref.current
    a.eq.frequency.value = freq
    a.eq.gain.value = boosted ? BOOST_DB : 0
    if (!a.src) {
      const buf = a.ctx.createBuffer(1, a.ctx.sampleRate * 4, a.ctx.sampleRate)
      buf.copyToChannel(pinkNoise(buf.length) as Float32Array<ArrayBuffer>, 0)
      a.src = new AudioBufferSourceNode(a.ctx, { buffer: buf, loop: true })
      a.src.connect(a.eq)
      a.src.start()
    }
    a.ctx.resume()
  }
  const stop = () => {
    ref.current?.src?.stop()
    if (ref.current) ref.current.src = undefined
  }
  return { play, stop }
}

export default function EarTraining() {
  const [q, setQ] = useState(() => makeQuestion())
  const [picked, setPicked] = useState<number>()
  const [score, setScore] = useState({ right: 0, total: 0 })
  const [playing, setPlaying] = useState<'flat' | 'boost'>()
  const noise = useNoise()

  const listen = (boost: boolean) => {
    noise.play(q.answer, boost)
    setPlaying(boost ? 'boost' : 'flat')
  }
  const answer = (c: number) => {
    if (picked !== undefined) return
    setPicked(c)
    setScore((s) => ({ right: s.right + (c === q.answer ? 1 : 0), total: s.total + 1 }))
  }
  const next = () => {
    setQ(makeQuestion())
    setPicked(undefined)
    if (playing) noise.play(q.answer, false) // 다음 문제는 원래 소리부터
    setPlaying(playing && 'flat')
  }

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">귀 훈련</h1>
      <p className="rounded-xl border border-amber-500/50 p-4 text-amber-200">
        이어폰이나 작은 스피커로, 소리를 작게 시작하세요. 예배당 스피커로 틀지 마세요.
      </p>
      <p className="text-zinc-300">
        ‘바뀐 소리’는 한 대역을 +{BOOST_DB}dB 올린 소리예요. 두 소리를 번갈아 듣고 어느 대역인지
        골라 보세요.
      </p>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          aria-pressed={playing === 'flat'}
          onClick={() => listen(false)}
          className={`${btn} ${playing === 'flat' ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-800'}`}
        >
          원래 소리
        </button>
        <button
          type="button"
          aria-pressed={playing === 'boost'}
          onClick={() => listen(true)}
          className={`${btn} ${playing === 'boost' ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-800'}`}
        >
          바뀐 소리
        </button>
      </div>
      {playing && (
        <button
          type="button"
          onClick={() => (noise.stop(), setPlaying(undefined))}
          className={`${btn} w-full bg-zinc-800`}
        >
          멈추기
        </button>
      )}

      <h2 className="text-lg font-semibold text-zinc-300">어느 대역이 올라갔을까요?</h2>
      <div className="grid grid-cols-2 gap-2">
        {q.choices.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => answer(c)}
            className={`${btn} ${
              picked === undefined
                ? 'bg-zinc-800'
                : c === q.answer
                  ? 'bg-emerald-700'
                  : c === picked
                    ? 'bg-red-800'
                    : 'bg-zinc-900 text-zinc-500'
            }`}
          >
            {hz(c)}
          </button>
        ))}
      </div>

      {picked !== undefined && (
        <div role="status" className="space-y-3 rounded-xl bg-zinc-900 p-4">
          <p className="text-lg font-bold">
            {picked === q.answer ? '맞았어요!' : `아쉬워요. 정답은 ${hz(q.answer)}예요.`}
          </p>
          <button
            type="button"
            onClick={next}
            className={`${btn} w-full bg-amber-500 text-zinc-950`}
          >
            다음 문제
          </button>
        </div>
      )}
      <p className="text-zinc-400">
        맞힌 수 {score.right} / {score.total}
      </p>
    </section>
  )
}
