import test from 'node:test'
import assert from 'node:assert/strict'
import { generate, type Complete } from '../server/analysis'
import { challenge, verify, authorize } from '../server/auth'
import { sampleRun, sampleResult } from '../src/lib/sample'
import { narrativeRefs, resultSchema, type Run } from '../src/lib/contracts'
import { statistics } from '../src/lib/stats'

test('sample sections cite existing messages and the study registry', () => {
  resultSchema.parse(sampleResult)
  assert.ok(narrativeRefs(sampleResult.narrative).every((id) => sampleRun.messages[id]))
  const stats = statistics(sampleRun.messages)
  assert.deepEqual(stats.totals, { you: 9, ex: 9 })
  assert.equal(stats.channels.length, 3)
})
test('an explicit boundary takes precedence, and rules report their provenance', async () => {
  const r = await generate(sampleRun)
  assert.equal(r.narrative.call, 'no')
  assert.equal(r.narrative.refs[0], 15)
  assert.equal(r.origin.mode, 'rules')
  assert.equal(r.origin.writer, null)
})
test('mutual explicit intent can yield yes and a later withdrawal changes it', async () => {
  const run: Run = {
    profile: sampleRun.profile,
    messages: [
      { side: 'you', platform: 'WhatsApp', at: null, text: 'I want us to try again.' },
      { side: 'ex', platform: 'WhatsApp', at: null, text: 'I want to get back together.' },
    ],
  }
  assert.equal((await generate(run)).narrative.call, 'yes')
  run.messages.push({ ...run.messages[1], text: 'Please stop contacting me.' })
  assert.equal((await generate(run)).narrative.call, 'no')
  assert.equal(statistics(run.messages).replies.you, null)
  run.messages = [
    ...run.messages.slice(0, 2),
    { ...run.messages[0], text: "I don't want to get back together." },
  ]
  const selfBoundary = await generate(run)
  assert.equal(selfBoundary.narrative.call, 'no')
  assert.equal(selfBoundary.narrative.refs[0], 2)
  assert.match(selfBoundary.narrative.lead, /Jamie put a boundary/)
})
test('retry a bad chapter once and retain the actual writer on valid recovery', async () => {
  let writes = 0
  const complete: Complete = async (r) => {
    if (r.task === 'read')
      return {
        model: 'reader-id',
        value: { evidence: sampleRun.messages.map((_, id) => ({ id, note: 'Source checked.' })) },
      }
    writes++
    return {
      model: 'writer-id',
      value: writes === 1 ? { ...sampleResult.narrative, refs: [999] } : sampleResult.narrative,
    }
  }
  const result = await generate(sampleRun, { complete })
  assert.equal(writes, 2)
  assert.deepEqual(result.origin, {
    mode: 'live',
    batches: 1,
    modelBatches: 1,
    reader: 'reader-id',
    writer: 'writer-id',
  })
})
test('unverified IDs, invented quotations, and a contradicted boundary never reach the output', async () => {
  for (const n of [
    { ...sampleResult.narrative, refs: [999] },
    { ...sampleResult.narrative, lead: 'They told you “made-up sentence nobody said”.' },
    { ...sampleResult.narrative, call: 'yes' },
  ]) {
    let writes = 0
    const r = await generate(sampleRun, {
      complete: async ({ task }) => {
        if (task === 'read')
          return {
            model: 'reader',
            value: {
              evidence: sampleRun.messages.map((_, id) => ({ id, note: 'Source checked.' })),
            },
          }
        writes++
        return { model: 'writer', value: n }
      },
    })
    assert.equal(writes, 2)
    assert.equal(r.origin.mode, 'mixed')
    assert.equal(r.origin.writer, null)
    assert.equal(r.narrative.call, 'no')
  }
})
test('long archives send every message to the reader and invalid batches degrade explicitly', async () => {
  const messages = Array.from({ length: 180 }, (_, i) => ({
    ...sampleRun.messages[i % 18],
    text: 'Long message ' + i + ' ' + '.'.repeat(1000),
  }))
  const seen = new Set<number>()
  const r = await generate(
    { profile: sampleRun.profile, messages },
    {
      complete: async (req) => {
        if (req.task === 'write') throw Error('offline')
        const batch = (req.data as { messages: { id: number }[] }).messages
        for (const item of batch) seen.add(item.id)
        if (!batch[0].id)
          return { model: 'reader', value: { evidence: [{ id: -1, note: 'invalid' }] } }
        return {
          model: 'reader',
          value: { evidence: [{ id: batch[0].id, note: 'The start of this batch.' }] },
        }
      },
    },
  )
  assert.equal(seen.size, messages.length)
  assert.ok(r.origin.batches > 1)
  assert.equal(r.origin.modelBatches, r.origin.batches - 1)
})
test('preview codes are single-use and hosted installations require an email provider', async () => {
  const local = { local: true },
    mail = await challenge(local, 'preview@example.test')
  assert.match(mail.previewCode!, /^\d{6}$/)
  await assert.rejects(verify(local, mail.method, 'xxxxxx'))
  const session = await verify(local, mail.method, mail.previewCode!)
  await authorize(local, session.token)
  await assert.rejects(verify(local, mail.method, mail.previewCode!))
  await assert.rejects(challenge({ local: false }, 'preview@example.test'), /not been configured/)
  await assert.rejects(authorize(local, 'made-up-session'))
})
test('a persistently invalid chapter falls back without discarding other verified chapters', async () => {
  const result = await generate(sampleRun, {
    complete: async (r) => {
      if (r.task === 'read')
        return {
          model: 'reader',
          value: { evidence: [{ id: 15, note: 'The decisive boundary.' }] },
        }
      return {
        model: 'writer',
        value: {
          ...sampleResult.narrative,
          counter: { ...sampleResult.narrative.counter, refs: [999] },
        },
      }
    },
  })
  assert.deepEqual(result.origin.ruleChapters, ['counter'])
  assert.equal(result.origin.writer, 'writer')
  assert.equal(result.origin.mode, 'mixed')
  assert.deepEqual(result.narrative.signals, sampleResult.narrative.signals)
  assert.notDeepEqual(result.narrative.counter.refs, [999])
})
