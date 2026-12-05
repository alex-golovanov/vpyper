export type Point = [number, number]
export type Stroke = { id: number; layer: string; points: Point[]; length: number }
type Pen = { id: string; name: string; color: string; width: number; opacity: number }
export type Drawing = {
  meta: {
    viewBox: string
    layers: Pen[]
    totalLength: number
    originalTravel: number
    travel: number
  }
  paths: Stroke[]
  optimizedSvg: string
}
export type Move = {
  points: Point[]
  lengths: Float64Array
  start: number
  end: number
  stroke: number
  ink: boolean
  pen?: Pen
}

export function buildRoute(drawing: Drawing) {
  const moves: Move[] = []
  const pens = new Map(drawing.meta.layers.map(layer => [layer.id, layer]))
  let distance = 0
  function add(points: Point[], stroke: number, ink: boolean, pen?: Pen) {
    const lengths = new Float64Array(points.length)
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i]
      lengths[i] = lengths[i - 1] + Math.hypot(x - points[i - 1][0], y - points[i - 1][1])
    }
    const end = distance + lengths[points.length - 1]
    if (end > distance) moves.push({ points, lengths, start: distance, end, stroke, ink, pen })
    distance = end
  }
  let previous: Point | undefined
  for (const [index, path] of drawing.paths.entries()) {
    if (previous) add([previous, path.points[0]], index, false)
    add(path.points, index, true, pens.get(path.layer))
    previous = path.points[path.points.length - 1]
  }
  return { moves, distance }
}
export type Route = ReturnType<typeof buildRoute>

// First segment ending strictly after this distance. At the end, retain the last segment.
function locate(count: number, end: (index: number) => number, distance: number) {
  let lo = 0
  let hi = count - 1
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    if (end(mid) <= distance) lo = mid + 1
    else hi = mid
  }
  return lo
}

export function moveAt(route: Route, distance: number) {
  return locate(route.moves.length, i => route.moves[i].end, distance)
}

export function pointAt(move: Move, offset: number) {
  const index = 1 + locate(move.points.length - 1, i => move.lengths[i + 1], offset)
  const [x, y] = move.points[index - 1]
  const [nextX, nextY] = move.points[index]
  const length = move.lengths[index] - move.lengths[index - 1]
  const t = length ? Math.max(0, Math.min(1, (offset - move.lengths[index - 1]) / length)) : 1
  return { x: x + (nextX - x) * t, y: y + (nextY - y) * t, index }
}

export function mm(px: number) { return px * 25.4 / 96 }
export function distanceLabel(px: number) {
  const value = mm(px)
  return value >= 1000 ? (value / 1000).toFixed(2) + ' m' : value.toFixed(1) + ' mm'
}

// Stated assumptions of the plot time estimate, in mm/s.
export const DRAW_SPEED = 30
export const TRAVEL_SPEED = 60
export function plotSeconds(ink: number, travel: number, lifts: number, liftSeconds: number) {
  return mm(ink) / DRAW_SPEED + mm(travel) / TRAVEL_SPEED + lifts * liftSeconds
}
export function durationLabel(seconds: number) {
  const total = Math.round(seconds)
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0')
}
