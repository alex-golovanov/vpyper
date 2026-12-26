import { useCallback, useEffect, useRef, useState } from 'react'
import { examples as samples } from './examples'
import type { Example } from './examples'
import type { Drawing } from './route'

export type DrawingHost = {
  container: HTMLElement
  url: URL
  drawingUrl: (name: string) => string
  onSearch: (search: string) => void
  onActions: (actions: { id: 'export'; label: string; disabled: boolean; run: () => void }[]) => void
  onError: (error: unknown) => void
}

export type Job = { drawing: Drawing; name: string; revision: number; exampleId: string | null; legacy: boolean }
export type Variants = { continuous: Drawing | null; lines: Drawing | null }
export function download(job: Job) {
  const blob = new Blob([job.drawing.optimizedSvg], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = job.name.replace(/\.svg$/i, '') + '-optimized.svg'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function sourceKey(source: File | Example) {
  return source instanceof File
    ? 'file:' + source.name + ':' + source.size + ':' + source.lastModified
    : 'example:' + source.id
}

const precomputed = import.meta.env.VITE_PRECOMPUTED === '1'

async function fetchDrawing(source: File | Example, legacy: boolean, signal: AbortSignal, host?: DrawingHost): Promise<Drawing> {
  const isFile = source instanceof File
  const name = source.name
  if (!/\.svg$/i.test(name) && !(isFile && source.type === 'image/svg+xml')) throw new Error('Choose an SVG file to preview.')
  if (precomputed) {
    if (isFile) throw new Error('Uploads need the optimizer service. The published preview plays the built-in examples; run the workspace locally to plot your own SVG.')
    const file = source.id + '.' + (legacy ? 'lines' : 'continuous') + '.json'
    const path = host ? host.drawingUrl(file) : (import.meta.env.VITE_API_BASE ?? '') + '/precomputed/' + file
    if (!path) throw new Error('The sample drawing is unavailable.')
    const res = await fetch(path, { signal })
    if (!res.ok) throw new Error('The sample drawing could not be opened.')
    const data = await res.json()
    if (!data.paths?.length || !data.meta?.layers || !data.optimizedSvg) throw new Error('The optimizer returned an incomplete drawing.')
    return data
  }
  let contents: Blob
  if (isFile) contents = source
  else {
    const url = legacy && source.legacyUrl ? source.legacyUrl : source.url
    const sample = await fetch(url, { signal })
    if (!sample.ok) throw new Error('The sample drawing could not be opened.')
    contents = await sample.blob()
  }
  const body = new FormData()
  body.append('file', new Blob([contents], { type: 'image/svg+xml' }), name)
  const res = await fetch((import.meta.env.VITE_API_BASE ?? '') + '/api/optimize' + (legacy ? '?merge=0' : ''),
    { method: 'POST', body, signal })
  if (!res.headers.get('content-type')?.includes('application/json')) throw new Error('The optimizer is unavailable. Reopen the drawing to retry.')
  const data = await res.json()
  if (!res.ok) throw new Error(data.detail || data.error || 'The drawing could not be optimized.')
  if (!data.paths?.length || !data.meta?.layers || !data.optimizedSvg) throw new Error('The optimizer returned an incomplete drawing.')
  return data
}

export function useDrawing(defaultExample = samples[0], host?: DrawingHost) {
  const [job, setJob] = useState<Job | null>(null)
  const [pending, setPending] = useState<File | Example | null>(null)
  const [error, setError] = useState('')
  const [variants, setVariants] = useState<Variants>({ continuous: null, lines: null })
  const request = useRef<AbortController | null>(null)
  const revision = useRef(0)
  const lastSource = useRef<File | Example | null>(null)
  const cache = useRef(new Map<string, Drawing>())
  const prefetch = useCallback(async (source: File | Example, legacy: boolean, key: string, signal: AbortSignal) => {
    const cacheKey = key + '|' + legacy
    if (cache.current.has(cacheKey)) return
    try {
      const drawing = await fetchDrawing(source, legacy, signal, host)
      if (signal.aborted) return
      cache.current.set(cacheKey, drawing)
      setVariants(current => legacy ? { ...current, lines: drawing } : { ...current, continuous: drawing })
    } catch {
      // Best-effort: the versus side keeps its placeholder until a retry succeeds.
    }
  }, [host])
  const open = useCallback(async (source: File | Example, legacy = false) => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    const key = sourceKey(source)
    const cacheKey = key + '|' + legacy
    const cached = cache.current.get(cacheKey)
    setError('')
    if (!cached) setPending(source)
    try {
      const drawing = cached ?? await fetchDrawing(source, legacy, controller.signal, host)
      if (controller.signal.aborted) return
      // Keep the previous drawing, technique controls and export together on failure.
      cache.current.set(cacheKey, drawing)
      lastSource.current = source
      const other = cache.current.get(key + '|' + !legacy) ?? null
      setVariants(legacy ? { continuous: other, lines: drawing } : { continuous: drawing, lines: other })
      setJob({
        drawing, name: source.name, revision: ++revision.current,
        exampleId: source instanceof File ? null : source.id, legacy,
      })
      if (!other) void prefetch(source, !legacy, key, controller.signal)
    } catch (problem) {
      if (controller.signal.aborted) return
      if (precomputed) setError('Couldn’t load the example. Choose it again to retry.')
      else if (problem instanceof TypeError) setError('Cannot reach the optimizer. Reopen the drawing to retry.')
      else setError(problem instanceof Error ? problem.message : 'Could not open this SVG.')
    } finally {
      if (!controller.signal.aborted) setPending(null)
    }
  }, [prefetch, host])
  const setTechnique = useCallback((legacy: boolean) => {
    if (lastSource.current) void open(lastSource.current, legacy)
  }, [open])
  useEffect(() => {
    const id = new URLSearchParams(host?.url.search ?? location.search).get('example')
    void open(samples.find(s => s.id === id) ?? defaultExample)
    return () => request.current?.abort()
  }, [open, defaultExample, host])
  useEffect(() => {
    if (!job) return
    const url = new URL(host?.url.href ?? location.href)
    if (job.exampleId && (job.exampleId !== defaultExample.id || url.searchParams.has('example'))) {
      url.searchParams.set('example', job.exampleId)
    } else {
      url.searchParams.delete('example')
    }
    if (host) {
      host.url.search = url.search
      host.onSearch(url.search)
    } else if (url.href !== location.href) history.replaceState(history.state, '', url)
  }, [job, defaultExample, host])
  return { job, open, pending, error, setTechnique, variants }
}
