import { narrativeRefs, progressSchema, type Run, type Result } from './contracts'
export async function requestReport(
  run: Run,
  signal: AbortSignal,
  progress: (message: string) => void,
): Promise<Result> {
  const r = await fetch('/api/report', {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(run),
  })
  if (!r.ok) {
    const v = await r.json()
    throw Error(v.error || 'Unable to start the reading.')
  }
  if (!r.body) throw Error('The report stream could not be opened.')
  const reader = r.body.getReader(),
    decoder = new TextDecoder()
  let buffer = '',
    result: Result | null = null
  function line(s: string) {
    if (!s.trim()) return
    const event = progressSchema.parse(JSON.parse(s))
    if (event.type === 'progress') progress(event.message)
    else if (event.type === 'result') result = event.result
    else throw Error(event.message)
  }
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const parts = buffer.split('\n')
    buffer = parts.pop() || ''
    parts.forEach(line)
  }
  line(buffer + decoder.decode())
  if (!result) throw Error('The connection ended before the report arrived. Try again.')
  if (narrativeRefs((result as Result).narrative).some((id) => id >= run.messages.length))
    throw Error(
      'The report referenced a message outside the selected conversation. Please try again.',
    )
  return result
}
