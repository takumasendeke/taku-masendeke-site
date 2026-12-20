import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { seo } from './vite.seo.ts'

// The public address, with a trailing slash. The deploy workflow passes SITE_URL: the address
// GitHub Pages reports (https://<user>.github.io/<repo>/, or the custom domain once one is set),
// unless the SITE_URL repository variable overrides it. The base path follows from it.
// BASE_PATH still sets the base directly (local checks); plain `npm run dev` serves from "/".
const site = (() => {
  const url = new URL(process.env.SITE_URL || 'https://takumasendeke.github.io/taku-masendeke-site/')
  if (url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') url.protocol = 'https:'
  if (!url.pathname.endsWith('/')) url.pathname += '/'
  return url.href
})()
const base = process.env.BASE_PATH ?? (process.env.SITE_URL ? new URL(site).pathname : '/')

export default defineConfig({
  base,
  plugins: [react(), tailwindcss(), seo(site, base, process.env.GOOGLE_SITE_VERIFICATION)],
  build: {
    // The only chunk over 500 kB is three.js (about 540 kB), shared by the cover's shard engine and
    // the Worldview point cloud, both lazy and fetched at idle; everything else on the first load
    // is in the main file (~490 kB).
    chunkSizeWarningLimit: 720,
  },
  resolve: {
    alias: {
      // glinui ships one un-tree-shakeable barrel (Radix, cmdk, sonner…). We only use
      // the Liquid Glass hook, so resolve it directly to keep the bundle lean.
      '@glinui/liquid-glass': fileURLToPath(new URL('./node_modules/@glinui/ui/dist/lib/use-liquid-glass.js', import.meta.url)),
    },
  },
})
