import { curve, type Filter } from '../engine/biquad'

const W = 320
const H = 160
const RANGE = 15 // ±dB
const LO = Math.log10(20)
const SPAN = Math.log10(20000) - LO
const x = (f: number) => ((Math.log10(f) - LO) / SPAN) * W
const y = (db: number) => H / 2 - (Math.max(-RANGE, Math.min(RANGE, db)) / RANGE) * (H / 2)
const path = (pts: { f: number; db: number }[]) =>
  pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.f).toFixed(1)},${y(p.db).toFixed(1)}`).join('')

const grid = [
  { f: 100, t: '100' },
  { f: 1000, t: '1k' },
  { f: 10000, t: '10k' },
]

/** 조정 전(0dB 평평한 선)과 조정 후 주파수 응답. search 범위는 옅게 칠한다. */
export default function EqCurve({ filter, search }: { filter: Filter; search: [number, number] }) {
  return (
    <svg
      viewBox={`0 0 ${W} ${H + 16}`}
      role="img"
      aria-label="조정 전후 주파수 응답 곡선"
      className="w-full rounded-lg bg-zinc-950"
    >
      <rect
        x={x(search[0])}
        width={Math.max(2, x(search[1]) - x(search[0]))}
        height={H}
        className="fill-amber-500/15"
      />
      {grid.map((g) => (
        <g key={g.f}>
          <line x1={x(g.f)} x2={x(g.f)} y2={H} className="stroke-zinc-800" />
          <text x={x(g.f)} y={H + 12} textAnchor="middle" className="fill-zinc-500 text-[10px]">
            {g.t}Hz
          </text>
        </g>
      ))}
      {[RANGE, -RANGE].map((d) => (
        <text key={d} x={2} y={y(d) + (d > 0 ? 10 : -3)} className="fill-zinc-500 text-[10px]">
          {d > 0 ? '+' : ''}
          {d}dB
        </text>
      ))}
      <line x2={W} y1={y(0)} y2={y(0)} className="stroke-zinc-500" />
      <path d={path(curve([filter]))} fill="none" className="stroke-amber-400" strokeWidth={2.5} />
    </svg>
  )
}
