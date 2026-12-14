import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { fs: { allow: [fileURLToPath(new URL('./', import.meta.url)), fileURLToPath(new URL('../../shared', import.meta.url))] }, port: 5173, strictPort: true, proxy: { '/api': 'http://127.0.0.1:4000' } },
})
