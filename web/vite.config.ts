import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// En développement, /jf est relayé vers le serveur Jellyfin (même origine, pas de CORS).
const JELLYFIN_URL = process.env.JELLYFIN_URL ?? 'http://localhost:8096'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/jf': { target: JELLYFIN_URL, changeOrigin: true, rewrite: (p) => p.replace(/^\/jf/, '') },
    },
  },
  build: { chunkSizeWarningLimit: 900 },
})
