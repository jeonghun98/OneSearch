import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluate,batches,measure,measurements} from './chamber-metrics.mjs'

const ok = durationSeconds => ({status:'OK', durationSeconds})
for (const rank of [1,6,11,16]) {
  test('distance rank '+rank+' is fastest', () => {
    const rows = Array.from({length:20},(_,i) => ok(i === rank-1 ? 300 : 600+i))
    const {policies,partial} = evaluate(rows)
    assert.equal(partial,false)
    for (const policy of policies) {
      assert.equal(policy.fastestIncluded, policy.limit >= rank)
      assert.equal(policy.missedSeconds, policy.limit >= rank ? 0 : 300)
      assert.equal(policy.topThreeIncluded, policy.limit >= rank ? 3 : 2)
    }
  })
}
test('tied fastest and top-three boundary follow distance order', () => {
  const rows = Array.from({length:8},(_,i) => ok([300,301,301,305,304,300,301,305][i]))
  assert.deepEqual(evaluate(rows).policies.map(p => [p.fastestIncluded,p.topThreeIncluded,p.missedSeconds]),
    [[true,2,0],[true,3,0],[true,3,0],[true,3,0]])
})
test('no route, unknown, and a later success', () => {
  const rows = Array(6).fill({status:'NO_ROUTE'})
  const none = evaluate(rows)
  assert.equal(none.partial,false)
  assert.equal(none.zeroSuccess,true)
  assert.equal(none.policies[0].fastestIncluded,null)
  assert.equal(none.policies[0].missedSeconds,null)
  rows[5]=ok(99)
  let first = evaluate(rows).policies[0]
  assert.equal(first.zeroSuccess,true)
  assert.equal(first.fastestIncluded,false)
  assert.equal(first.missedSeconds,null)
  for (const status of ['UPSTREAM_TIMEOUT','UPSTREAM_ERROR','RATE_LIMITED']) {
    rows[0]={status}
    const mixed = evaluate(rows)
    assert.equal(mixed.partial,true)
    assert.equal(mixed.counts[status],1)
  }
})
test('batch sizes and id uniqueness including tails', () => {
  for (let n=0;n<=62;n++) {
    const rows = Array.from({length:n},(_,i)=>i)
    const groups = batches(rows)
    assert.deepEqual(groups.flat(), n<2 ? [] : rows)
    assert.ok(groups.every(group=>group.length>=2 && group.length<=5))
  }
})
test('stopping within a batch keeps a measured prefix and does not retry', async () => {
  const candidates = Array.from({length:20},(_,i)=>i)
  const seen = []
  const summary = await measure(candidates,async group=>{
    seen.push(group)
    return group[0] === 0 ? {results:group.map(()=>ok(90))} :
      {results:[{status:'RATE_LIMITED'}],stop:'LOCAL_LIMIT'}
  })
  assert.deepEqual(seen.map(x=>x.length),[5,5])
  assert.equal(summary.posts,2)
  assert.equal(summary.counts.UNMEASURED,14)
  assert.equal(summary.counts.RATE_LIMITED,1)
  assert.equal(summary.partial,true)
})
test('malformed, duplicate and provider-mismatched rows cannot silently affect ranking', () => {
  const group = [{id:'a'},{id:'b'}]
  const row = {destinationId:'a',provider:'MOCK',...ok(30)}
  assert.throws(()=>measurements(group,'MOCK',[row,row]))
  assert.throws(()=>measurements(group,'MOCK',[row,{...row,destinationId:'b',provider:'KAKAO'}]))
  assert.throws(()=>measurements(group,'MOCK',[row,{...row,destinationId:'b',durationSeconds:null}]))
  assert.deepEqual(measurements(group,'MOCK',[{...row,destinationId:'b',durationSeconds:40},row]),[ok(30),ok(40)])
})
