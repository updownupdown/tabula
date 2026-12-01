import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
// GitHub Pages serves the app from /tabula/. Override with BASE=/ for a custom domain.
const base = process.env.BASE ?? '/tabula/';
// Build number shown in Settings: the Actions run number on deploys, "dev" locally.
const BUILD = process.env.GITHUB_RUN_NUMBER ?? 'dev';
const COMMIT = (process.env.GITHUB_SHA ?? '').slice(0, 7);
export default defineConfig({
    define: { __BUILD__: JSON.stringify(BUILD), __COMMIT__: JSON.stringify(COMMIT), __BUILT_AT__: JSON.stringify(new Date().toISOString()) },
    base,
    plugins: [
        react(),
        VitePWA({
            registerType: 'prompt',
            includeAssets: ['icon.svg', 'apple-touch-icon.png'],
            manifest: {
                name: 'Tabula',
                short_name: 'Tabula',
                description: 'Logic puzzles proven unique by a solver, and traditional board games against the computer.',
                theme_color: '#F6F3EC',
                background_color: '#F6F3EC',
                display: 'standalone',
                orientation: 'portrait',
                start_url: '.',
                scope: '.',
                icons: [
                    { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
                    { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
                    { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
                ],
            },
            workbox: {
                globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
            },
        }),
    ],
    test: {
        include: ['src/**/*.test.ts'],
    },
});
