import { useState } from 'react'
import { content } from '../content/load'
import type { Site } from '../content/schema'

type Photo = NonNullable<Site['photos']>[number]

/** 장비 사진 위에 위치 표시 점을 찍는다. highlight 지점은 깜빡여 강조하고, 점을 누르면 이름이 뜬다. */
export default function PhotoSpots({ photo, highlight }: { photo: Photo; highlight?: string }) {
  const [picked, setPicked] = useState(highlight)
  const label = photo.hotspots.find((h) => h.id === picked)?.label
  return (
    <figure className="space-y-2">
      <div className="relative">
        <img src={import.meta.env.BASE_URL + photo.file} alt="" className="w-full rounded-lg" />
        {photo.hotspots.map((h) => (
          <button
            key={h.id}
            type="button"
            aria-label={h.label}
            aria-pressed={picked === h.id}
            onClick={() => setPicked(h.id)}
            style={{ left: `${h.x}%`, top: `${h.y}%` }}
            // 점은 작아도 누르는 영역은 48px
            className="absolute flex size-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
          >
            <span
              className={`block rounded-full border-2 border-white ${
                h.id === highlight
                  ? 'size-6 animate-pulse bg-amber-500 ring-4 ring-amber-400/60'
                  : 'size-4 bg-sky-500/80'
              }`}
            />
          </button>
        ))}
      </div>
      {label && <figcaption className="text-lg font-semibold text-amber-400">{label}</figcaption>}
    </figure>
  )
}

/** 위치 표시 id 로 그 점이 있는 사진을 찾아 강조해 보여준다. 없으면 아무것도 그리지 않는다. */
export function HotspotPhoto({ id }: { id: string }) {
  const photo = content.site.photos?.find((p) => p.hotspots.some((h) => h.id === id))
  return photo ? <PhotoSpots photo={photo} highlight={id} /> : null
}
