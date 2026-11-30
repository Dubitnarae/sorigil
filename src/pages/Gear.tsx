import PhotoSpots from '../components/PhotoSpots'
import { content } from '../content/load'

const { site, channels } = content
const kinds = { wireless: '무선', wired: '유선', line: '라인' }

export default function Gear() {
  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold">우리 장비</h1>
      <p className="text-zinc-400">{site.mixer.model}</p>

      <div className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-300">채널 맵</h2>
        {channels.map((c) => (
          <article key={c.ch} className="space-y-1 rounded-xl bg-zinc-900 p-4">
            <h3 className="flex flex-wrap items-baseline gap-x-2 text-lg font-bold">
              <span className="text-amber-400">{c.ch}번</span>
              {c.name}
              <span className="text-sm font-normal text-zinc-400">{kinds[c.kind]}</span>
            </h3>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-zinc-300">
              {c.lcd && (
                <>
                  <dt className="text-zinc-500">X32 이름</dt>
                  <dd>
                    {c.lcd}
                    {c.color && ` (색 ${c.color})`}
                  </dd>
                </>
              )}
              {(c.source || c.device) && (
                <>
                  <dt className="text-zinc-500">입력</dt>
                  <dd>{[c.source, c.device].filter(Boolean).join(' · ')}</dd>
                </>
              )}
              {c.phantom !== undefined && (
                <>
                  <dt className="text-zinc-500">48V</dt>
                  <dd>{c.phantom ? '켜기' : '끄기'}</dd>
                </>
              )}
              {c.start && (
                <>
                  <dt className="text-zinc-500">시작 값</dt>
                  <dd>
                    {[
                      c.start.gain && `게인 ${c.start.gain}`,
                      c.start.lowCut && `로우컷 ${c.start.lowCut}`,
                      c.start.fader && `페이더 ${c.start.fader}`,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </dd>
                </>
              )}
            </dl>
            {c.note && <p className="text-zinc-400">{c.note}</p>}
          </article>
        ))}
      </div>

      {site.scenes && (
        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-zinc-300">씬 목록</h2>
          <ul className="space-y-2">
            {site.scenes.map((s) => {
              const used = site.services.filter((v) => v.scene === s.number).map((v) => v.name)
              return (
                <li key={s.number} className="rounded-xl bg-zinc-900 p-4">
                  <span className="font-bold text-amber-400">{s.number}번</span> {s.name}
                  {(s.use || used.length > 0) && (
                    <p className="text-zinc-400">{s.use ?? `${used.join(', ')} 때 불러와요`}</p>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {site.photos?.map((p) => (
        <div key={p.id} className="space-y-2">
          <h2 className="text-lg font-semibold text-zinc-300">사진에서 찾기</h2>
          <p className="text-zinc-400">점을 누르면 이름이 보여요.</p>
          <PhotoSpots photo={p} />
        </div>
      ))}

      {site.power && (
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            { title: '전원 켜는 순서', steps: site.power.on },
            { title: '전원 끄는 순서', steps: site.power.off },
          ].map((p) => (
            <div key={p.title} className="space-y-2 rounded-xl bg-zinc-900 p-4">
              <h2 className="text-lg font-semibold text-zinc-300">{p.title}</h2>
              <ol className="list-decimal space-y-1 pl-6">
                {p.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
