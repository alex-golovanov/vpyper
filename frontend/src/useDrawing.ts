import { useCallback, useEffect, useRef, useState } from 'react'
import { examples as samples } from './examples'
import type { Example } from './examples'
import type { Drawing } from './route'

export type Job = { drawing: Drawing; name: string; revision: number; exampleId: string | null }
export function download(job: Job) {
  const blob = new Blob([job.drawing.optimizedSvg], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = job.name.replace(/\.svg$/i, '') + '-optimized.svg'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function useDrawing(defaultExample = samples[0]) {
  const [job, setJob] = useState<Job | null>(null)
  const [pending, setPending] = useState<File | Example | null>(null)
  const [error, setError] = useState('')
  const request = useRef<AbortController | null>(null)
  const revision = useRef(0)
  const open = useCallback(async (source: File | typeof samples[number]) => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    const isFile = source instanceof File
    const name = source.name
    setError('')
    setPending(source)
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
      if (!controller.signal.aborted) setJob({ drawing: data, name, revision: ++revision.current, exampleId: isFile ? null : source.id })
    } catch (problem) {
      if (!controller.signal.aborted) setError(problem instanceof TypeError ? 'Cannot reach the optimizer. Reopen the drawing to retry.' :
        problem instanceof Error ? problem.message : 'Could not open this SVG.')
    } finally {
      if (!controller.signal.aborted) setPending(null)
    }
  }, [])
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
  return { job, open, pending, error }
}
