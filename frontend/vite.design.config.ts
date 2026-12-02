import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url))
export default defineConfig({
  root: fromHere('./design-demos/'),
  base: './',
  publicDir: fromHere('./public/'),
  plugins: [react()],
  build: {
    outDir: fromHere('./dist/design-demos/'),
    emptyOutDir: true,
    rollupOptions: {
      input: ['index', 'worktable', 'cabinet', 'reader'].map(name => fromHere('./design-demos/' + name + '.html')),
    },
  },
})
