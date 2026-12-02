import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url))
export default defineConfig({
  root: fromHere('./design-demos/'),
  base: './',
  plugins: [react(), {
    name: 'review-theme',
    transformIndexHtml() {
      return [{ tag: 'script', children: readFileSync(fromHere('./design-demos/theme.js'), 'utf8'), injectTo: 'head-prepend' }]
    },
  }],
  build: {
    outDir: fromHere('./dist/design-demos/'),
    emptyOutDir: true,
    rollupOptions: {
      input: ['index', 'worktable', 'cabinet', 'reader'].map(name => fromHere('./design-demos/' + name + '.html')),
    },
  },
})
