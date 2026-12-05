import { useCallback, useEffect, useRef, useState } from 'react'
import { examples as samples } from './examples'
import type { Example } from './examples'
import type { Drawing } from './route'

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

async function fetchDrawing(source: File | Example, legacy: boolean, signal: AbortSignal): Promise<Drawing> {
  const isFile = source instanceof File
  const name = source.name
  if (!/\.svg$/i.test(name) && !(isFile && source.type === 'image/svg+xml')) throw new Error('Choose an SVG file to preview.')
  if (precomputed) {
    if (isFile) throw new Error('Uploads need the optimizer service. The published preview plays the built-in examples; run the workspace locally to plot your own SVG.')
    const res = await fetch((import.meta.env.VITE_API_BASE ?? '') + '/precomputed/' + source.id + '.' + (legacy ? 'lines' : 'continuous') + '.json', { signal })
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

export function useDrawing(defaultExample = samples[0]) {
  const [job, setJob] = useState<Job | null>(null)
  const [pending, setPending] = useState<File | Example | null>(null)
  const [error, setError] = useState('')
  const [variants, setVariants] = useState<Variants>({ continuous: null, lines: null })
  const request = useRef<AbortController | null>(null)
  const revision = useRef(0)
  const lastSource = useRef<File | Example | null>(null)
  const activeKey = useRef('')
  const cache = useRef(new Map<string, Drawing>())
  const prefetch = useCallback(async (source: File | Example, legacy: boolean, key: string, signal: AbortSignal) => {
    const cacheKey = key + '|' + legacy
    if (cache.current.has(cacheKey)) return
    try {
      const drawing = await fetchDrawing(source, legacy, signal)
      cache.current.set(cacheKey, drawing)
      if (!signal.aborted && activeKey.current === key) {
        setVariants(current => legacy ? { ...current, lines: drawing } : { ...current, continuous: drawing })
      }
    } catch {
      // Best-effort: the versus side keeps its placeholder until a retry succeeds.
    }
  }, [])
  const open = useCallback(async (source: File | Example, legacy = false) => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    lastSource.current = source
    const key = sourceKey(source)
    activeKey.current = key
    const isFile = source instanceof File
    const name = source.name
    const cached = cache.current.get(key + '|' + legacy) ?? null
    const otherCached = cache.current.get(key + '|' + !legacy) ?? null
    setError('')
    setVariants({ continuous: legacy ? otherCached : cached, lines: legacy ? cached : otherCached })
    if (cached) {
      setPending(null)
      setJob({ drawing: cached, name, revision: ++revision.current, exampleId: isFile ? null : source.id, legacy })
      if (!otherCached) void prefetch(source, !legacy, key, controller.signal)
      return
    }
    setPending(source)
    try {
      const drawing = await fetchDrawing(source, legacy, controller.signal)
      cache.current.set(key + '|' + legacy, drawing)
      if (!controller.signal.aborted) {
        setJob({ drawing, name, revision: ++revision.current, exampleId: isFile ? null : source.id, legacy })
        setVariants(current => legacy ? { ...current, lines: drawing } : { ...current, continuous: drawing })
      }
      void prefetch(source, !legacy, key, controller.signal)
    } catch (problem) {
      if (!controller.signal.aborted) setError(problem instanceof TypeError ? 'Cannot reach the optimizer. Reopen the drawing to retry.' :
        problem instanceof Error ? problem.message : 'Could not open this SVG.')
    } finally {
      if (!controller.signal.aborted) setPending(null)
    }
  }, [prefetch])
  const setTechnique = useCallback((legacy: boolean) => {
    if (lastSource.current) void open(lastSource.current, legacy)
  }, [open])
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('example')
    void open(samples.find(s => s.id === id) ?? defaultExample)
    return () => request.current?.abort()
  }, [open, defaultExample])
  useEffect(() => {
    if (!job) return
    const url = new URL(location.href)
    if (job.exampleId && (job.exampleId !== defaultExample.id || url.searchParams.has('example'))) {
      url.searchParams.set('example', job.exampleId)
    } else {
      url.searchParams.delete('example')
    }
    if (url.href !== location.href) history.replaceState(history.state, '', url)
  }, [job, defaultExample])
  return { job, open, pending, error, setTechnique, variants }
}
