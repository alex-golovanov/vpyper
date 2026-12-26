import { createRoot } from 'react-dom/client'
import App from './App'
import type { DrawingHost } from './useDrawing'

const drawings = import.meta.glob<string>('../public/precomputed/*.json', {
  import: 'default',
  query: '?url',
  eager: true,
})

export function mount(container: HTMLElement, options: Omit<DrawingHost, 'container' | 'drawingUrl'>) {
  container.classList.add('vpyper')
  const root = createRoot(container, { onUncaughtError: options.onError })
  const host: DrawingHost = {
    ...options,
    container,
    drawingUrl: name => drawings['../public/precomputed/' + name],
  }
  root.render(<App host={host} />)
  // A React host can be in its own commit when it detaches this container.
  return { destroy: () => queueMicrotask(() => root.unmount()) }
}
