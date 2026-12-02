import { useLayoutEffect, useRef, useState } from 'react'
import { moveAt, pointAt } from './route'
import type { Move, Route } from './route'

type Props = {
  route: Route; viewBox: string; distance: number; showGuide: boolean; showTravel: boolean
}

function traceStroke(ctx: CanvasRenderingContext2D, move: Move, offset?: number) {
  if (!move.pen || move.pen.width <= 0 || !move.ink) return
  ctx.lineWidth = move.pen.width
  ctx.strokeStyle = move.pen.color
  ctx.globalAlpha = move.pen.opacity
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(...move.points[0])
  const tip = offset === undefined ? null : pointAt(move, offset)
  const stop = tip ? tip.index : move.points.length
  for (let i = 1; i < stop; i++) ctx.lineTo(...move.points[i])
  if (tip) ctx.lineTo(tip.x, tip.y)
  ctx.stroke()
}

export default function PlotCanvas({ route, viewBox, distance, showGuide, showTravel }: Props) {
  const stage = useRef<HTMLDivElement>(null)
  const base = useRef<HTMLCanvasElement>(null)
  const ink = useRef<HTMLCanvasElement>(null)
  const active = useRef<HTMLCanvasElement>(null)
  const painted = useRef(-1)
  const [size, setSize] = useState({ width: 0, height: 0, dpr: 1 })
  const [x, y, width, height] = viewBox.split(/[,\s]+/).map(Number)
  useLayoutEffect(() => {
    const target = stage.current!
    function measure() {
      const { clientWidth, clientHeight } = target
      const scale = Math.min(clientWidth / width, clientHeight / height)
      setSize({ width: width * scale, height: height * scale, dpr: Math.min(window.devicePixelRatio || 1, 3) })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(target)
    return () => observer.disconnect()
  }, [width, height])

  const scale = size.width / width
  const pixelsX = Math.max(1, Math.round(size.width * size.dpr))
  const pixelsY = Math.max(1, Math.round(size.height * size.dpr))

  useLayoutEffect(() => {
    if (!scale) return
    const ctx = base.current!.getContext('2d')!
    ctx.resetTransform()
    ctx.clearRect(0, 0, pixelsX, pixelsY)
    ctx.setTransform(pixelsX / width, 0, 0, pixelsY / height, -x * pixelsX / width, -y * pixelsY / height)
    ctx.lineWidth = 0.9 / scale
    for (const move of route.moves) {
      if (move.ink ? !showGuide : !showTravel) continue
      ctx.strokeStyle = move.ink ? '#78827d' : '#a95b25'
      ctx.globalAlpha = move.ink ? 0.32 : 0.95
      ctx.setLineDash(move.ink ? [] : [3 / scale, 4 / scale])
      ctx.beginPath()
      ctx.moveTo(...move.points[0])
      for (let i = 1; i < move.points.length; i++) ctx.lineTo(...move.points[i])
      ctx.stroke()
    }
  }, [route, showGuide, showTravel, scale, pixelsX, pixelsY, width, height, x, y])

  useLayoutEffect(() => { painted.current = -1 }, [route, pixelsX, pixelsY, viewBox, scale])

  useLayoutEffect(() => {
    if (!scale) return
    const ctx = ink.current!.getContext('2d')!
    const partial = active.current!.getContext('2d')!
    const index = distance >= route.distance ? route.moves.length : moveAt(route, distance)
    let start = painted.current
    if (start < 0 || index < start) {
      ctx.resetTransform()
      ctx.clearRect(0, 0, pixelsX, pixelsY)
      start = 0
    }
    const sx = pixelsX / width
    const sy = pixelsY / height
    ctx.setTransform(sx, 0, 0, sy, -x * sx, -y * sy)
    // Keep completed strokes on their own canvas. The active stroke is painted
    // once per frame so opacity and joins are identical after a backward seek.
    for (let i = start; i < index; i++) traceStroke(ctx, route.moves[i])
    painted.current = index
    partial.resetTransform()
    partial.clearRect(0, 0, pixelsX, pixelsY)
    partial.setTransform(sx, 0, 0, sy, -x * sx, -y * sy)
    const move = route.moves[index]
    if (move && distance > move.start) traceStroke(partial, move, distance - move.start)
  }, [route, distance, scale, pixelsX, pixelsY, width, height, x, y])

  const current = route.moves[moveAt(route, distance)]
  const pen = pointAt(current, distance - current.start)
  return <div ref={stage} className="paper-fit">
    <div className="paper" style={{ width: size.width, height: size.height }} role="img"
      aria-label={`Plot preview, ${current.ink ? 'drawing' : 'travelling to'} stroke ${current.stroke + 1}`}>
      <div className="ink-plane plot-ink">
        <canvas ref={base} width={pixelsX} height={pixelsY} />
        <canvas ref={ink} width={pixelsX} height={pixelsY} />
        <canvas ref={active} width={pixelsX} height={pixelsY} />
      </div>
      <span className={'pen-head' + (current.ink ? '' : ' raised')}
        style={{ left: (pen.x - x) * scale, top: (pen.y - y) * scale }} />
    </div>
  </div>
}
