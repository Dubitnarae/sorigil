import { useEffect, useState } from 'react'

// 화면 전체가 rem 단위라 html 글자 크기만 바꾸면 버튼·여백까지 같이 커진다
const sizes = [
  { label: '보통', px: 16 },
  { label: '크게', px: 19 },
  { label: '아주 크게', px: 22 },
]
const KEY = 'sorigil.fontSize'

export default function FontSizeButton() {
  const [i, setI] = useState(() => {
    const saved = Number(localStorage.getItem(KEY))
    return saved >= 0 && saved < sizes.length ? saved : 0
  })

  useEffect(() => {
    document.documentElement.style.fontSize = `${sizes[i].px}px`
    localStorage.setItem(KEY, String(i))
  }, [i])

  return (
    <button
      type="button"
      onClick={() => setI((i + 1) % sizes.length)}
      aria-label={`글자 크기: ${sizes[i].label}. 누르면 바뀌어요`}
      className="flex min-h-12 min-w-12 items-center gap-1 rounded-lg px-3 text-zinc-300 active:bg-zinc-800"
    >
      <span aria-hidden className="font-bold">
        가
      </span>
      <span className="text-sm">{sizes[i].label}</span>
    </button>
  )
}
