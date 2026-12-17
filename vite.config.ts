import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    // Never open the developer's signed-in workspace during local regression tests.
    env: { VITE_DATA_MODE: 'device', VITE_USE_EMULATORS: 'false', VITE_GOOGLE_CLIENT_ID: '' },
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
  },
})
