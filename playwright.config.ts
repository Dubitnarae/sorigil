import { defineConfig } from '@playwright/test'

// 기준 화면: 360px 폭 안드로이드 폰(CLAUDE.md 규칙 4)
export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: 'http://localhost:5199/sorigil/', viewport: { width: 360, height: 740 } },
  webServer: {
    command: 'npx vite --port 5199 --strictPort',
    url: 'http://localhost:5199/sorigil/',
    reuseExistingServer: true,
  },
})
