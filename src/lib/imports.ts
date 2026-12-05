import { strFromU8, unzipSync } from 'fflate'
import type { Platform, RawMessage, Thread, Run, Profile, Side } from './contracts'
import { requestBytes, runSchema } from './contracts'

export type DateOrder = 'auto' | 'mdy' | 'dmy'
type Row = Record<string, unknown>
const row = (v: unknown): Row =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Row) : {}
const string = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const ignorable =
  /^(?:<(?:(?:media|image|video|audio|sticker|document|contact card|gif) omitted|attached:[^>]+)>|(?:media|image|video|audio|sticker|document|gif) omitted|this message was deleted|you deleted this message|ce message a été supprimé|[a-zéèê ]+ omis(?:e)?)$/i
const trim = (s: string) => s.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim()
function textMessage(
  author: string,
  text: string,
  at: string | null,
  platform: Platform,
): RawMessage[] {
  text = trim(text)
  author = trim(author)
  return author && text && !ignorable.test(text) ? [{ author, text, at, platform }] : []
}
function timestamp(v: unknown): string | null {
  if (v === null || v === undefined || v === '') return null
  const s = String(v).trim()
  const n = /^\d+(?:\.\d+)?$/.test(s) ? Number(s) : NaN
  const ms = Number.isFinite(n)
    ? n >= 1e14
      ? n / 1000
      : n < 1e11
        ? n * 1000
        : n
    : Date.parse(s.replace(/ UTC$/, 'Z').replace(/^(\d{4}-\d\d-\d\d) /, '$1T'))
  return Number.isFinite(ms) && Math.abs(ms) < 8.64e15 ? new Date(ms).toISOString() : null
}
function metaText(s: string) {
  if (!/[ÃÂðâ]/.test(s) || [...s].some((c) => c.codePointAt(0)! > 255)) return s
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(
      Uint8Array.from(s, (c) => c.charCodeAt(0)),
    )
  } catch {
    return s
  }
}
const header =
  /^\[?(\d{1,4})[./-](\d{1,2})[./-](\d{1,4})[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]\.?m\.?)?\s*(?:\]\s*(?:-\s*)?|\s+-\s+)(.*)$/i

