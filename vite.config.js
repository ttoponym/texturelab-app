import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/texturelab-app/', // <-- MUST match your GitHub repository name exactly!
  plugins: [react()],
})