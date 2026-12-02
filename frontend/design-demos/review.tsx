import { useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { examples } from '../src/examples'
import type { Example } from '../src/examples'
import Icon from '../src/Icon'
import Player from '../src/Player'
import { useDrawing, download } from '../src/useDrawing'
import '../src/index.css'
import '../src/App.css'
import './theme.css'
import './review.css'

type Layout = 'worktable' | 'cabinet' | 'reader'
const layout = document.body.dataset.layout as Layout
const openingDrawing: Record<Layout, string> = {
  worktable: 'woven-cube', cabinet: 'tidal-contours', reader: 'guilloche-rosette',
}
const defaultExample = examples.find(e => e.id === openingDrawing[layout])!

function PenMark() {
  return <svg className="pen-mark" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
    <path d="m8 22 2-8L23 2l6 6-13 12-8 2Zm2-8 6 6m4-15 6 6M8 22l-5 5h16l4-4h5"/>
  </svg>
}

function Library({ active, choose }: { active: string | null; choose: (example: Example) => void }) {
  return <section className="library" aria-label="Example drawings">
    <h2>Example drawings</h2>
    <div className="studies">{examples.map(example => <button key={example.id} type="button" className="study"
      aria-pressed={active === example.id} onClick={() => choose(example)}>
      <span className="swatch"><img src={example.url} alt="" /></span>
      <span className="study-type"><strong>{example.title}</strong><small>{example.detail}</small></span>
    </button>)}</div>
  </section>
}

function Review() {
  const { job, open, busy, error } = useDrawing(defaultExample)
  const file = useRef<HTMLInputElement>(null)
  const current = examples.find(s => s.id === job?.exampleId)
  const title = current?.title ?? job?.name ?? 'Drawing'
  const controls = <div className="file-actions">
    <button className="open-file" onClick={() => file.current?.click()}><Icon name="upload"/>Open SVG</button>
    <button disabled={!job || !!busy} onClick={() => job && download(job)}><Icon name="download"/>Export SVG</button>
  </div>
  const library = <Library active={job?.exampleId ?? null} choose={open}/>
  const status = busy ? 'Opening ' + busy + '…' : error
  const picker = <label className="reader-picker">Drawing<select aria-label="Example drawing" value={current?.id ?? ''} onChange={e=>{
    const sample=examples.find(s=>s.id===e.target.value)
    if(sample) void open(sample)
  }}><option value="" disabled>Uploaded SVG</option>{examples.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label>
  return <main className="edition" onDragOver={e=>e.preventDefault()} onDrop={e=>{
    e.preventDefault(); const dropped=e.dataTransfer.files[0]; if(dropped) void open(dropped)
  }}>
    <input ref={file} type="file" hidden accept=".svg,image/svg+xml" aria-label="Open SVG file" onChange={e=>{
      const selected=e.target.files?.[0]; e.target.value=''; if(selected) void open(selected)
    }} />
    <header className="edition-header">
      <div className="tool-name"><PenMark/>{layout==='reader' ? <span>Pen plotter</span> : <h1>Pen plotter</h1>}</div>
      {layout==='reader' ? picker : controls}
    </header>
    {status && <p className="notice" role={error && !busy ? 'alert' : 'status'}>{status}{error && job && ' The previous drawing is still open.'}</p>}
    <div className="edition-body">
      {layout==='cabinet' && library}
      <section className="active-print" aria-label="Active drawing">
        <div className="print-heading">{layout==='reader' ? <h1>{title}</h1> : <h2>{title}</h2>}
          {layout==='worktable' ? <div className="quick-picker">{picker}</div> : current && <p>{current.description}</p>}</div>
        {job && <Player key={job.revision} job={job} foldDetails={layout!=='worktable'} />}
      </section>
      {layout==='reader' && <footer>{controls}</footer>}
      {layout==='worktable' && library}
    </div>
  </main>
}
createRoot(document.getElementById('root')!).render(<Review/>)
