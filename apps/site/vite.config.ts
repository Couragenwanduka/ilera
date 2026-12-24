import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Public website for hospitals. One page, no sign-in.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5170 },
})
