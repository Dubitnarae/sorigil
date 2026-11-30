// public/icon.svg로 설치 아이콘 PNG를 만든다. 아이콘 그림을 바꿨을 때만 다시 실행한다.
// 실행: node scripts/make-icons.ts (이미 설치된 Playwright 크로미움 사용)
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const svg = readFileSync('public/icon.svg', 'utf8')
const sizes: Record<string, number> = {
  'pwa-192.png': 192,
  'pwa-512.png': 512,
  'apple-touch-icon.png': 180,
}

const browser = await chromium.launch()
for (const [name, size] of Object.entries(sizes)) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(
    `<body style="margin:0">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body>`,
  )
  await page.screenshot({ path: `public/${name}` })
  await page.close()
}
await browser.close()
