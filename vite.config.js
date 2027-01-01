import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';
import { memoryStore, vault } from './src/engine/vault.js';

// Build-Stempel für die Einstellungen: zeigt am Handy, welche Version läuft.
const commit = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7)
  || (() => { try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'lokal'; } })();
const built = new Date().toLocaleString('de-AT', { timeZone: 'Europe/Vienna', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

// Sicherung lokal ausprobieren: dieselben Regeln wie api/backup.js, abgelegt im Arbeitsspeicher.
function localVault() {
  const store = memoryStore();
  const use = (server) => {
    server.middlewares.use('/api/backup', async (req, res) => {
      let s = '';
      for await (const c of req) s += c;
      const [status, out] = await vault(store, JSON.parse(s || '{}'), { from: 'lokal' }).catch(() => [500, {}]);
      res.statusCode = status;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify(out));
    });
  };
  return { name: 'spur-sicherung-lokal', configureServer: use, configurePreviewServer: use };
}

// Alles lokal: Schrift, Icons und Inhalte werden mitgebündelt und vom
// Service Worker vorgeladen. Es gibt keine Requests an fremde Server.
export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(`${built} (${commit})`) },
  plugins: [
    react(),
    localVault(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      registerType: 'autoUpdate',
      injectRegister: false,
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,webmanifest,mp3}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
      manifest: {
        id: './',
        name: 'spur',
        short_name: 'spur',
        description: 'Gedächtnistraining: Zuhören und Lesen, mit Miro.',
        lang: 'de',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#FFFFFF',
        background_color: '#5B4BE1',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
