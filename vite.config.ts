import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'BILLION H 485/140 — MC600AM 3D Armoire Digital Twin',
          short_name: 'MC600 3D',
          description:
            'توأم رقمي ثلاثي الأبعاد لخزانة التحكم الكهربائية لآلة حقن الباكيليت BILLION H 485/140 (MC600AM · LRS-350-24 · EK112T · KM1/KM2 · DELTA VFD-VJ) يعمل دون إنترنت.',
          theme_color: '#0d1219',
          background_color: '#0d1219',
          display: 'standalone',
          orientation: 'any',
          dir: 'rtl',
          lang: 'ar',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: [
            '**/*.{js,css,html,ico,png,svg,webp,woff,woff2}',
            'assets/aistudio/Screenshot_20261203-025955_Gallery_593d59aa.jpg',
            'assets/aistudio/Screenshot_20261203-025939_Gallery_dbac58fc.jpg',
            'assets/aistudio/Screenshot_20261202-205640_Gallery_d38b2624.jpg',
            'assets/aistudio/ek112t_real_front.jpg',
            'assets/aistudio/delta_vfd_vj_real.jpg',
            'assets/aistudio/delta_vfd_vj_open_pcb.jpg',
            'assets/aistudio/Screenshot_20261202-201942_Gallery_cfb1d266.jpg',
            'assets/aistudio/Screenshot_20261202-201934_Gallery_24e915a1.jpg',
            'assets/aistudio/Screenshot_20261202-201924_Gallery_0b140030.jpg',
            'assets/aistudio/Screenshot_20261202-201918_Gallery_a9085060.jpg',
            'assets/aistudio/Screenshot_20261202-202212_Google_719228ef.jpg',
            'assets/aistudio/20261203_155332_197b211d.jpg',
            'assets/aistudio/Screenshot_20261203-153104_Chrome_Dev_aeedf8f1.jpg',
            'assets/aistudio/20261203_155306_159d6dea.jpg',
            'assets/aistudio/Screenshot_20261203-145438_Gallery_f2935830.jpg',
            'assets/aistudio/billion_outputs_table.jpg',
            'assets/aistudio/Screenshot_20261205-115000_Google_263d053c.jpg',
            'assets/aistudio/Screenshot_20261205-114811_Google_c75384dd.jpg',
            'assets/aistudio/Screenshot_20261205-114931_Google_2a6f9ac5.jpg',
            'assets/aistudio/lube_pump_junction_box.jpg',
          ],
          globIgnores: ['**/*.heic', '**/*.pdf'],
          navigateFallback: '/index.html',
          runtimeCaching: [
            {
              urlPattern: ({url}) => url.pathname.startsWith('/assets/aistudio/'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'cabinet-reference-media',
                expiration: {
                  maxEntries: 30,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
