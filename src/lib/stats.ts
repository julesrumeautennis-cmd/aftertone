import type { Message, Side } from './contracts'

export function statistics(messages: Message[]) {
  const totals = { you: 0, ex: 0 }
  const starts = { you: 0, ex: 0 }
  const days = new Set<string>()
  const channels = new Set(messages.map((m) => m.platform))
  const turns: Record<Side, number[]> = { you: [], ex: [] }
  const previous = new Map<string, { side: Side; time: number }>()
  const dated = messages.filter((m) => m.at).sort((a, b) => a.at!.localeCompare(b.at!))
  for (const m of messages) totals[m.side]++
  for (const m of dated) {
    const t = Date.parse(m.at!)
    days.add(m.at!.slice(0, 10))
    const prev = previous.get(m.platform)
    if (!prev || t - prev.time >= 12 * 3600000) starts[m.side]++
    else if (prev.side !== m.side) turns[m.side].push((t - prev.time) / 60000)
    previous.set(m.platform, { side: m.side, time: t })
  }
  function median(xs: number[]) {
    if (!xs.length) return null
    xs.sort((a, b) => a - b)
    const i = Math.floor(xs.length / 2)
    return xs.length % 2 ? xs[i] : (xs[i - 1] + xs[i]) / 2
  }
  return {
    total: messages.length,
    totals,
    starts,
    days: days.size,
    channels: [...channels],
    dated: dated.length,
    first: dated[0]?.at || null,
    last: dated.at(-1)?.at || null,
    replies: { you: median(turns.you), ex: median(turns.ex) },
  }
}
export function dateText(at: string | null, long = false) {
  if (!at) return 'Date unavailable'
  return new Intl.DateTimeFormat('en-US', {
    month: long ? 'long' : 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(at))
}
export function timing(minutes: number | null) {
  if (minutes === null) return '—'
  if (minutes < 1) return '<1 min'
  return minutes < 60 ? Math.round(minutes) + ' min' : (minutes / 60).toFixed(1) + ' hr'
}
