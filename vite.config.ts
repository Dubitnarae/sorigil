/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: '/sorigil/', // GitHub Pages 주소 https://dubitnarae.github.io/sorigil/
  plugins: [react(), tailwindcss()],
  test: { include: ['src/**/*.test.ts'] }, // e2e/는 Playwright가 돌린다
})
