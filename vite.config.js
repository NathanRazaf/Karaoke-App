import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Link previews need the full address of their picture. Netlify gives the site's address as URL.
process.env.VITE_SITE_URL ??= process.env.URL ?? ''

// Pages opened from this computer or from a phone on the same Wi-Fi reach the backend through here
const proxy = { '/api': process.env.BACKEND ?? 'http://127.0.0.1:5000' }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
})
