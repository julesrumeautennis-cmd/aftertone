import { z } from 'zod'

export const platforms = ['WhatsApp', 'Instagram', 'Snapchat'] as const
export const contexts = ['Ex-partners', 'On a break', 'On and off', 'Situationship'] as const
export const platformSchema = z.enum(platforms)
export type Platform = z.infer<typeof platformSchema>
export type Side = 'you' | 'ex'
const label = z.string().trim().min(1).max(80)
const side = z.enum(['you', 'ex'])
export const messageSchema = z.object({
  platform: platformSchema,
  side,
  at: z.string().datetime().nullable(),
  text: z.string().trim().min(1).max(18000),
})
export const profileSchema = z.object({
  context: z.enum(contexts),
  you: label,
  ex: label,
  language: z.enum(['en-US', 'en-GB']),
})
export const runSchema = z
  .object({
    profile: profileSchema,
    messages: z.array(messageSchema).min(2).max(20000),
  })
  .refine(
    (run) => new Set(run.messages.map((m) => m.side)).size === 2,
    'Select messages from both people.',
  )
export type Run = z.infer<typeof runSchema>
export type Profile = Run['profile']
export type Message = Run['messages'][number]
export type RawMessage = Omit<Message, 'side'> & { author: string }
export type Thread = { key: string; title: string; platform: Platform; messages: RawMessage[] }

export const citeIds = z.array(z.number().int().nonnegative()).min(1).max(18)
const passage = z.object({
  title: z.string().min(3).max(130),
  body: z.string().min(12).max(1400),
  refs: citeIds,
})
export const narrativeSchema = z.object({
  call: z.enum(['yes', 'no']),
  headline: z.string().min(3).max(120),
  lead: z.string().min(15).max(900),
  refs: citeIds,
  signals: z.array(passage).length(3),
  timeline: z.array(passage).min(1).max(4),
  counter: passage,
  change: passage,
  next: passage,
  studies: z
    .array(
      z.object({
        id: z.enum(['feelings', 'cycles', 'contact']),
        application: z.string().min(12).max(640),
        refs: citeIds,
      }),
    )
    .min(2)
    .max(3),
})
export type Narrative = z.infer<typeof narrativeSchema>
export type Passage = z.infer<typeof passage>
export const readingSchema = z.object({
  evidence: z
    .array(
      z.object({
        id: z.number().int().nonnegative(),
        note: z.string().min(3).max(350),
        quote: z.string().min(1).max(500).optional(),
      }),
    )
    .min(1)
    .max(18),
})
export const chapterKeys = ['signals', 'timeline', 'counter', 'change', 'next', 'studies'] as const
export type Chapter = (typeof chapterKeys)[number]
export const originSchema = z.object({
  mode: z.enum(['live', 'mixed', 'rules', 'sample']),
  reader: z.string().nullable(),
  writer: z.string().nullable(),
  batches: z.number().int().nonnegative(),
  modelBatches: z.number().int().nonnegative(),
  ruleChapters: z.array(z.enum(chapterKeys)).optional(),
})
export const resultSchema = z.object({ narrative: narrativeSchema, origin: originSchema })
export type Result = z.infer<typeof resultSchema>
export const emailSchema = z.object({ email: z.email().max(254) })
export const verifySchema = z.object({
  method: z.string().min(1).max(256),
  code: z.string().regex(/^\d{6}$/),
})
export const challengeSchema = z.object({
  method: z.string().min(1),
  previewCode: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
})
export const sessionSchema = z.object({ token: z.string().min(1).max(2048) })
export const progressSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('progress'), message: z.string().max(220) }),
  z.object({ type: z.literal('result'), result: resultSchema }),
  z.object({ type: z.literal('error'), message: z.string().max(300) }),
])
export const requestBytes = 3_850_000
export function narrativeRefs(n: Narrative) {
  return [
    ...n.refs,
    ...[...n.signals, ...n.timeline, n.counter, n.change, n.next, ...n.studies].flatMap(
      (p) => p.refs,
    ),
  ]
}
