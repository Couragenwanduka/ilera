import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// In live mode the browser calls /api on this dev server, which forwards to
// Spring Boot. That avoids CORS, which the backend does not configure.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    port: 5180,
    proxy: {
      '/api': { target: process.env.API_TARGET ?? 'http://localhost:8080', changeOrigin: true },
      // Call signalling (WebSocket) goes to the calls service.
      '/calls': { target: process.env.CALLS_TARGET ?? 'http://localhost:4443', ws: true },
    },
  },
})
