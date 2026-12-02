import { createRoot } from 'react-dom/client'
import App from '../src/App'

const layout = document.body.dataset.layout
if (layout !== 'worktable' && layout !== 'reader' && layout !== 'cabinet') {
  throw new Error('Unknown plot preview layout')
}
createRoot(document.getElementById('root')!).render(<App layout={layout} />)
