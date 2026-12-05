import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const here = path.dirname(new URL(import.meta.url).pathname)
const frontend = path.resolve(here, '..')
const assets = path.join(frontend, 'assets')
const service = path.resolve(frontend, '../python-service')
const out = path.join(frontend, 'public', 'precomputed')

// Example ids are the asset basenames; a `<id>-legacy.svg` twin supplies the
// line-by-line source exactly as useDrawing's legacyUrl does, otherwise the
// same SVG goes through the merge=0 pipeline.
const sources = readdirSync(assets)
  .filter(name => name.endsWith('.svg') && !name.endsWith('-legacy.svg') && !name.endsWith('-thumbnail.svg'))
  .map(name => name.slice(0, -4))

const runner = 'import sys,json;from main import optimize;print(json.dumps(optimize(sys.stdin.buffer.read(), merge=sys.argv[1]=="1")))'

mkdirSync(out, { recursive: true })
for (const id of sources) {
  const legacyFile = path.join(assets, id + '-legacy.svg')
  const linesSource = readFileSync(existsSync(legacyFile) ? legacyFile : path.join(assets, id + '.svg'))
  for (const [variant, merge, bytes] of [
    ['continuous', '1', readFileSync(path.join(assets, id + '.svg'))],
    ['lines', '0', linesSource],
  ] as const) {
    const run = spawnSync('python', ['-c', runner, merge], {
      cwd: service, input: bytes, maxBuffer: 64 * 1024 * 1024,
    })
    if (run.status !== 0) {
      console.error(`${id}.${variant}: optimizer failed\n${run.stderr}`)
      process.exit(1)
    }
    const data = JSON.parse(run.stdout.toString())
    if (!data.paths?.length || !data.meta?.layers || !data.optimizedSvg) {
      console.error(`${id}.${variant}: incomplete optimizer response`)
      process.exit(1)
    }
    const file = path.join(out, `${id}.${variant}.json`)
    writeFileSync(file, run.stdout)
    console.log(`${id}.${variant}.json  ${(run.stdout.length / 1024).toFixed(0)} KB  ${data.paths.length} strokes`)
  }
}
