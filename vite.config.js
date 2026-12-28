import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/autopark-3d-simulation/',
  plugins: [react()],
  build: {
    target: 'esnext',
  },
})