export function parseWhatsApp(content: string, title: string, order: DateOrder = 'auto'): Thread[] {
  const entries: { h: RegExpMatchArray; parts: string[] }[] = []
  for (const line of content.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const clean = trim(line.replace(/\u202f/g, ' '))
    const h = clean.match(header)
    if (h) entries.push({ h, parts: [h[8]] })
    else if (clean && entries.length) entries[entries.length - 1].parts.push(clean)
  }
  const dayFirst =
    order === 'dmy' ||
    (order === 'auto' && entries.some(({ h }) => h[1].length !== 4 && +h[1] > 12))
  const messages = entries.flatMap(({ h, parts }) => {
    const pair = parts.join('\n').match(/^(.{1,160}?):\s+([\s\S]+)$/)
    if (!pair) return []
    const iso = h[1].length === 4
    const yy = iso ? +h[1] : +h[3]
    const year = yy < 100 ? (yy >= 70 ? 1900 : 2000) + yy : yy
    const month = iso || dayFirst ? +h[2] : +h[1]
    const day = iso ? +h[3] : dayFirst ? +h[1] : +h[2]
    let hour = +h[4]
    if (h[7]) hour = (hour % 12) + (h[7].toLowerCase().startsWith('p') ? 12 : 0)
    const d = new Date(Date.UTC(year, month - 1, day, hour, +h[5], +(h[6] || 0)))
    const at =
      d.getUTCMonth() + 1 === month && d.getUTCDate() === day && hour < 24 && +h[5] < 60
        ? d.toISOString()
        : null
    return textMessage(pair[1], pair[2], at, 'WhatsApp')
  })
  return messages.length ? [{ platform: 'WhatsApp', title, key: 'wa:' + title, messages }] : []
}
function instagramJson(v: unknown, path: string): Thread[] {
  const obj = row(v)
  if (!Array.isArray(obj.messages)) return []
  const names = (Array.isArray(obj.participants) ? obj.participants : [])
    .map((v) => metaText(string(row(v).name)))
    .filter(Boolean)
    .sort()
  const title = metaText(string(obj.title)) || names.join(' & ') || path
  const key =
    string(obj.thread_path) ||
    (/\/message_\d+\./i.test(path)
      ? path.replace(/\/message_\d+\.[^/]+$/i, '')
      : title + '|' + names.join('|'))
  const messages = obj.messages.flatMap((v) => {
    const m = row(v)
    if (m.is_unsent || m.is_deleted) return []
    return textMessage(
      metaText(string(m.sender_name)),
      metaText(string(m.content)),
      timestamp(m.timestamp_ms ?? m.timestamp),
      'Instagram',
    )
  })
  return messages.length ? [{ key: 'ig:' + key, title, messages, platform: 'Instagram' }] : []
}
function snapchatJson(v: unknown): Thread[] {
  const byPeer = new Map<string, RawMessage[]>()
  const add = (peer: string, author: string, m: Row) => {
    if (
      !peer ||
      !author ||
      (m['Media Type'] && !['TEXT', 'CHAT'].includes(String(m['Media Type']).toUpperCase()))
    )
      return
    const messages = textMessage(
      author,
      string(m.Content) || string(m.Text),
      timestamp(m['Created(microseconds)'] ?? m.Created ?? m.timestamp),
      'Snapchat',
    )
    if (!messages.length) return
    if (!byPeer.has(peer)) byPeer.set(peer, [])
    byPeer.get(peer)!.push(...messages)
  }
  for (const [name, items] of Object.entries(row(v))) {
    if (!Array.isArray(items)) continue
    for (const item of items) {
      const m = row(item)
      if (/^Received (?:Saved )?Chat History$/i.test(name)) add(string(m.From), string(m.From), m)
      else if (/^Sent (?:Saved )?Chat History$/i.test(name))
        add(string(m.To), string(m.From) || 'You (Snapchat)', m)
      else
        add(
          name,
          string(m.From) || (m.IsSender === true || m.isSender === true ? 'You (Snapchat)' : name),
          m,
        )
    }
  }
  return [...byPeer].map(([title, messages]) => ({
    key: 'snap:' + title,
    title,
    messages,
    platform: 'Snapchat',
  }))
}
function htmlThreads(html: string, path: string, platform: Platform): Thread[] {
  const template = document.createElement('template')
  template.innerHTML = html
  const doc = template.content
  const out: RawMessage[] = []
  if (platform === 'Snapchat') {
    const title = (doc.querySelector('h1')?.textContent || path.split('/').pop() || 'Snapchat')
      .replace(/^Chat history (?:with|for)\s+/i, '')
      .replace(/\.html$/i, '')
      .trim()
    for (const heading of doc.querySelectorAll('h4')) {
      let card = heading.parentElement
      while (card && !card.querySelector('h6')) card = card.parentElement
      if (!card || card.querySelectorAll('h4').length !== 1) continue
      const body = card.querySelector('p')
      if (
        !body ||
        /^(?:MEDIA|IMAGE|VIDEO|AUDIO|STICKER)$/i.test(
          card.querySelector('span')?.textContent?.trim() || '',
        )
      )
        continue
      body.querySelectorAll('br').forEach((br) => br.replaceWith('\n'))
      out.push(
        ...textMessage(
          heading.textContent || '',
          body.textContent || '',
          timestamp(card.querySelector('h6')?.textContent),
          platform,
        ),
      )
    }
    return out.length ? [{ key: 'snap:' + title, title, platform, messages: out }] : []
  }
  const title = doc.querySelector('title')?.textContent?.trim() || path
  for (const card of doc.querySelectorAll('div._a6-g')) {
    const author = card.querySelector('._a6-h')?.textContent || ''
    const body =
      card.querySelector('._a6-p > div > div:nth-child(2)') || card.querySelector('._a6-p')
    if (!body || body.querySelector('img,video,audio')) continue
    out.push(
      ...textMessage(
        author,
        body.textContent || '',
        timestamp(card.querySelector('._a6-o')?.textContent),
        platform,
      ),
    )
  }
  return out.length
    ? [
        {
          key: 'ig:' + (path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : title),
          title,
          platform,
          messages: out,
        },
      ]
    : []
}
export function parseDocument(
  content: string,
  path: string,
  platform: Platform,
  order: DateOrder = 'auto',
): Thread[] {
  if (/\.txt$/i.test(path) && platform === 'WhatsApp') return parseWhatsApp(content, path, order)
  if (/\.html?$/i.test(path) && platform !== 'WhatsApp') return htmlThreads(content, path, platform)
  if (!/\.json$/i.test(path) || platform === 'WhatsApp') return []
  let v: unknown
  try {
    v = JSON.parse(content.replace(/^\uFEFF/, ''))
  } catch {
    throw Error('This JSON file is incomplete. Download a fresh copy of the export.')
  }
  return platform === 'Instagram' ? instagramJson(v, path) : snapchatJson(v)
}
const fingerprint = (m: RawMessage) => JSON.stringify([m.platform, m.author, m.at, m.text])
export function mergeThreads(threads: Thread[]) {
  const groups = new Map<string, Thread>()
  const counts = new Map<string, Map<string, number>>()
  for (const item of threads) {
    const key = item.platform + '|' + item.key
    if (!groups.has(key)) {
      groups.set(key, { ...item, messages: [] })
      counts.set(key, new Map())
    }
    const known = counts.get(key)!
    const batch = new Map<string, number>()
    for (const m of item.messages) {
      const id = fingerprint(m),
        n = (batch.get(id) || 0) + 1
      batch.set(id, n)
      if (n > (known.get(id) || 0)) groups.get(key)!.messages.push(m)
    }
    for (const [id, n] of batch) known.set(id, Math.max(n, known.get(id) || 0))
  }
  return [...groups.values()].map((t) => ({
    ...t,
    messages: t.messages.sort((a, b) => (a.at || '~').localeCompare(b.at || '~')),
  }))
}
function candidate(path: string, platform: Platform) {
  if (/(?:^|\/)(?:__MACOSX|\.[^/]+)\//.test(path)) return false
  if (platform === 'WhatsApp') return /\.txt$/i.test(path)
  if (platform === 'Instagram') return /(?:^|\/)message(?:_\d+)?\.(?:json|html?)$/i.test(path)
  return /(?:^|\/)(?:chat_history\.json|subpage_[^/]+\.html?)$/i.test(path)
}
export async function importFiles(
  files: File[],
  platform: Platform,
  order: DateOrder,
): Promise<Thread[]> {
  const threads: Thread[] = []
  let uncompressed = 0
  for (const file of files) {
    if (file.size > 160 * 1024 * 1024)
      throw Error('This file exceeds 160 MB. Unzip it and choose the individual chat files.')
    if (/\.zip$/i.test(file.name)) {
      const data = new Uint8Array(await file.arrayBuffer())
      const parts = unzipSync(data, {
        filter: (entry) => {
          if (!candidate(entry.name, platform)) return false
          uncompressed += entry.originalSize
          if (uncompressed > 40 * 1024 * 1024)
            throw Error(
              'These transcripts exceed 40 MB. Select a single conversation folder or a shorter export.',
            )
          return true
        },
      })
      for (const [path, bytes] of Object.entries(parts))
        threads.push(
          ...parseDocument(
            strFromU8(bytes),
            platform === 'WhatsApp' ? file.name.replace(/\.zip$/i, '') + '/' + path : path,
            platform,
            order,
          ),
        )
    } else {
      uncompressed += file.size
      if (uncompressed > 40 * 1024 * 1024)
        throw Error('Choose less than 40 MB of chat text at a time.')
      threads.push(...parseDocument(await file.text(), file.name, platform, order))
    }
  }
  if (!threads.length)
    throw Error(
      'No readable messages found. Check the export guide and select a chat file that contains text.',
    )
  return mergeThreads(threads)
}
export const aliasKey = (platform: Platform, name: string) => JSON.stringify([platform, name])
export function buildRun(
  threads: Thread[],
  mapping: Record<string, 'a' | 'b' | 'skip'>,
  self: 'a' | 'b',
  profile: Profile,
): Run {
  const messages: Run['messages'] = []
  const known = new Map<string, number>()
  for (const t of mergeThreads(threads)) {
    const copies = new Map<string, number>()
    for (const m of t.messages) {
      const slot = mapping[aliasKey(m.platform, m.author)]
      if (!slot || slot === 'skip') continue
      const side: Side = slot === self ? 'you' : 'ex'
      const normalized = { platform: m.platform, side, at: m.at, text: m.text }
      // Distinct files can overlap. Preserve repeated messages within each file.
      const id = JSON.stringify([m.platform, side, m.at || t.key, m.text])
      const count = (copies.get(id) || 0) + 1
      copies.set(id, count)
      if (count > (known.get(id) || 0)) messages.push(normalized)
    }
    for (const [id, count] of copies) known.set(id, Math.max(count, known.get(id) || 0))
  }
  messages.sort((a, b) => (a.at || '~').localeCompare(b.at || '~'))
  if (messages.some((m) => m.text.length > 18000))
    throw Error(
      'One message exceeds 18,000 characters. Shorten that message in a copy of the export.',
    )
  if (new Set(messages.map((m) => m.side)).size !== 2)
    throw Error('Assign at least one message to each person.')
  if (messages.length > 20000) throw Error('Choose a shorter export with up to 20,000 messages.')
  const run = { profile, messages }
  if (new TextEncoder().encode(JSON.stringify(run)).length > requestBytes)
    throw Error('The selected text exceeds the report limit. Export a shorter date range.')
  return runSchema.parse(run)
}
