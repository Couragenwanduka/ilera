import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Staff app: doctors first, then nurses, pharmacy and admin. Demo data only for now.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5190 },
})
