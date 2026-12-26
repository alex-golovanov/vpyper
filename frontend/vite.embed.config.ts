import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Publish a browser module for a host that already provides React and the typefaces.
// Keep drawings as separate files so picking one never downloads the entire library.
export default defineConfig({
  base: './',
  publicDir: false,
  define: { 'import.meta.env.VITE_PRECOMPUTED': JSON.stringify('1') },
  plugins: [
    react(),
    {
      name: 'embedded-styles',
      enforce: 'pre',
      transform(code, id) {
        if (!id.endsWith('.css')) return
        return code
          .replace(/@font-face\s*\{[^}]*\}/g, '')
          .replaceAll(':root', '.vpyper')
          .replace(/(?<![\w-])body\b/g, '.vpyper')
      },
    },
  ],
  build: {
    outDir: 'dist/embed',
    cssCodeSplit: false,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: 'src/embed.tsx',
      preserveEntrySignatures: 'strict',
      external: [/^react(?:-dom)?(?:\/|$)/],
      output: {
        entryFileNames: 'index.js',
        assetFileNames: asset => asset.names[0]?.endsWith('.css') ? 'style.css' : 'assets/[name][extname]',
      },
    },
  },
})
