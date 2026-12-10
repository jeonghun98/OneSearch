// Rows follow candidate distance order. A null row has not been measured.
export function evaluate(rows) {
  const counts = {OK: 0, NO_ROUTE: 0, UPSTREAM_TIMEOUT: 0, UPSTREAM_ERROR: 0, RATE_LIMITED: 0, UNMEASURED: 0}
  const successes = []
  for (const [index, row] of rows.entries()) {
    counts[row?.status ?? 'UNMEASURED']++
    if (row?.status === 'OK') successes.push({index, seconds: row.durationSeconds})
  }
  successes.sort((a, b) => a.seconds - b.seconds || a.index - b.index)
  const best = successes[0]?.seconds
  return {
    referenceSize: rows.length, counts, zeroSuccess: !successes.length,
    partial: counts.OK + counts.NO_ROUTE !== rows.length,
    policies: [5, 10, 15, 20].map(limit => {
      const winner = successes.find(({index}) => index < limit)
      const policyCounts = Object.fromEntries(Object.keys(counts).map(status => [status, 0]))
      for (const row of rows.slice(0,limit)) policyCounts[row?.status ?? 'UNMEASURED']++
      return {
        limit, size: Math.min(rows.length, limit), counts: policyCounts, zeroSuccess: !winner,
        fastestIncluded: best === undefined ? null : winner?.seconds === best,
        topThreeIncluded: successes.slice(0, 3).filter(({index}) => index < limit).length,
        topThreeSize: Math.min(3, successes.length),
        missedSeconds: winner ? winner.seconds - best : null,
      }
    }),
  }
}

export function batches(candidates) {
  const groups = []
  let start = 0
  while (candidates.length - start >= 2) {
    const size = candidates.length - start === 6 ? 4 : 5
    groups.push(candidates.slice(start, start + size))
    start += size
  }
  return groups
}

// Store only the status and seconds needed for the aggregate and reconcile the
// whole response before accepting it. Neither IDs nor raw routes leave the run.
export function measurements(group, provider, results) {
  if (!Array.isArray(results) || results.length !== group.length) throw Error('INVALID_RESPONSE')
  const byId = new Map(results.map(row => [row.destinationId, row]))
  return group.map(({id}) => {
    const row = byId.get(id)
    if (!row || row.provider !== provider ||
        !['OK','NO_ROUTE','UPSTREAM_TIMEOUT','UPSTREAM_ERROR','RATE_LIMITED'].includes(row.status)) {
      throw Error('INVALID_RESPONSE')
    }
    if (row.status === 'OK' && (!Number.isSafeInteger(row.durationSeconds) || row.durationSeconds < 0)) {
      throw Error('INVALID_RESPONSE')
    }
    return {status: row.status, durationSeconds: row.durationSeconds}
  })
}

export async function measure(candidates, post) {
  const rows = Array(candidates.length).fill(null)
  const started = performance.now()
  const milestones = []
  let posts = 0
  let received = 0
  let stopped = candidates.length < 2 ? 'INSUFFICIENT_CANDIDATES' : null
  for (const group of batches(candidates)) {
    posts++
    try {
      const {results, stop} = await post(group)
      for (const result of results) rows[received++] = result
      milestones.push({received, elapsedMs: performance.now() - started})
      if (stop) { stopped = stop; break }
    } catch {
      stopped = 'POST_FAILED'
      break
    }
  }
  return {posts, stopped, milestones, ...evaluate(rows)}
}
