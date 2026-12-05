import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/** Yalnızca production build — Vite dev sunucusuna meta CSP eklenmez */
const PROD_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "img-src 'self' data: blob:",
  "media-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "connect-src 'self'",
].join('; ')

export default defineConfig(({ command }) => ({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'html-csp-production-only',
      transformIndexHtml(html) {
        if (command !== 'build') {
          return html
        }
        return html.replace(
          /<head>/i,
          `<head>\n    <meta http-equiv="Content-Security-Policy" content="${PROD_CSP}" />`,
        )
      },
    },
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    proxy: {
      // Asıl yerel API: XAMPP Apache → http://tarifler.local
      // (kurulum: backend/apache-vhost.example.conf + setup-apache.ps1)
      // 100 MB video: uzun timeout; gövde stream edilir
      '/api': {
        target: 'http://tarifler.local',
        changeOrigin: true,
        cookieDomainRewrite: '',
        timeout: 600_000,
        proxyTimeout: 600_000,
      },
      '/uploads': {
        target: 'http://tarifler.local',
        changeOrigin: true,
        timeout: 600_000,
        proxyTimeout: 600_000,
      },
    },
  },
}))
