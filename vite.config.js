import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'nora-game-entry',
      // Directly opening the source ZIP uses the bundled copy. Vite always runs the source.
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          const shortcut = /<script id="offline-entry">[^<]*<\/script>/
          if (!shortcut.test(html)) throw new Error('Missing game entry')
          return html.replace(shortcut, '<script type="module" src="/src/main.js"></script>')
        },
      },
    },
    viteSingleFile(),
  ],
  build: { target: 'es2022', chunkSizeWarningLimit: 4500, reportCompressedSize: false },
})
