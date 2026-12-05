import { createHmac, randomBytes } from 'node:crypto'

const windows = new Map<string, { expires: number; count: number }>()
const salt = randomBytes(32)

export function claimReportSlot(address: string, now = Date.now()) {
  for (const [key, window] of windows) {
    if (window.expires <= now) windows.delete(key)
  }
  const key = createHmac('sha256', salt).update(address).digest('hex')
  const window = windows.get(key) || { expires: now + 3600000, count: 0 }
  if (window.count >= 8) return false
  window.count++
  windows.set(key, window)
  return true
}
