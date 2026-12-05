import type { IncomingMessage, ServerResponse } from 'node:http'
import { z } from 'zod'
import { emailSchema, verifySchema, runSchema, requestBytes } from '../src/lib/contracts.js'
import { challenge, verify, authorize, limit, Failure } from './auth.js'
import { generate, openRouter } from './analysis.js'

async function body(req: IncomingMessage) {
  const cap = requestBytes + 4096
  if (Number(req.headers['content-length']) > cap)
    throw new Failure(413, 'This transcript is too large. Choose a shorter date range.')
  const parsed = (req as IncomingMessage & { body?: unknown }).body
  if (parsed !== undefined) {
    if (Buffer.byteLength(typeof parsed === 'string' ? parsed : JSON.stringify(parsed)) > cap)
      throw new Failure(413, 'This transcript is too large.')
    return typeof parsed === 'string' ? JSON.parse(parsed) : parsed
  }
  let size = 0
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    const buf = Buffer.from(chunk)
    size += buf.length
    if (size > cap) throw new Failure(413, 'This transcript is too large.')
    chunks.push(buf)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}
export async function handle(req: IncomingMessage, res: ServerResponse, dev = false) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  const json = (status: number, value: unknown) => {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(value))
  }
  try {
    if (req.method !== 'POST') throw new Failure(405, 'This endpoint accepts POST requests.')
    if (!req.headers['content-type']?.startsWith('application/json'))
      throw new Failure(415, 'Send a JSON request.')
    const origin = req.headers.origin
    if (origin && new URL(origin).host !== req.headers.host)
      throw new Failure(403, 'Open Aftertone in the same browser tab.')
    const local =
      dev &&
      ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '') &&
      /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(req.headers.host || '')
    const cfg = { local, project: process.env.STYTCH_PROJECT_ID, secret: process.env.STYTCH_SECRET }
    const path = (req.url || '').split('?')[0].replace(/\/$/, '').split('/').pop()
    if (path === 'code') {
      const { email } = emailSchema.parse(await body(req))
      limit('send:' + email.toLowerCase(), 5, 600000)
      return json(200, await challenge(cfg, email))
    }
    if (path === 'verify') {
      const { method, code } = verifySchema.parse(await body(req))
      limit('verify:' + method, 8, 600000)
      return json(200, await verify(cfg, method, code))
    }
    if (path !== 'report') throw new Failure(404, 'Unknown endpoint.')
    const token = (req.headers.authorization || '').replace(/^Bearer /, '')
    const user = await authorize(cfg, token)
    const run = runSchema.parse(await body(req))
    limit('report:' + user, 8, 3600000)
    const abort = new AbortController()
    res.on('close', () => {
      if (!res.writableEnded) abort.abort()
    })
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
    res.setHeader('X-Accel-Buffering', 'no')
    res.flushHeaders()
    const emit = (v: unknown) => {
      if (!res.destroyed) res.write(JSON.stringify(v) + '\n')
    }
    try {
      const key = process.env.OPENROUTER_API_KEY
      const report = await generate(run, {
        reader: process.env.AFTERTONE_READER,
        writer: process.env.AFTERTONE_WRITER,
        complete: key ? openRouter(key) : undefined,
        signal: abort.signal,
        progress: (message) => emit({ type: 'progress', message }),
      })
      emit({ type: 'result', result: report })
    } catch {
      emit({
        type: 'error',
        message: 'The reading was interrupted. Your selected messages are still here. Try again.',
      })
    }
    res.end()
  } catch (e) {
    const status =
      e instanceof Failure
        ? e.status
        : e instanceof z.ZodError || e instanceof SyntaxError
          ? 400
          : 503
    json(status, {
      error:
        e instanceof Failure
          ? e.message
          : status === 400
            ? 'The request contains an invalid or incomplete field.'
            : 'The service could not complete the request. Please try again.',
    })
  }
}
