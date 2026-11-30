import { useRegisterSW } from 'virtual:pwa-register/react'

// 새 버전이 배포되면 하단 탭 위에 알림을 띄운다. 누르기 전까지는 지금 화면을 그대로 둔다.
export default function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!needRefresh) return null
  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-24 z-20 mx-auto flex max-w-3xl items-center gap-2 px-4"
    >
      <div className="flex flex-1 items-center gap-2 rounded-xl border border-amber-500/50 bg-zinc-900 p-3 shadow-lg">
        <span className="flex-1">새 버전이 있어요.</span>
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          className="min-h-12 rounded-lg px-3 text-zinc-400 active:bg-zinc-800"
        >
          나중에
        </button>
        <button
          type="button"
          onClick={() => updateServiceWorker(true)}
          className="min-h-12 rounded-lg bg-amber-500 px-4 font-bold text-zinc-950 active:bg-amber-400"
        >
          새로고침
        </button>
      </div>
    </div>
  )
}
