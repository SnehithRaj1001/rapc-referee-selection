import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // Automatically expose on the local network (0.0.0.0)
    proxy: {
      '/uploads': 'http://localhost:5000',
      '/api': 'http://localhost:5000',
    }
  }
})
