import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative base keeps the production build portable on GitHub Pages
// project sites (https://<user>.github.io/<repo>/) and custom domains.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
})
