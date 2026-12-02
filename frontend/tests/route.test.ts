import { expect, test } from 'bun:test'
import { buildRoute, moveAt, pointAt } from '../src/route'
import type { Drawing } from '../src/route'

test('the playhead can seek into ink, across a lift, and back over a repeated vertex', () => {
  const drawing: Drawing = {
    optimizedSvg: '', meta: {
      layers: [{ id: 'one', name: 'One', color: '#000', width: 1, opacity: 1 }],
      originalTravel: 10, travel: 10, totalLength: 13, viewBox: '0 0 30 30',
    },
    paths: [
      { id: 0, layer: 'one', length: 10, points: [[0, 0], [3, 4], [3, 4], [6, 8]] },
      { id: 1, layer: 'one', length: 3, points: [[16, 8], [16, 11], [16, 11]] },
    ],
  }
  const route = buildRoute(drawing)
  const tip = (distance: number) => {
    const move = route.moves[moveAt(route, distance)]
    const { x, y } = pointAt(move, distance - move.start)
    return [move.ink, move.stroke, x, y]
  }
  expect(route.distance).toBe(23)
  expect(tip(23)).toEqual([true, 1, 16, 11])
  expect(tip(20)).toEqual([true, 1, 16, 8])
  expect(tip(15)).toEqual([false, 1, 11, 8])
  expect(tip(10)).toEqual([false, 1, 6, 8])
  expect(tip(5)).toEqual([true, 0, 3, 4])
  expect(tip(0)).toEqual([true, 0, 0, 0])
})
