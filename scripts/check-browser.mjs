import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { zipSync, strToU8 } from 'fflate'

const url = process.env.AFTERTONE_URL || 'http://127.0.0.1:4826'
const macChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const executablePath = process.env.CHROME_BIN || (existsSync(macChrome) ? macChrome : undefined)
const browser = await chromium.launch({ executablePath, headless: true })
const errors = []
const excluded = 'UNSELECTED_FIXTURE'
const data = (v) => strToU8(JSON.stringify(v))
const file = (name, buffer) => ({
  name,
  mimeType: 'application/octet-stream',
  buffer: Buffer.from(buffer),
})
try {
  const page = await browser.newPage({ viewport: { width: 1140, height: 850 } })
  page.on('pageerror', (e) => errors.push(e.message))
  let submitted = null
  const apiPaths = []
  page.on('request', (r) => {
    if (!r.url().startsWith(url + '/api/')) return
    apiPaths.push(new URL(r.url()).pathname)
    if (r.url() === url + '/api/report') submitted = r.postDataJSON()
  })
  // Use real file inputs in both development and the production build.
  const htmlFixtures = [
    [
      'Snapchat',
      'subpage_Alex.html',
      '<h1>Chat History with Alex</h1><div><h4>Alex</h4><span>TEXT</span><p>Hi<br>there</p><h6>2026-03-06 09:05:00 UTC</h6></div>',
    ],
    [
      'Instagram',
      'message_1.html',
      '<title>Jamie and Alex</title><div class="_a6-g"><div class="_a6-h">Jamie</div><div class="_a6-p"><div><div></div><div>See you soon.</div></div></div><div class="_a6-o">March 6, 2026 9:30 am</div></div>',
    ],
  ]
  for (const [platform, filename, html] of htmlFixtures) {
    await page.goto(url + '/start')
    await page.getByRole('button', { name: /Ex-partners/ }).click()
    await page.getByRole('button', { name: new RegExp(platform) }).click()
    await page.getByTestId('file-input').setInputFiles(file(filename, html))
    await page.locator('.selected-files').waitFor()
    assert.match(await page.locator('.selected-files small').innerText(), /1 messages?$/)
  }
  await page.goto(url)
  await page.getByRole('link', { name: 'Read a sample', exact: true }).click()
  assert.match(await page.locator('.verdict-main h1').innerText(), /^No\./)
  assert.match(
    await page.locator('.verdict-main .eyebrow').innerText(),
    /Will you get back together\?/i,
  )
  await page.locator('#signals details summary').first().click()
  assert.ok(await page.locator('#signals details[open] blockquote').count())
  await page.getByRole('button', { name: 'Get my verdict' }).click()
  await page.getByRole('button', { name: /Ex-partners/ }).click()
  await page.getByRole('button', { name: /WhatsApp/ }).click()
  const wa = [
    '[03/02/26, 9:05 AM] Jamie: I have been thinking about how we left things.',
    '[03/02/26, 9:06 AM] Alex: Me too. I am sorry I walked away from that conversation.',
    '[03/02/26, 9:09 AM] Jamie: I appreciate the apology.',
    '[03/02/26, 9:12 AM] Alex: Could we talk in person this weekend?',
    '[03/02/26, 9:15 AM] Jamie: Yes. I can do Saturday.',
    '[03/02/26, 9:18 AM] Alex: How about the coffee shop at ten?',
  ].join('\n')
  await page
    .getByTestId('file-input')
    .setInputFiles(file('conversation.zip', zipSync({ '_chat.txt': strToU8(wa) })))
  await page.getByRole('button', { name: 'Add another platform' }).click()
  await page.getByRole('button', { name: /Instagram/ }).click()
  const ig = (title, messages) => ({
    title,
    participants: [{ name: 'Jamie' }, { name: title }],
    messages,
  })
  const igZip = zipSync({
    'messages/inbox/alex_11/message_1.json': data(
      ig('Alex on IG', [
        {
          sender_name: 'Alex on IG',
          timestamp_ms: Date.parse('2026-03-04T08:00Z'),
          content: 'Thank you for hearing me out. I want to get back together.',
        },
      ]),
    ),
    'messages/inbox/alex_11/message_2.json': data(
      ig('Alex on IG', [
        {
          sender_name: 'Jamie',
          timestamp_ms: Date.parse('2026-03-04T08:02Z'),
          content: 'I want us to try again too.',
        },
      ]),
    ),
    'messages/inbox/other_1/message_1.json': data(
      ig('Someone else', [{ sender_name: 'Other', timestamp_ms: 123, content: excluded }]),
    ),
  })
  await page.getByTestId('file-input').setInputFiles(file('instagram.zip', igZip))
  await page
    .getByLabel('Choose one conversation')
    .selectOption({ label: 'Alex on IG · 2 messages' })
  await page.getByRole('button', { name: 'Add selected thread' }).click()
  await page.getByRole('button', { name: 'Add another platform' }).click()
  await page.getByRole('button', { name: /Snapchat/ }).click()
  const snap = {
    Alex: [
      {
        From: 'Alex',
        Created: '2026-03-06 09:05:00 UTC',
        Content: 'Reserved the table for ten tomorrow. I want a real second chance.',
        'Media Type': 'TEXT',
      },
      {
        From: 'Jamie',
        Created: '2026-03-06 09:12:00 UTC',
        Content: 'See you there. Let’s get back together and do this properly.',
        'Media Type': 'TEXT',
      },
    ],
    Other: [{ From: 'Other', Content: excluded }],
  }
  await page
    .getByTestId('file-input')
    .setInputFiles(file('chat_history.json', JSON.stringify(snap)))
  await page.getByLabel('Choose one conversation').selectOption({ label: 'Alex · 2 messages' })
  await page.getByRole('button', { name: 'Add selected thread' }).click()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  for (const label of await page.locator('.aliases label').all()) {
    const name = await label.locator('strong').innerText()
    await label.locator('select').selectOption(name === 'Jamie' ? 'a' : 'b')
  }
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByLabel('Person A', { exact: true }).fill('Jamie')
  await page.getByLabel('Person B', { exact: true }).fill('Alex')
  await page.getByRole('radio', { name: 'This is me' }).first().check()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'English (UK)' }).click()
  assert.equal(await page.locator('input[type="email"], [autocomplete="one-time-code"]').count(), 0)
  assert.equal(await page.getByRole('button', { name: 'Read my case' }).isDisabled(), true)
  assert.deepEqual(apiPaths, [])
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Read my case' }).click()
  await page.waitForURL('**/report', { timeout: 330000 })
  assert.match(await page.locator('.verdict-main h1').innerText(), /^Yes\./)
  assert.deepEqual(apiPaths, ['/api/report'])
  assert.equal(submitted.messages.length, 10)
  assert.equal(submitted.profile.language, 'en-GB')
  assert.deepEqual([...new Set(submitted.messages.map((m) => m.platform))].sort(), [
    'Instagram',
    'Snapchat',
    'WhatsApp',
  ])
  assert.ok(!JSON.stringify(submitted).includes(excluded))
  const sources = await page.locator('.case-notes').innerText()
  if (process.env.EXPECT_LIVE === '1') {
    assert.match(sources, /Qwen4 35B-A3B/)
    assert.match(sources, /Claude Opus 5.5/)
    assert.equal(await page.locator('.model-notice').count(), 0)
  }
  await page.locator('#research').scrollIntoViewIfNeeded()
  assert.ok((await page.locator('.study>a').count()) >= 2)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(url + '/sample')
  await page.locator('h1').waitFor()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.getByRole('button', { name: 'Your data' }).click()
  assert.ok(await page.locator('dialog[open]').isVisible())
  await page.keyboard.press('Escape')
  assert.deepEqual(errors, [])
  console.log(
    'PASS · six-step onboarding, three sources, multipart thread selection, alias mapping, consent, report receipts, research, mobile layout and privacy dialog.',
  )
  console.log(sources)
} finally {
  await browser.close()
}
