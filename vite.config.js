import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' agar hasil build bisa ditaruh di hosting mana pun, termasuk subfolder.
export default defineConfig({ base: './', plugins: [react()], build: { chunkSizeWarningLimit: 1200 } })
