import { randomBytes, randomInt } from 'node:crypto'
import { z } from 'zod'

export class Failure extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
type Config = { project?: string; secret?: string; local: boolean }
type Entry = { expires: number; attempts: number; code: string }
const challenges = new Map<string, Entry>()
const sessions = new Map<string, number>()
const windows = new Map<string, { expires: number; count: number }>()
export function limit(key: string, max: number, ms: number) {
  const now = Date.now()
  for (const [k, v] of windows) if (v.expires <= now) windows.delete(k)
  const value = windows.get(key) || { count: 0, expires: now + ms }
  if (value.count >= max)
    throw new Failure(429, 'Too many requests. Try again after a short break.')
  value.count++
  windows.set(key, value)
}
async function call(config: Config, path: string, payload: unknown) {
  const base = config.project?.startsWith('project-test-')
    ? 'https://test.stytch.com'
    : 'https://api.stytch.com'
  const response = await fetch(base + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization:
        'Basic ' + Buffer.from(config.project + ':' + config.secret).toString('base64'),
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(18000),
  })
  if (!response.ok)
    throw new Failure(
      response.status === 429 ? 429 : path.includes('authenticate') ? 401 : 503,
      response.status === 429
        ? 'Too many attempts. Please wait a few minutes.'
        : path.includes('authenticate')
          ? 'The code or session has expired. Request a new code.'
          : 'Email delivery is unavailable. Please try again later.',
    )
  return response.json() as Promise<unknown>
}
function delivery(config: Config) {
  if (config.project && config.secret) return 'email'
  if (config.local) return 'preview'
  throw new Failure(503, 'Email verification has not been configured for this installation.')
}
export async function challenge(config: Config, email: string) {
  if (delivery(config) === 'email') {
    const v = z
      .object({ email_id: z.string() })
      .parse(
        await call(config, '/v1/otps/email/login_or_create', {
          email,
          login_expiration_minutes: 10,
          signup_expiration_minutes: 10,
        }),
      )
    return { method: v.email_id }
  }
  const now = Date.now()
  for (const [key, value] of challenges) if (value.expires <= now) challenges.delete(key)
  const method = randomBytes(24).toString('hex'),
    code = randomInt(0, 1000000).toString().padStart(6, '0')
  challenges.set(method, { code, expires: now + 600000, attempts: 0 })
  return { method, previewCode: code }
}
export async function verify(config: Config, method: string, code: string) {
  if (delivery(config) === 'email') {
    const v = z
      .object({ session_token: z.string() })
      .parse(
        await call(config, '/v1/otps/authenticate', {
          method_id: method,
          code,
          session_duration_minutes: 60,
        }),
      )
    return { token: v.session_token }
  }
  const entry = challenges.get(method)
  if (!entry || entry.expires < Date.now() || ++entry.attempts > 5 || entry.code !== code)
    throw new Failure(401, 'That code is incorrect or expired.')
  challenges.delete(method)
  for (const [key, expires] of sessions) if (expires <= Date.now()) sessions.delete(key)
  const token = randomBytes(32).toString('hex')
  sessions.set(token, Date.now() + 3600000)
  return { token }
}
export async function authorize(config: Config, token: string) {
  if (!token || token.length > 2048)
    throw new Failure(401, 'Verify your email before starting a reading.')
  if (delivery(config) === 'email') {
    const r = z
      .object({ user_id: z.string() })
      .parse(await call(config, '/v1/sessions/authenticate', { session_token: token }))
    return r.user_id
  }
  if ((sessions.get(token) || 0) <= Date.now())
    throw new Failure(401, 'Your session expired. Request a fresh code.')
  return token
}
