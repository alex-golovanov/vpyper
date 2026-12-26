import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import SelectControl from './SelectControl'
import PlotCanvas from './PlotCanvas'
import Icon from './Icon'
import { buildRoute, distanceLabel, DRAW_SPEED, durationLabel, mm, moveAt, plotSeconds, TRAVEL_SPEED } from './route'
import type { Drawing } from './route'
import type { Job } from './useDrawing'

const duration = 20
const clock = (seconds: number) => '0:' + seconds.toFixed(1).padStart(4, '0')
const pageLabel = (units: number) => Number(mm(units).toFixed(1)).toString()

export default function Player({ job, scope, notice, foldDetails = false, liftSeconds, onLiftSeconds, onTechnique, other }: {
  job: Job; scope?: HTMLElement; notice?: ReactNode; foldDetails?: boolean
  liftSeconds: number; onLiftSeconds: (value: number) => void; onTechnique: (legacy: boolean) => void
  other?: Drawing | null
}) {
  const { drawing, name } = job
  const route = useMemo(() => buildRoute(drawing), [drawing])
  const meta = drawing.meta
  const [reducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const initialPosition = reducedMotion ? 1 : 0
  const position = useRef(initialPosition)
  const [fraction, setFraction] = useState(initialPosition)
  const [playing, setPlaying] = useState(!reducedMotion)
  const [speed, setSpeed] = useState(1)
  const [liftDraft, setLiftDraft] = useState(String(liftSeconds))
  const continuous = job.legacy ? other : drawing
  const lines = job.legacy ? drawing : other
  const sideSeconds = (side: Drawing | null | undefined) =>
    side ? plotSeconds(side.meta.totalLength, side.meta.travel, side.paths.length, liftSeconds) : undefined
  const c = sideSeconds(continuous)
  const l = sideSeconds(lines)
  const both = c !== undefined && l !== undefined
  const saving = both ? Math.abs(c - l) : undefined
  const continuousWins = both ? c <= l : false
  const winSide = both && saving !== undefined && saving >= 0.5 ? (continuousWins ? 'continuous' : 'lines') : null
  const pct = both && saving ? saving / Math.max(c, l) * 100 : 0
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
    const target = scope ?? document.body
    target.addEventListener('keydown', key)
    return () => target.removeEventListener('keydown', key)
  }, [scope, toggle])

  useEffect(() => {
    const release = () => (scope ?? document.body).classList.remove('scrubbing')
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    return () => {
      release()
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
    }
  }, [scope])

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

  const inspector = <aside className="inspector" aria-label="Drawing details">
      <header className="inspector-heading">
        <h2 className="inspector-title">Drawing details</h2>
        <p className="filename mono"><Icon name="file" /><span>{name}</span></p>
      </header>
      <dl className="facts">
        <div><dt>Paper</dt><dd>{sheet}</dd></div>
        <div><dt>Strokes</dt><dd>{drawing.paths.length.toLocaleString()}</dd></div>
        <div><dt>Drawing distance</dt><dd>{distanceLabel(meta.totalLength)}</dd></div>
      </dl>
      <section className="inspector-section">
        <h3>Plot setup</h3>
        <div className="segmented" role="group" aria-label="Stroke technique">
          <button type="button" aria-pressed={!job.legacy} onClick={() => onTechnique(false)}>Continuous</button>
          <button type="button" aria-pressed={job.legacy} onClick={() => onTechnique(true)}>Line-by-line</button>
        </div>
        <label className="setup-row"><span>Pen lift</span>
          <span className="lift-input"><input type="number" min={0} step={0.1} value={liftDraft}
            aria-label="Seconds per pen lift"
            onChange={event => {
              setLiftDraft(event.target.value)
              const value = Number(event.target.value)
              if (event.target.value.trim() !== '' && Number.isFinite(value) && value >= 0) onLiftSeconds(value)
            }} />s</span>
        </label>
      </section>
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
        <ul className="layer-list">{meta.layers.map(layer => <li key={layer.id}><i className="plot-ink" style={{ background: layer.color }} />
          {/^\d+$/.test(layer.name) ? 'Layer ' + layer.name : layer.name}</li>)}</ul>
      </section>
    </aside>

  return <>
  <div className="workbench">
    <section className="preview" aria-label="Drawing and playback">
      <div className="section-line"><h2><i className="orange-dot" />Plot bed</h2><span className="mono">{sheet}</span></div>
      <div className="bed"><PlotCanvas route={route} viewBox={meta.viewBox} distance={distance}
        showGuide={guide} showTravel={travel} />{notice}</div>
      <div className="transport">
        <div className="transport-head"><h2>Timeline</h2>
          <div className="clock mono"><output>{drawingTime}</output><span> / {clock(duration)}</span></div>
        </div>
        <div className="scrubber-wrap">
          <div className="scrubber-scale" aria-hidden="true">
            {[0, 5, 10, 15, 20].map((s, i) => <span key={s} className={'scale-label' + (i === 1 || i === 3 ? ' mid' : '')}
              style={{ left: (s / duration * 100) + '%', transform: i === 0 ? 'none' : i === 4 ? 'translateX(-100%)' : 'translateX(-50%)' }}>{durationLabel(s)}</span>)}
            <i className="scale-ticks" />
          </div>
          <input aria-label="Playback position" className="scrubber" type="range" min="0" max="10000" step="1"
            value={Math.round(fraction * 10000)} aria-valuetext={`${drawingTime} of ${clock(duration)}, stroke ${current.stroke + 1}`}
            onPointerDown={() => { setPlaying(false); (scope ?? document.body).classList.add('scrubbing') }}
            onChange={event => scrub(Number(event.target.value) / 10000)} />
        </div>
        <div className="transport-foot">
          <div className="controls">
            <button className="play" onClick={toggle} title="Space to play or pause">
              <Icon name={playing ? 'pause' : fraction === 1 ? 'replay' : 'play'} />{playing ? 'Pause' : fraction === 1 ? 'Replay' : 'Play'}</button>
            <button className="icon-btn" aria-label="Previous stroke" title="Previous stroke" onClick={() => stepStroke(-1)} disabled={fraction === 0}><Icon name="back" /></button>
            <button className="icon-btn" aria-label="Next stroke" title="Next stroke" onClick={() => stepStroke(1)} disabled={fraction === 1}><Icon name="next" /></button>
            <SelectControl className="speed" aria-label="Playback speed" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
              {[0.25, 0.5, 1, 2, 4].map(s => <option value={s} key={s}>{s}×</option>)}
            </SelectControl>
          </div>
          <span className="position">
            <span className="state"><i className={'state-dot ' + (current.ink ? '' : 'up')} />{fraction === 1 ? 'Complete' : current.ink ? 'Pen down' : 'Pen up'}</span>
            <span className="position-sep" aria-hidden="true">·</span>
            <span className="stroke-number mono">{current.stroke + 1}/{drawing.paths.length}</span>
          </span>
        </div>
      </div>
    </section>
    {foldDetails ? <details className="folded"><summary>Drawing details</summary>{inspector}</details> : inspector}
  </div>
  <section className="plot-stats" aria-label="Plot statistics">
    <div className="versus">
      <div className={'versus-side' + (winSide === 'continuous' ? ' win' : '')}>
        <span className="versus-head">Continuous</span>
        <strong className="mono">{c === undefined ? '–' : durationLabel(c)}</strong>
        <span className="pill lifts mono">{continuous
          ? continuous.paths.length + ' lifts · ' + durationLabel(continuous.paths.length * liftSeconds)
          : 'optimizing…'}</span>
        {continuous && <span className="pill-row">
          <span className="pill quiet mono">draw {durationLabel(mm(continuous.meta.totalLength) / DRAW_SPEED)}</span>
          <span className="pill quiet mono">travel {durationLabel(mm(continuous.meta.travel) / TRAVEL_SPEED)}</span>
        </span>}
      </div>
      <div className="versus-mid">
        <span>vs</span>
        <strong className="mono">{saving === undefined ? '·' : durationLabel(saving)}</strong>
        {both && saving !== undefined &&
          <span className={'pill save' + (winSide ? '' : ' tie')}>{saving < 0.5 ? 'same time' : pct.toFixed(0) + '% saved'}</span>}
      </div>
      <div className={'versus-side' + (winSide === 'lines' ? ' win' : '')}>
        <span className="versus-head">Line-by-line</span>
        <strong className="mono">{l === undefined ? '–' : durationLabel(l)}</strong>
        <span className="pill lifts mono">{lines
          ? lines.paths.length + ' lifts · ' + durationLabel(lines.paths.length * liftSeconds)
          : 'optimizing…'}</span>
        {lines && <span className="pill-row">
          <span className="pill quiet mono">draw {durationLabel(mm(lines.meta.totalLength) / DRAW_SPEED)}</span>
          <span className="pill quiet mono">travel {durationLabel(mm(lines.meta.travel) / TRAVEL_SPEED)}</span>
        </span>}
      </div>
    </div>
    <p className="stats-assumptions">assumes {DRAW_SPEED} mm/s draw · {TRAVEL_SPEED} mm/s travel</p>
  </section>
  </>
}
