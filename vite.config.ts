import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  server: { port: 5191, strictPort: true },
  preview: { port: 4191, strictPort: true },
  define: {
    __BUILD__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icons/*.png'],
      manifest: {
        name: 'FluentPath',
        short_name: 'English Lab',
        description:
          'Small apps. Real impact. Free apps, practical tools and interactive product demos FluentPath.',
        theme_color: '#f8fafc',
        background_color: '#0b192c',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        id: '/',
        lang: 'en',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['index.html', 'assets/**/*.{js,css}', 'wallpapers/*.svg', 'miniapps/**/*.{html,js,json,pdf}'],
        // Speed Reader's recordings, covers and alignment runtime (~70 MB) are cached
        // on first use instead of being downloaded by every Mini install.
        globIgnores: ['miniapps/speed-reader/vendor/alignment/**'],
        maximumFileSizeToCacheInBytes: 25 * 1024 * 1024,
        navigateFallbackDenylist: [/^\/miniapps\//],
        runtimeCaching: [
          {
            urlPattern: ({ sameOrigin, url }) =>
              sameOrigin && /^\/miniapps\/speed-reader\/(media|vendor\/alignment)\//.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'speed-reader-assets',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 200, purgeOnQuotaError: true },
            },
          },
        ],
      },
    }),
  ],
})
