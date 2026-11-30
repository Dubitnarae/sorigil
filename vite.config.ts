/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }

export default defineConfig({
  base: '/sorigil/', // GitHub Pages 주소 https://dubitnarae.github.io/sorigil/
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt', // 새 버전은 사용자가 '새로고침'을 눌러야 바뀐다(예배 중 화면이 갑자기 바뀌지 않게)
      workbox: {
        // 콘텐츠 YAML은 JS 안에 들어가므로 이 목록이면 앱 전체가 오프라인으로 열린다
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,webp,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024, // Pretendard 글꼴이 기본 한도(2MB)를 넘는다
      },
      manifest: {
        name: '소리길 — 방송실 음향 도우미',
        short_name: '소리길',
        lang: 'ko',
        theme_color: '#09090b',
        background_color: '#09090b',
        display: 'standalone',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] }, // e2e/는 Playwright가 돌린다
})
