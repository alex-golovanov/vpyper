import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import PlotCanvas from './PlotCanvas'
import { buildRoute, distanceLabel, mm, moveAt } from './route'
import type { Drawing } from './route'
import waveUrl from '../assets/wave-study.svg?url'
import desmosUrl from '../assets/desmos-graph.svg?url'
import './App.css'

const samples = [
  { title: 'Wave study', name: 'wave-study.svg', url: waveUrl },
  { title: 'Desmos graph', name: 'desmos-graph.svg', url: desmosUrl },
]
const symbols = {
  upload: 'M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4',
  download: 'M12 4v12m-5-5 5 5 5-5M4 17v3h16v-3',
  play: 'm7 4 13 8-13 8Z', pause: 'M8 5v14m8-14v14',
  replay: 'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  back: 'm16 5-10 7 10 7Z M4 5v14', next: 'm8 5 10 7-10 7Z M20 5v14',
  layers: 'm3 8 9-5 9 5-9 5Zm0 5 9 5 9-5',
  file: 'M6 3h8l4 4v14H6ZM14 3v5h4',
  mark: 'm2 8 8 13L23 2M7 5l4 7 6-10',
}
function Icon({ name }: { name: keyof typeof symbols }) {
  return <svg viewBox="0 0 24 24" fill={name === 'play' ? 'currentColor' : 'none'}
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={symbols[name]} />
  </svg>
}

type Job = { drawing: Drawing; name: string; revision: number }
const duration = 20
const clock = (seconds: number) => '0:' + seconds.toFixed(1).padStart(4, '0')
const pageLabel = (units: number) => Number(mm(units).toFixed(1)).toString()

