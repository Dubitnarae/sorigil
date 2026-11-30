import { NavLink } from 'react-router'

// 아이콘은 24px 선 그림(외부 아이콘 파일 없이 오프라인 동작)
const tabs = [
  { to: '/', label: '홈', icon: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10' },
  { to: '/check', label: '체크', icon: 'M9 11l3 3 8-8M4 4h11M4 12h3M4 20h16' },
  { to: '/trouble', label: '문제 해결', icon: 'M12 3l10 18H2zM12 10v5M12 18v.5' },
  { to: '/gear', label: '장비', icon: 'M4 6h16M4 12h16M4 18h16M8 4v4M16 10v4M10 16v4' },
]

export default function TabBar() {
  return (
    <nav
      aria-label="주요 화면"
      className="fixed inset-x-0 bottom-0 border-t border-zinc-800 bg-zinc-900 pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-3xl grid-cols-4">
        {tabs.map((t) => (
          <li key={t.to}>
            <NavLink
              to={t.to}
              end={t.to === '/'}
              className={({ isActive }) =>
                `flex min-h-16 flex-col items-center justify-center gap-1 text-sm ${
                  isActive ? 'font-semibold text-amber-400' : 'text-zinc-400'
                }`
              }
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="size-6"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={t.icon} />
              </svg>
              {t.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
