import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import { strictCspStyles } from './src/app/strict-csp-plugin.ts';
import { content } from './src/content/vite-plugin.ts';

export default defineConfig({
  plugins: [
    svelte(), content(), strictCspStyles(),
    VitePWA({
      // Never reloads by itself, someone may be in the middle of a boss fight.
      registerType: 'prompt',
      injectRegister: null,
      manifest: {
        name: 'CodeHack',
        short_name: 'CodeHack',
        description: 'C# lernen als Spiel, direkt im Browser.',
        lang: 'de',
        display: 'standalone',
        start_url: '/',
        background_color: '#08090a',
        theme_color: '#08090a',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{html,js,css,wasm,svg,png,woff2}'],
        globIgnores: ['prototype.html', 'assets/prototype-*'],
        // These names change with their content, so the browser's cache can be trusted.
        dontCacheBustURLsMatching: /\.[a-z0-9]{10}\.\w+$|^assets\//,
        navigateFallbackDenylist: [/^\/prototype/],
        // Roslyn alone has 5.5 MB before compression.
        maximumFileSizeToCacheInBytes: 8_000_000,
      },
    }),
  ],
  // Vite would otherwise bundle style-mod before the plugin sees it.
  optimizeDeps: { exclude: ['style-mod'] },
  worker: { format: 'es' },
  // prototype.html measures speed and gives the tests direct access to the C# runner.
  build: {
    // The CSP forbids data: addresses.
    assetsInlineLimit: 0,
    rollupOptions: { input: { index: 'index.html', prototype: 'prototype.html' } },
  },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
