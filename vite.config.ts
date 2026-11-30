import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: '/sorigil/', // GitHub Pages 주소 https://dubitnarae.github.io/sorigil/
  plugins: [react()],
})
