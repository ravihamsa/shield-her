import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves this repo under /shield-her/ instead of /. The Pages
// workflow sets GITHUB_PAGES=true so production builds use that subpath,
// while local dev builds keep serving from /.
const isPages = process.env.GITHUB_PAGES === 'true';
const basePath = isPages ? '/shield-her/' : '/';

// In dev, /api is proxied to the Java backend so VITE_API_URL is optional locally.
export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'SHIELD HER - Personal Safety',
        short_name: 'SHIELD HER',
        description: 'Emergency SOS, safety timer, voice SOS and trusted contacts. Works offline.',
        theme_color: '#6d1230',
        background_color: '#fff7f9',
        display: 'standalone',
        orientation: 'portrait',
        start_url: basePath,
        scope: basePath,
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,ico,png}'],
        navigateFallback: `${basePath}index.html`,
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: { cacheName: 'pages' }
          }
        ]
      }
    })
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:8080', changeOrigin: true }
    }
  }
});
