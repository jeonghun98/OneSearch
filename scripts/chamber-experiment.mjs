// Requires the dedicated loopback server described in docs/onesearch.md.
import {parseArgs} from 'node:util'
import {readFile} from 'node:fs/promises'
import {places} from '../frontend/src/transit.ts'
import {writtenCandidates} from '../frontend/src/nearestPlaces.ts'
import {measure, measurements} from './chamber-metrics.mjs'

function integer(value, min, max) {
  const n = Number(value)
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(n) || n < min || n > max) {
    throw Error('Invalid numeric option.')
  }
  return n
}

async function run() {
  const {values} = parseArgs({options: {
    port:{type:'string', default:'18081'}, grade:{type:'string', default:'1'},
    origin:{type:'string', default:'seoul'}, all:{type:'boolean'},
    live:{type:'boolean'}, budget:{type:'string'}, 'per-minute':{type:'string'},
  }})
  const origin = places.find(p => p.id === values.origin)
  if (!origin) throw Error('Unknown fixed origin.')
  const provider = values.live ? 'KAKAO' : 'MOCK'
  if (values.live && process.env.CI && process.env.CI !== 'false') throw Error('Live experiments require local execution.')
  const budget = values.live ? integer(values.budget, 1, Number.MAX_SAFE_INTEGER) : 0
  const perMinute = values.live ? integer(values['per-minute'], 1, Number.MAX_SAFE_INTEGER) : 0
  const port = integer(values.port, 1, 65535)
  const grade = integer(values.grade, 1, 2)
  const catalog = JSON.parse(await readFile(new URL('../frontend/src/chamberVenues.json', import.meta.url)))
  const candidates = writtenCandidates(origin, grade, catalog, values.all ? Infinity : 20)
  const base = 'http://127.0.0.1:' + port
  const configResponse = await fetch(base + '/api/chamber-experiment', {redirect:'error'})
  if (!configResponse.ok) throw Error('Dedicated experiment server unavailable.')
  const config = await configResponse.json()
  if (config.provider !== provider || config.stopped !== null || config.externalStarts !== 0 ||
      (values.live && (!Number.isSafeInteger(config.budget) || config.budget < 1 || config.budget > budget ||
        !Number.isSafeInteger(config.perMinute) || config.perMinute < 1 || config.perMinute > perMinute))) {
    throw Error('Experiment server provider, limits or initial state mismatch.')
  }

  let externalStarts = 0, localRejections = 0, upstreamLimits = 0, authFailures = 0, skipped = 0
  const clock = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul', year:'numeric',month:'2-digit',
    day:'2-digit',hour:'2-digit',hourCycle:'h23'})
  const timeSlot = clock.format(new Date()) + ' KST'
  const result = await measure(candidates, async group => {
    const location = ({id,name,lat,lng}) => ({id,name,lat,lng})
    const response = await fetch(base + '/api/route-comparisons', {method:'POST', redirect:'error',
      headers:{'Content-Type':'application/json','X-OneSearch-Experiment':'1'},
      body:JSON.stringify({origin:location(origin), destinations:group.map(location)})})
    if (!response.ok) throw Error('POST_FAILED')
    const count = key => integer(response.headers.get('X-Experiment-' + key), 0, group.length)
    const starts = count('External-Starts'), rejected = count('Local-Rejections')
    const limited = count('Upstream-Limits'), denied = count('Auth-Failures'), omitted = count('Skipped')
    externalStarts += starts
    localRejections += rejected
    upstreamLimits += limited
    authFailures += denied
    skipped += omitted
    const {results} = await response.json()
    const measured = measurements(group.slice(0, group.length - omitted), provider, results)
    const stop = denied ? 'AUTH_FAILURE' : limited ? 'UPSTREAM_LIMIT' : rejected ? 'LOCAL_LIMIT' : omitted ? 'STOPPED' : null
    return {results:measured, stop}
  })
  const {milestones, ...aggregate} = result
  console.log(JSON.stringify({provider, origin:origin.id, grade, timeSlot, scope:values.all ? 'all' : 'nearest20',
    ...aggregate, externalStarts, externalCountComplete:result.stopped !== 'POST_FAILED',
    localRejections, upstreamLimits, authFailures, skipped, completedBatches:milestones.length}))
  if (result.stopped) process.exitCode = 1
}

run().catch(() => {
  console.error('Experiment could not start. Check the CLI arguments and dedicated loopback server configuration.')
  process.exitCode = 1
})
