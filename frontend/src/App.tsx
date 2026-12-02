import { useRef, useState } from 'react'
import Player from './Player'
import Icon from './Icon'
import { examples as samples } from './examples'
import { useDrawing, download } from './useDrawing'
import './App.css'

function App() {
  const { job, open, busy, error } = useDrawing()
  const [dragging, setDragging] = useState(false)
  const dragDepth = useRef(0)
  const input = useRef<HTMLInputElement>(null)
  return <main onDragOver={e => e.preventDefault()} onDragEnter={e => {
    if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); dragDepth.current++; setDragging(true) }
  }} onDragLeave={() => { dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDragging(false) }}
    onDrop={e => { e.preventDefault(); dragDepth.current = 0; setDragging(false); if (e.dataTransfer.files[0]) void open(e.dataTransfer.files[0]) }}>
    <header className="topbar"><div className="topline"><span className="brand"><Icon name="mark" />vpyper</span><span className="product">Plot workspace</span></div></header>
    <div className="workspace">
      <div className="heading"><div><h1>Plot preview</h1><p>Inspect stroke order and pen travel before plotting.</p></div>
        <div className="actions">
          <button className="open-btn" onClick={() => input.current?.click()}><Icon name="upload" />Open SVG</button>
          <input ref={input} hidden type="file" accept=".svg,image/svg+xml" aria-label="Open SVG file" onChange={e => {
            const file = e.target.files?.[0]; e.target.value = ''; if (file) void open(file)
          }} />
          <button className="export-btn" disabled={!job || !!busy} onClick={() => job && download(job)}><Icon name="download" />Export SVG</button>
        </div>
      </div>
      <div className="document-line">
        <span className="document-name"><Icon name="file" />{busy ? 'Preparing ' + busy + '…' : job?.name ?? 'No drawing loaded'}</span>
        <label className="sample-picker">Examples <select aria-label="Open example" value="" onChange={e => {
          const sample = samples.find(s => s.name === e.target.value); if (sample) void open(sample)
        }}><option value="" disabled>Choose…</option>{samples.map(s => <option key={s.name} value={s.name}>{s.title}</option>)}</select></label>
      </div>
      {error && <div role="alert" className="error">{error}{job && ' The previous drawing is still open.'}</div>}
      {job ? <Player key={job.revision} job={job} /> : <div className="empty" role="status">{busy ? 'Preparing plot preview…' : 'Open an SVG or choose an example to begin.'}</div>}
    </div>
    {dragging && <div className="drop-overlay">Drop SVG to preview</div>}
  </main>
}
export default App
