import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'

// Staff app: doctors first, then nurses, pharmacy and admin.
// In live mode the browser calls /api on this dev server, which forwards to Spring Boot,
// so the backend needs no CORS setup.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: 5190,
      proxy: { '/api': { target: env.API_TARGET ?? 'http://localhost:8080', changeOrigin: true },
        // Call signalling (WebSocket) goes to the calls service.
        '/calls': { target: env.CALLS_TARGET ?? 'http://localhost:4443', ws: true } },
    },
  }
})
