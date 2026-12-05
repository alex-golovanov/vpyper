import desmosThumbnail from './assets/desmos-thumbnail.svg?url'
import wave from '../assets/wave-study.svg?url'
import desmos from '../assets/desmos-graph.svg?url'
import cube from '../assets/woven-cube.svg?url'
import cubeLegacy from '../assets/woven-cube-legacy.svg?url'
import rosette from '../assets/guilloche-rosette.svg?url'
import contours from '../assets/tidal-contours.svg?url'

type Study = {
  id: string; title: string; url: string; detail: string; description: string
  thumbnail?: string; legacyUrl?: string
}
const studies: Study[] = [
  { id: 'wave-study', title: 'Wave study', url: wave, detail: 'Parallel strokes', description: 'Follow parallel lines over the crest and through the trough of a standing wave.' },
  { id: 'woven-cube', title: 'Woven cube', url: cube, legacyUrl: cubeLegacy, detail: 'Three pens', description: 'Three pens hatch the faces of an isometric cube. Watch the direction of the weave change from tile to tile.' },
  { id: 'guilloche-rosette', title: 'Guilloché rosette', url: rosette, detail: 'One continuous line', description: 'One unbroken indigo line crosses itself through nineteen revolutions to draw a seven-petal rosette.' },
  { id: 'tidal-contours', title: 'Tidal contours', url: contours, detail: 'Two pens', description: 'Two pens trace the ridges of an imaginary island. Every fifth elevation is marked with a darker contour.' },
  { id: 'desmos-graph', title: 'Desmos graph', url: desmos, thumbnail: desmosThumbnail, detail: 'Imported SVG', description: 'A graph exported from Desmos, including the outline of its original background.' },
]
export const examples = studies.map(example => ({ ...example, thumbnail: example.thumbnail ?? example.url, name: example.id + '.svg' }))

export type Example = typeof examples[number]
