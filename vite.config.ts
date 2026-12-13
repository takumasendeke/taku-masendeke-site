import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// GitHub Pages serves project sites from /<repo-name>/.
// The deploy workflow sets BASE_PATH; local dev uses "/".
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      // glinui ships one un-tree-shakeable barrel (Radix, cmdk, sonner…). We only use
      // the Liquid Glass hook, so resolve it directly to keep the bundle lean.
      '@glinui/liquid-glass': fileURLToPath(new URL('./node_modules/@glinui/ui/dist/lib/use-liquid-glass.js', import.meta.url)),
    },
  },
})
