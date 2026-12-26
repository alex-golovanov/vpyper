import { useEffect, useRef, useState } from 'react'
import { examples } from './examples'
import type { Example } from './examples'
import Icon from './Icon'
import Player from './Player'
import PlotInkFilters from './PlotInkFilters'
import SelectControl from './SelectControl'
import { useDrawing, download, type DrawingHost } from './useDrawing'
import './theme.css'
import './index.css'
import './App.css'
import './worktable.css'

type Layout = 'worktable' | 'cabinet' | 'reader'
const openingDrawing: Record<Layout, string> = {
  worktable: 'woven-cube', cabinet: 'tidal-contours', reader: 'guilloche-rosette',
}

function PenMark() {
  return <svg className="pen-mark" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
    <path d="m8 22 2-8L23 2l6 6-13 12-8 2Zm2-8 6 6m4-15 6 6M8 22l-5 5h16l4-4h5"/>
  </svg>
}

function Library({ active, pending, choose }: { active: string | null; pending?: string; choose: (example: Example) => void }) {
  return <section className="library" aria-label="Example drawings">
    <h2>Example drawings</h2>
    <div className="studies">
      {examples.map(example => <button key={example.id} type="button" className="study"
        aria-busy={pending === example.id} aria-pressed={active === example.id} onClick={() => choose(example)}>
        <span className="swatch"><img className="plot-ink" src={example.thumbnail} alt="" /></span>
        <span className="study-type"><strong>{example.title}</strong><small>{example.detail}</small></span>
      </button>)}
    </div>
  </section>
}

export default function App({ layout = 'worktable', host }: { layout?: Layout; host?: DrawingHost }) {
  const Container = host ? 'div' : 'main'
  const opening = examples.find(example => example.id === openingDrawing[layout])!
  const { job, open, pending, error, setTechnique, variants } = useDrawing(opening, host)
  useEffect(() => {
    host?.onActions([{
      id: 'export', label: 'Export SVG', disabled: !job || !!pending,
      run: () => { if (job && !pending) download(job) },
    }])
  }, [host, job, pending])
  const file = useRef<HTMLInputElement>(null)
  const dragDepth = useRef(0)
  const [dragging, setDragging] = useState(false)
  const [liftSeconds, setLiftSeconds] = useState(2)
  const other = job ? (job.legacy ? variants.continuous : variants.lines) : null
  const current = examples.find(example => example.id === job?.exampleId)
  const pendingExample = pending && 'id' in pending ? pending : undefined
  const title = current?.title ?? job?.name ?? 'Drawing'
  const precomputed = import.meta.env.VITE_PRECOMPUTED === '1'
  const controls = <div className="file-actions">
    <button className="open-file" disabled={precomputed}
      title={precomputed ? 'Upload your own SVG in the full workspace — the published demo plays the built-in examples.' : undefined}
      onClick={() => file.current?.click()}><Icon name="upload" />Open SVG</button>
    <button disabled={!job || !!pending} onClick={() => job && download(job)}><Icon name="download" />Export SVG</button>
  </div>
  const library = <Library active={job?.exampleId ?? null} pending={pendingExample?.id} choose={open} />
  const picker = <label className="reader-picker">{!current && job ? 'Examples' : 'Drawing'}
    <SelectControl aria-label="Example drawing" value={pendingExample?.id ?? current?.id ?? ''} onChange={event => {
      const sample = examples.find(example => example.id === event.target.value)
      if (sample) void open(sample)
    }}>
      <option value="" disabled>Uploaded SVG</option>
      {examples.map(example => <option key={example.id} value={example.id}>{example.title}</option>)}
    </SelectControl>
  </label>

  const notice = pending
    ? <p className="plot-notice" role="status">Opening {pending.name}…</p>
    : error && <p className="plot-notice" role="alert">{error}{job && ' The previous drawing is still open.'}</p>

  return <Container className="edition" data-layout={layout} tabIndex={host ? -1 : undefined} onDragOver={event => event.preventDefault()}
    onDragEnter={event => {
      if (!precomputed && event.dataTransfer.types.includes('Files')) {
        event.preventDefault()
        dragDepth.current++
        setDragging(true)
      }
    }} onDragLeave={() => {
      dragDepth.current = Math.max(0, dragDepth.current - 1)
      if (!dragDepth.current) setDragging(false)
    }} onDrop={event => {
      event.preventDefault()
      dragDepth.current = 0
      setDragging(false)
      if (precomputed) return
      const dropped = event.dataTransfer.files[0]
      if (dropped) void open(dropped)
    }}>
    <PlotInkFilters />
    <input ref={file} type="file" hidden accept=".svg,image/svg+xml" aria-label="Open SVG file" onChange={event => {
      const selected = event.target.files?.[0]
      event.target.value = ''
      if (selected) void open(selected)
    }} />
    {!host && <header className="edition-header">
      <div className="tool-name"><PenMark />{layout === 'reader' ? <span>Pen plotter</span> : <h1>Pen plotter</h1>}</div>
      {layout === 'reader' ? picker : controls}
    </header>}
    <div className="edition-body">
      {layout === 'cabinet' && library}
      <section className="active-print" aria-label="Active drawing">
        <div className="print-heading">{layout === 'reader' ? <h1>{title}</h1> : <h2 className={current ? 'example-title' : undefined}>{title}</h2>}
          {layout === 'worktable' ? <div className="quick-picker">{picker}</div> : current && <p>{current.description}</p>}</div>
        {job ? <Player scope={host?.container} key={job.name + '|' + (job.exampleId ?? 'upload')} job={job} foldDetails={layout !== 'worktable'} notice={notice}
            liftSeconds={liftSeconds} onLiftSeconds={setLiftSeconds} onTechnique={setTechnique} other={other} />
          : <div className="workbench"><div className="preview"><div className="bed">{notice}</div></div></div>}
      </section>
      {layout === 'reader' && <footer>{controls}</footer>}
      {layout === 'worktable' && library}
    </div>
    {dragging && <div className="drop-overlay">Drop SVG to preview</div>}
  </Container>
}
