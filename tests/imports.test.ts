import test from 'node:test'
import assert from 'node:assert/strict'
import { zipSync, strToU8 } from 'fflate'
import {
  parseWhatsApp,
  parseDocument,
  mergeThreads,
  importFiles,
  buildRun,
  aliasKey,
} from '../src/lib/imports'
import { statistics } from '../src/lib/stats'
import { sampleRun } from '../src/lib/sample'

test('iOS and Android formats, 24-hour/12-hour dates, continuations and system messages', () => {
  const ios =
    '[02/19/24, 9:01:30 PM] Ada: Hello\nsecond line\n[02/19/24, 9:02:30 PM] Bea: <Media omitted>\n[02/19/24, 9:03:00 PM] Chats are encrypted'
  const [thread] = parseWhatsApp(ios, 'iOS')
  assert.equal(thread.messages.length, 1)
  assert.equal(thread.messages[0].text, 'Hello\nsecond line')
  assert.equal(thread.messages[0].at, '2024-02-19T21:01:30.000Z')
  const [android] = parseWhatsApp(
    '04/05/2026, 16:01 - Ada: One\n15/05/2026, 16:03 - Bea: Two',
    'Android',
  )
  assert.equal(android.messages[0].at, '2026-05-04T16:01:00.000Z')
  assert.equal(
    parseWhatsApp('01/02/26, 08:01 - Ada: Hi', 'Phone', 'dmy')[0].messages[0].at,
    '2026-02-01T08:01:00.000Z',
  )
})
test('Instagram combines multipart JSON by thread and preserves accented names and ordinary Unicode', async () => {
  const message = (s: string, text: string, time: number) => ({
    sender_name: s,
    content: text,
    timestamp_ms: time,
  })
  const docs = (title: string, messages: unknown[]) =>
    strToU8(JSON.stringify({ title, participants: [{ name: 'Zoë' }], messages }))
  const zip = zipSync({
    'your_instagram_activity/messages/inbox/zoe_15/message_1.json': docs('Zoë', [
      message('ZoÃ«', 'cafÃ©', 1700000020000),
    ]),
    'your_instagram_activity/messages/inbox/zoe_15/message_2.json': docs('Zoë', [
      message('Ada', '🥰', 1700000010000),
      { sender_name: 'Ada', photos: [{}] },
    ]),
    'your_instagram_activity/messages/message_requests/other/message_1.json': docs('Other', [
      message('Other', 'a different thread', 1700000010000),
    ]),
    'your_instagram_activity/comments/comments.json': strToU8('invalid JSON outside chat folders'),
  })
  const ts = await importFiles(
    [new File([new Uint8Array(zip).buffer], 'export.zip')],
    'Instagram',
    'auto',
  )
  assert.equal(ts.length, 2)
  const thread = ts.find((t) => t.title === 'Zoë')!
  assert.deepEqual(
    thread.messages.map((m) => [m.author, m.text]),
    [
      ['Ada', '🥰'],
      ['Zoë', 'café'],
    ],
  )
})
test('Snapchat selects by peer and resolves sent, received, and both epoch units', () => {
  const modern = {
    alex: [
      {
        From: 'Me',
        'Media Type': 'TEXT',
        Content: 'Hello',
        'Created(microseconds)': '1700000000000000',
      },
      { From: 'alex', Content: 'Hi', 'Created(microseconds)': 1700000001000 },
      { From: 'alex', 'Media Type': 'VIDEO', Content: 'media marker' },
    ],
    kim: [{ From: 'kim', Content: 'Separate', Created: '2024-02-02 13:00:00 UTC' }],
  }
  const threads = parseDocument(JSON.stringify(modern), 'chat_history.json', 'Snapchat')
  assert.deepEqual(
    threads.map((t) => t.messages.length),
    [2, 1],
  )
  assert.equal(threads[0].messages[0].at, '2023-11-14T22:13:20.000Z')
  assert.equal(threads[0].messages[1].at, '2023-11-14T22:13:21.000Z')
  const old = {
    'Received Saved Chat History': [{ From: 'Sam', Text: 'Hey' }],
    'Sent Saved Chat History': [{ To: 'Sam', Text: 'Hey yourself' }],
  }
  assert.deepEqual(
    parseDocument(JSON.stringify(old), 'old.json', 'Snapchat')[0].messages.map((m) => m.author),
    ['Sam', 'You (Snapchat)'],
  )
})
test('overlapping exports retain genuine repetitions and exclude unassigned participants', () => {
  const content =
    '[2/19/24, 9:01 PM] Ada: Hey\n[2/19/24, 9:01 PM] Ada: Hey\n[2/19/24, 9:02 PM] Bea: Hello\n[2/19/24, 9:03 PM] Other: unrelated'
  const a = parseWhatsApp(content, 'copy.txt')[0],
    b = parseWhatsApp(content, 'another.txt')[0]
  assert.equal(mergeThreads([a, a])[0].messages.length, 4)
  const selected = buildRun(
    [a, b],
    { [aliasKey('WhatsApp', 'Ada')]: 'b', [aliasKey('WhatsApp', 'Bea')]: 'a' },
    'b',
    sampleRun.profile,
  )
  assert.deepEqual(
    selected.messages.map((m) => m.side),
    ['you', 'you', 'ex'],
  )
  assert.equal(statistics(selected.messages).total, 3)
})
test('missing messages and unsupported data give actionable import errors', async () => {
  await assert.rejects(
    importFiles([new File(['{}'], 'manifest.json')], 'Instagram', 'auto'),
    /No readable messages/,
  )
  await assert.rejects(
    importFiles([new File(['{'], 'message_1.json')], 'Instagram', 'auto'),
    /incomplete/,
  )
  assert.throws(() => buildRun([], {}, 'a', sampleRun.profile), /each person/)
})
