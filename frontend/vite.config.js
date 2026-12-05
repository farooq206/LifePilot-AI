
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { env } from 'node:process'

export default defineConfig({
  // Allow local previews from synced folders to cache outside OneDrive.
  cacheDir: env.LIFEPILOT_VITE_CACHE_DIR || 'node_modules/.vite',
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})
