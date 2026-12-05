// Original pen studies. Run with Bun to regenerate the three SVGs.
type Point = [number, number]
const TAU = 2 * Math.PI
const point = (p: Point) => p.map(n => Number(n.toFixed(3))).join(',')
const path = (points: Point[], close = false) => '<path d="M' + points.map(point).join(' ') + (close ? 'Z' : '') + '"/>'
const group = (id: number, name: string, ink: string, width: number, strokes: string[]) =>
  `<g id="layer${id}" inkscape:label="${name}" fill="none" stroke="${ink}" stroke-width="${width}">\n${strokes.join('\n')}\n</g>`
async function save(name: string, w: number, h: number, groups: string[]) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">\n${groups.join('\n')}\n</svg>\n`
  await Bun.write(new URL('../assets/' + name + '.svg', import.meta.url), svg)
}

const rosette: Point[] = []
for (let i = 0; i < 9800; i++) {
  const t = TAU * 19 * i / 9800
  const phase = 103 * t / 19
  const r = 40 + 10 * Math.cos(phase) + 6.5 * Math.cos(7*t)
  const angle = t + 0.18 * Math.sin(phase)
  rosette.push([68 + r * Math.cos(angle), 68 + r * Math.sin(angle)])
}
await save('guilloche-rosette', 136, 136, [group(1, 'Indigo', '#203e78', 0.34, [path(rosette, true)])])

// Inset rhombi and parallel strokes on three projected faces of a 3×3 cube.
function face(origin: Point, u: Point, v: Point, stripeCount: number, continuous = true) {
  function xy(a: number, b: number): Point {
    return [origin[0] + a*u[0] + b*v[0], origin[1] + a*u[1] + b*v[1]]
  }
  const lines: string[] = []
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
    const inset = 0.013
    const l = col/3 + inset, r = (col+1)/3 - inset
    const t = row/3 + inset, b = (row+1)/3 - inset
    const A = xy(l,t), B = xy(r,t), C = xy(r,b), D = xy(l,b)
    const vertical = (row + 2*col) % 3 === 1
    if (!continuous) {
      lines.push(path([A,B,C,D], true))
      for (let k=1; k<=stripeCount; k++) {
        const f = k/(stripeCount+1)
        lines.push(path(vertical ? [xy(l+(r-l)*f,t),xy(l+(r-l)*f,b)] : [xy(l,t+(b-t)*f),xy(r,t+(b-t)*f)]))
      }
      continue
    }
    // One continuous stroke per tile: serpentine hatches whose connectors and
    // closing outline pass lie on the tile border, so the plotted ink is the
    // same set of segments as separate outline + hatch strokes.
    const tile: Point[] = [A]
    for (let k=1; k<=stripeCount; k++) {
      const f = k/(stripeCount+1)
      const P = vertical ? xy(l+(r-l)*f,t) : xy(l,t+(b-t)*f)
      const Q = vertical ? xy(l+(r-l)*f,b) : xy(r,t+(b-t)*f)
      tile.push(...(k%2 ? [P,Q] : [Q,P]))
    }
    const odd = stripeCount%2 === 1
    tile.push(...(vertical
      ? (odd ? [C,B,A,D,C] : [B,C,D,A,B])
      : (odd ? [C,D,A,B,C] : [D,C,B,A,D])))
    lines.push(path(tile))
  }
  return lines
}
const cubeFaces = (continuous: boolean) => [
  group(1, 'Vermilion', '#bd492f', .43, face([75,14],[51,29.5],[-51,29.5],9,continuous)),
  group(2, 'Ultramarine', '#2b4a8b', .47, face([24,43.5],[51,29.5],[0,59],12,continuous)),
  group(3, 'Jade', '#167259', .43, face([75,73],[51,-29.5],[0,59],8,continuous)),
]
await save('woven-cube', 150, 150, cubeFaces(true))
await save('woven-cube-legacy', 150, 150, cubeFaces(false))

// Contours of a synthetic landscape, stitched at shared grid edges.
const nx=120, ny=84, step=1.5
function elevation(x: number, y: number) {
  const a = x + 5*Math.sin(y/12) + 3*Math.sin((x+y)/9)
  const b = y + 3*Math.cos(x/10)
  const hill = (cx:number,cy:number,rx:number,ry:number) => Math.exp(-(((a-cx)/rx)**2 + ((b-cy)/ry)**2))
  return hill(67,66,34,25) + .84*hill(111,49,26,30) + .5*hill(132,82,17,14)
}
const heights = Array.from({length:ny+1},(_,y)=>Array.from({length:nx+1},(_,x)=>elevation(x*step,y*step)))
function contours(level:number) {
  const vertices = new Map<string,Point>(), neighbors = new Map<string,string[]>()
  function connect(a:string,b:string) {
    for(const [from,to] of [[a,b],[b,a]]) {
      const list=neighbors.get(from) ?? []
      list.push(to); neighbors.set(from,list)
    }
  }
  for(let y=0;y<ny;y++) for(let x=0;x<nx;x++) {
    const corners:Point[]=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]]
    const edges:string[]=[]
    for(let i=0;i<4;i++) {
      const [ax,ay]=corners[i], [bx,by]=corners[(i+1)%4]
      const va=heights[ay][ax],vb=heights[by][bx]
      if ((va>=level)===(vb>=level)) continue
      const key = (ax===bx?'v':'h')+Math.min(ax,bx)+','+Math.min(ay,by)
      const f=(level-va)/(vb-va)
      vertices.set(key,[(ax+(bx-ax)*f)*step,(ay+(by-ay)*f)*step])
      edges.push(key)
    }
    if(edges.length===4 && heights[y][x] < level) edges.push(edges.shift()!)
    for(let i=1;i<edges.length;i+=2) connect(edges[i-1],edges[i])
  }
  const visited = new Set<string>(), lines:string[]=[]
  for(const first of neighbors.keys()) {
    if(visited.has(first)) continue
    let at:string|undefined=first
    const line:Point[]=[]
    while(at!==undefined && !visited.has(at)){
      visited.add(at); line.push(vertices.get(at)!)
      at=neighbors.get(at)!.find(n=>!visited.has(n))
    }
    if(line.length>2) lines.push(path(line,true))
  }
  return lines
}
const fine:string[]=[], indexLines:string[]=[]
for(let n=0;n<34;n++) (n%5===0 ? indexLines : fine).push(...contours(.105 + n*.031))
await save('tidal-contours',180,126,[group(1,'Lagoon','#146f72',.39,fine),group(2,'Deep water','#143f54',.65,indexLines)])