function download(job: Job) {
  const blob = new Blob([job.drawing.optimizedSvg], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = job.name.replace(/\.svg$/i, '') + '-optimized.svg'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Player({ job }: { job: Job }) {
  const { drawing, name } = job
  const route = useMemo(() => buildRoute(drawing), [drawing])
  const meta = drawing.meta
  const [reducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const initialPosition = reducedMotion ? 1 : 0
  const position = useRef(initialPosition)
  const [fraction, setFraction] = useState(initialPosition)
  const [playing, setPlaying] = useState(!reducedMotion)
  const [speed, setSpeed] = useState(1)
  const [guide, setGuide] = useState(true)
  const [travel, setTravel] = useState(false)
  const distance = fraction * route.distance
  const current = route.moves[moveAt(route, distance)]
  const { originalTravel, travel: optimizedTravel } = meta
  const delta = originalTravel - optimizedTravel
  const change = originalTravel ? Math.abs(delta) / originalTravel * 100 : 0
  const [, , width, height] = meta.viewBox.split(/[,\s]+/).map(Number)
  const sheet = pageLabel(width) + ' × ' + pageLabel(height) + ' mm'
  const drawingTime = clock(fraction * duration)
  const moveStarts = useMemo(() => route.moves.filter(m => m.ink).map(m => m.start), [route])

  const seek = useCallback((next: number) => {
    position.current = Math.max(0, Math.min(1, next))
    setFraction(position.current)
  }, [])
  const toggle = useCallback(() => {
    if (!playing && position.current >= 1) seek(0)
    setPlaying(!playing)
  }, [playing, seek])

  useEffect(() => {
    if (!playing) return
    const start = performance.now()
    const offset = position.current
    let frame = 0
    function tick(now: number) {
      const next = offset + (now - start) * speed / (duration * 1000)
      seek(next)
      if (next >= 1) setPlaying(false)
      else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    const hide = () => { if (document.hidden) setPlaying(false) }
    document.addEventListener('visibilitychange', hide)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [playing, seek, speed])

  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.code !== 'Space' || event.repeat || event.defaultPrevented ||
          (event.target instanceof Element && event.target.closest('button, input, select, a, textarea, [contenteditable]'))) return
      event.preventDefault()
      toggle()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [toggle])

  function scrub(next: number) {
    setPlaying(false)
    seek(next)
  }
  function stepStroke(direction: number) {
    if (direction > 0) {
      const start = moveStarts.find(value => value > distance + 1e-7)
      scrub(start === undefined ? 1 : start / route.distance)
    } else {
      let index = moveStarts.length - 1
      while (index > 0 && moveStarts[index] >= distance - 1e-7) index--
      scrub(moveStarts[index] / route.distance)
    }
  }

  return <div className="workbench">
    <section className="preview" aria-label="Drawing and playback">
      <div className="section-line"><h2><i className="orange-dot" />Plot bed</h2><span className="mono">{sheet}</span></div>
      <div className="bed"><PlotCanvas route={route} viewBox={meta.viewBox} distance={distance}
        showGuide={guide} showTravel={travel} /></div>
      <div className="transport">
        <div className="transport-head"><h2>Timeline</h2>
          <div className="clock mono"><output>{drawingTime}</output><span> / {clock(duration)}</span></div>
        </div>
        <input aria-label="Playback position" className="scrubber" type="range" min="0" max="10000" step="1"
          value={Math.round(fraction * 10000)} aria-valuetext={`${drawingTime} of ${clock(duration)}, stroke ${current.stroke + 1}`}
          style={{ backgroundSize: (fraction * 100) + '% 100%' }}
          onPointerDown={() => setPlaying(false)} onChange={event => scrub(Number(event.target.value) / 10000)} />
        <div className="transport-foot">
          <div className="controls">
            <button className="play" onClick={toggle} title="Space to play or pause">
              <Icon name={playing ? 'pause' : fraction === 1 ? 'replay' : 'play'} />{playing ? 'Pause' : fraction === 1 ? 'Replay' : 'Play'}</button>
            <button className="icon-btn" aria-label="Previous stroke" title="Previous stroke" onClick={() => stepStroke(-1)} disabled={fraction === 0}><Icon name="back" /></button>
            <button className="icon-btn" aria-label="Next stroke" title="Next stroke" onClick={() => stepStroke(1)} disabled={fraction === 1}><Icon name="next" /></button>
            <select className="speed" aria-label="Playback speed" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
              {[0.25, 0.5, 1, 2, 4].map(s => <option value={s} key={s}>{s}×</option>)}</select>
          </div>
          <span className="position"><i className={'state-dot ' + (current.ink ? '' : 'up')} />{fraction === 1 ? 'Complete' : current.ink ? 'Pen down' : 'Pen up'}
            <span className="stroke-number mono"> · {current.stroke + 1}/{drawing.paths.length}</span></span>
        </div>
      </div>
    </section>
    <aside className="inspector" aria-label="Drawing details">
      <h2 className="inspector-title">Drawing details</h2>
      <p className="filename mono" title={name}><Icon name="file" />{name}</p>
      <dl className="facts">
        <div><dt>Paper</dt><dd>{sheet}</dd></div>
        <div><dt>Strokes</dt><dd>{drawing.paths.length.toLocaleString()}</dd></div>
        <div><dt>Drawing distance</dt><dd>{distanceLabel(meta.totalLength)}</dd></div>
      </dl>
      <section className="inspector-section"><h3>Pen-up travel</h3>
        <div className="measure"><span>Original</span><strong>{distanceLabel(originalTravel)}</strong></div>
        <div className="bar"><i style={{ width: (100 * originalTravel / (Math.max(originalTravel, optimizedTravel) || 1)) + '%' }} /></div>
        <div className="measure"><span>Optimized</span><strong>{distanceLabel(optimizedTravel)}</strong></div>
        <div className="bar optimized"><i style={{ width: (100 * optimizedTravel / (Math.max(originalTravel, optimizedTravel) || 1)) + '%' }} /></div>
        <p className="saving">{Math.abs(delta) < 0.001 ? 'Travel unchanged' : change.toFixed(1) + '% ' + (delta > 0 ? 'less' : 'more') + ' travel'}</p>
      </section>
      <section className="inspector-section"><h3>Preview overlays</h3>
        <label className="switch-row"><span><i className="guide-line" />Drawing guide</span><input type="checkbox" checked={guide} onChange={e => setGuide(e.target.checked)} /></label>
        <label className="switch-row"><span><i className="travel-line" />Pen-up moves</span><input type="checkbox" checked={travel} onChange={e => setTravel(e.target.checked)} /></label>
      </section>
      <section className="inspector-section"><h3><Icon name="layers" />Pen layers <small>{meta.layers.length}</small></h3>
        <ul className="layer-list">{meta.layers.map(layer => <li key={layer.id}><i style={{ background: layer.color }} />
          {/^\d+$/.test(layer.name) ? 'Layer ' + layer.name : layer.name}</li>)}</ul>
      </section>
    </aside>
  </div>
}

function App() {
  const [job, setJob] = useState<Job | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const dragDepth = useRef(0)
  const request = useRef<AbortController | null>(null)
  const revision = useRef(0)
  const input = useRef<HTMLInputElement>(null)
  const open = useCallback(async (source: File | typeof samples[number]) => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    const isFile = source instanceof File
    const name = source.name
    setError('')
    setBusy(name)
    try {
      if (!/\.svg$/i.test(name) && !(isFile && source.type === 'image/svg+xml')) throw new Error('Choose an SVG file to preview.')
      let contents: Blob
      if (isFile) contents = source
      else {
        const sample = await fetch(source.url, { signal: controller.signal })
        if (!sample.ok) throw new Error('The sample drawing could not be opened.')
        contents = await sample.blob()
      }
      const body = new FormData()
      body.append('file', new Blob([contents], { type: 'image/svg+xml' }), name)
      const res = await fetch((import.meta.env.VITE_API_BASE ?? '') + '/api/optimize',
        { method: 'POST', body, signal: controller.signal })
      if (!res.headers.get('content-type')?.includes('application/json')) throw new Error('The optimizer is unavailable. Reopen the drawing to retry.')
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || data.error || 'The drawing could not be optimized.')
      if (!data.paths?.length || !data.meta?.layers || !data.optimizedSvg) throw new Error('The optimizer returned an incomplete drawing.')
      if (!controller.signal.aborted) setJob({ drawing: data, name, revision: ++revision.current })
    } catch (problem) {
      if (!controller.signal.aborted) setError(problem instanceof TypeError ? 'Cannot reach the optimizer. Reopen the drawing to retry.' :
        problem instanceof Error ? problem.message : 'Could not open this SVG.')
    } finally {
      if (!controller.signal.aborted) setBusy('')
    }
  }, [])
  useEffect(() => {
    void open(samples[0])
    return () => request.current?.abort()
  }, [open])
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
