import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AudioLines,
  BookOpen,
  Check,
  ChevronLeft,
  CircleHelp,
  Ghost,
  Heart,
  HeartCrack,
  Instagram,
  LoaderCircle,
  LockKeyhole,
  Mail,
  MessageCircle,
  MessagesSquare,
  Pause,
  PhoneCall,
  Repeat2,
  X,
} from 'lucide-react'
import { Brand, Wave } from './Brand'
import { Upload } from './Upload'
import { aliasKey, buildRun } from '../lib/imports'
import { api, requestReport } from '../lib/client'
import {
  challengeSchema,
  contexts,
  platforms,
  sessionSchema,
  type Platform,
  type Profile,
  type Result,
  type Run,
  type Thread,
} from '../lib/contracts'

const steps = [
  'Relationship',
  'Platform',
  'Import',
  'Match names',
  'Identify yourself',
  'Report language',
  'Verify & read',
]
const contextInfo = [
  { Icon: HeartCrack, desc: 'The relationship has ended.' },
  { Icon: Pause, desc: 'You’re taking time apart.' },
  { Icon: Repeat2, desc: 'You’ve broken up and reunited before.' },
  { Icon: Heart, desc: 'You never quite defined it.' },
]
const channelInfo = [
  { Icon: MessageCircle, desc: 'Text or ZIP export' },
  { Icon: Instagram, desc: 'Messages from Accounts Center' },
  { Icon: Ghost, desc: 'Saved chats from My Data' },
]
type Slot = 'a' | 'b'
type MapChoice = Record<string, Slot | 'skip'>
export function Setup({
  home,
  onResult,
  privacy,
}: {
  home: () => void
  onResult: (run: Run, value: Result) => void
  privacy: () => void
}) {
  const [step, setStep] = useState(1),
    [context, setContext] = useState<Profile['context']>('Ex-partners'),
    [platform, setPlatform] = useState<Platform>('WhatsApp')
  const [threads, setThreads] = useState<Thread[]>([]),
    [mapping, setMapping] = useState<MapChoice>({}),
    [self, setSelf] = useState<Slot>('a')
  const [names, setNames] = useState({ a: '', b: '' }),
    [language, setLanguage] = useState<Profile['language']>('en-US')
  const [email, setEmail] = useState(''),
    [method, setMethod] = useState(''),
    [preview, setPreview] = useState(''),
    [code, setCode] = useState(''),
    [token, setToken] = useState('')
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [working, setWorking] = useState(false),
    [progress, setProgress] = useState(''),
    [consented, setConsented] = useState(false)
  const abort = useRef<AbortController | null>(null),
    focal = useRef<HTMLHeadingElement>(null)
  useEffect(() => () => abort.current?.abort(), [])
  useEffect(() => {
    focal.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [step, working])
  const aliases = useMemo(() => {
    const rows = new Map<string, { name: string; platform: Platform; count: number }>()
    for (const t of threads)
      for (const m of t.messages) {
        const key = aliasKey(t.platform, m.author)
        const value = rows.get(key) || { name: m.author, platform: t.platform, count: 0 }
        value.count++
        rows.set(key, value)
      }
    return [...rows.entries()].sort((a, b) => b[1].count - a[1].count)
  }, [threads])
  function move(n: number) {
    setError('')
    setStep(n)
  }
  function toAliases() {
    const valid = new Set(aliases.map(([key]) => key))
    const next = Object.fromEntries(
      Object.entries(mapping).filter(([k]) => valid.has(k)),
    ) as MapChoice
    const known = new Map<string, Slot>()
    aliases.forEach(([k, v]) => {
      if (next[k] === 'a' || next[k] === 'b') known.set(v.name.toLowerCase(), next[k])
    })
    for (const [k, v] of aliases)
      if (!next[k]) {
        const name = v.name.toLowerCase()
        next[k] =
          known.get(name) ||
          (![...known.values()].includes('a')
            ? 'a'
            : ![...known.values()].includes('b')
              ? 'b'
              : 'skip')
        if (next[k] !== 'skip') known.set(name, next[k])
      }
    setMapping(next)
    move(4)
  }
  function toIdentify() {
    const first = (slot: Slot) =>
      aliases.find(([k]) => mapping[k] === slot)?.[1].name.slice(0, 80) || ''
    setNames((v) => ({ a: v.a || first('a'), b: v.b || first('b') }))
    move(5)
  }
  const other: Slot = self === 'a' ? 'b' : 'a'
  function getRun() {
    return buildRun(threads, mapping, self, {
      you: names[self].trim(),
      ex: names[other].trim(),
      context,
      language,
    })
  }
  function toEmail() {
    try {
      getRun()
      move(7)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Check the names and selected messages.')
    }
  }
  async function send() {
    setError('')
    setBusy(true)
    try {
      const c = await api('code', { email }, challengeSchema)
      setMethod(c.method)
      setPreview(c.previewCode || '')
      setCode('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to send a code.')
    } finally {
      setBusy(false)
    }
  }
  async function generate() {
    if (!consented) return
    setError('')
    setBusy(true)
    let controller: AbortController | undefined
    try {
      const run = getRun()
      let current = token
      if (!current) {
        current = (await api('verify', { method, code }, sessionSchema)).token
        setToken(current)
      }
      controller = new AbortController()
      abort.current = controller
      setProgress('Opening your case.')
      setWorking(true)
      const result = await requestReport(run, current, controller.signal, setProgress)
      onResult(run, result)
    } catch (e) {
      setWorking(false)
      if (!controller?.signal.aborted)
        setError(e instanceof Error ? e.message : 'The reading failed. Please try again.')
    } finally {
      setBusy(false)
      abort.current = null
    }
  }
  const titles = [
    'What’s the relationship?',
    'Where are the messages?',
    'Bring the conversation.',
    'Who belongs together?',
    'Which one is you?',
    'Choose your English.',
    'One last thing.',
  ]
  const intro = [
    'Choose the description that fits these messages.',
    'Start with one app. You can add the others after the first upload.',
    'The export opens on your device. You’ll choose what goes into your reading.',
    'Match each name to one of the two people. Exclude anyone else.',
    'Tidy up the names as you’d like them to appear in your report.',
    'Your entire report will be written in English. Pick your preferred spelling.',
    'Verify your email, then release the selected messages for analysis.',
  ]
  return (
    <div className="flow-page">
      <header className="mast page-width">
        <Brand onClick={home} />
        <button className="text-button exit" onClick={home}>
          <X size={16} />
          Exit setup
        </button>
      </header>
      <main className="flow-layout page-width" id="content">
        <aside className="flow-aside">
          <div className="eyebrow">
            <PhoneCall size={15} />
            Open a case
          </div>
          <h2>
            Your <em>reading.</em>
          </h2>
          <ol>
            {steps.map((s, i) => (
              <li
                key={s}
                className={i + 1 === step ? 'current' : i + 1 < step ? 'done' : ''}
                aria-current={i + 1 === step ? 'step' : undefined}
              >
                <span>{i + 1 < step ? <Check size={12} /> : i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
          <button onClick={privacy} className="text-button privacy-link">
            <LockKeyhole size={14} />
            How your data is used
          </button>
        </aside>
        <section className="flow-card">
          {working ? (
            <div className="reading-state">
              <Wave />
              <div className="eyebrow">Reading in progress</div>
              <h1 ref={focal} tabIndex={-1}>
                Hold the <em>line.</em>
              </h1>
              <p role="status">{progress}</p>
              <div className="indeterminate" />
              <button className="text-button" onClick={() => abort.current?.abort()}>
                Cancel reading
              </button>
            </div>
          ) : (
            <>
              <div className="step-top">
                <span>Step {step} of 7</span>
                {step > 1 && (
                  <button className="text-button" disabled={busy} onClick={() => move(step - 1)}>
                    <ChevronLeft size={15} />
                    Back
                  </button>
                )}
              </div>
              <div className="step-rule">
                <i style={{ width: (step / 7) * 100 + '%' }} />
              </div>
              <h1 ref={focal} tabIndex={-1}>
                {titles[step - 1]}
              </h1>
              <p className="step-intro">{intro[step - 1]}</p>
              {step === 1 && (
                <div className="choices">
                  {contexts.map((v, i) => {
                    const { Icon, desc } = contextInfo[i]
                    return (
                      <button
                        key={v}
                        className="choice"
                        onClick={() => {
                          setContext(v)
                          move(2)
                        }}
                      >
                        <Icon />
                        <span>
                          <strong>{v}</strong>
                          <small>{desc}</small>
                        </span>
                        <span className="radio-ring" />
                      </button>
                    )
                  })}
                </div>
              )}
              {step === 2 && (
                <div className="choices">
                  {platforms.map((v, i) => {
                    const { Icon, desc } = channelInfo[i]
                    return (
                      <button
                        key={v}
                        className="choice"
                        onClick={() => {
                          setPlatform(v)
                          move(3)
                        }}
                      >
                        <Icon />
                        <span>
                          <strong>{v}</strong>
                          <small>{desc}</small>
                        </span>
                        <span className="radio-ring" />
                      </button>
                    )
                  })}
                </div>
              )}
              {step === 3 && (
                <Upload
                  platform={platform}
                  threads={threads}
                  setThreads={setThreads}
                  another={() => move(2)}
                  next={toAliases}
                />
              )}
              {step === 4 && (
                <>
                  <div className="aliases">
                    {aliases.map(([k, v]) => (
                      <label key={k}>
                        <span>
                          <strong>{v.name}</strong>
                          <small>
                            {v.platform} · {v.count} messages
                          </small>
                        </span>
                        <select
                          value={mapping[k] || 'skip'}
                          onChange={(e) =>
                            setMapping((m) => ({ ...m, [k]: e.target.value as Slot | 'skip' }))
                          }
                        >
                          <option value="a">Person A</option>
                          <option value="b">Person B</option>
                          <option value="skip">Exclude</option>
                        </select>
                      </label>
                    ))}
                  </div>
                  <button
                    className="button primary step-submit"
                    disabled={
                      !Object.values(mapping).includes('a') || !Object.values(mapping).includes('b')
                    }
                    onClick={toIdentify}
                  >
                    Continue
                  </button>
                </>
              )}
              {step === 5 && (
                <>
                  <div className="person-fields">
                    {(['a', 'b'] as const).map((s) => (
                      <div className={'person-field' + (s === self ? ' selected' : '')} key={s}>
                        <label>
                          Person {s.toUpperCase()}
                          <input
                            maxLength={80}
                            value={names[s]}
                            onChange={(e) => setNames((v) => ({ ...v, [s]: e.target.value }))}
                          />
                        </label>
                        <label className="radio-person">
                          <input
                            type="radio"
                            name="self"
                            checked={self === s}
                            onChange={() => setSelf(s)}
                          />
                          This is me
                        </label>
                      </div>
                    ))}
                  </div>
                  <button
                    className="button primary step-submit"
                    disabled={
                      !names.a.trim() ||
                      !names.b.trim() ||
                      names.a.trim().toLowerCase() === names.b.trim().toLowerCase()
                    }
                    onClick={() => move(6)}
                  >
                    Continue
                  </button>
                </>
              )}
              {step === 6 && (
                <>
                  <div className="choices">
                    {(
                      [
                        ['en-US', 'English (US)'],
                        ['en-GB', 'English (UK)'],
                      ] as const
                    ).map(([v, label]) => (
                      <button
                        className={'choice' + (language === v ? ' active' : '')}
                        key={v}
                        onClick={() => setLanguage(v)}
                        aria-pressed={language === v}
                      >
                        <BookOpen />
                        <span>
                          <strong>{label}</strong>
                        </span>
                        <span className="radio-ring" />
                      </button>
                    ))}
                  </div>
                  <button className="button primary step-submit" onClick={toEmail}>
                    Continue
                  </button>
                </>
              )}
              {step === 7 &&
                (!method ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      void send()
                    }}
                  >
                    <label className="field-label">
                      Email address
                      <input
                        required
                        type="email"
                        autoComplete="email"
                        value={email}
                        maxLength={254}
                        placeholder="you@example.com"
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </label>
                    <button className="button primary step-submit" disabled={busy}>
                      <Mail size={17} />
                      {busy ? 'Requesting code…' : 'Get my code'}
                    </button>
                  </form>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      void generate()
                    }}
                  >
                    <div className="email-summary">
                      <Mail size={16} />
                      <span>{email}</span>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => {
                          setMethod('')
                          setToken('')
                          setCode('')
                          setError('')
                        }}
                      >
                        Change
                      </button>
                    </div>
                    {preview ? (
                      <details className="preview-mail">
                        <summary>
                          <Mail size={16} />
                          Local preview inbox
                        </summary>
                        <p>
                          On this device, your test code appears here in place of email delivery.
                        </p>
                        <strong>{preview}</strong>
                      </details>
                    ) : (
                      <p className="field-help">Enter the six-digit code sent to your inbox.</p>
                    )}
                    {!token && (
                      <>
                        <label className="field-label">
                          Verification code
                          <input
                            className="otp"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            pattern="[0-9]{6}"
                            maxLength={6}
                            value={code}
                            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                            required
                            placeholder="000000"
                          />
                        </label>
                        <button
                          type="button"
                          className="text-button resend"
                          onClick={() => void send()}
                          disabled={busy}
                        >
                          Request a new code
                        </button>
                      </>
                    )}
                    <label className="consent">
                      <input
                        type="checkbox"
                        checked={consented}
                        onChange={(e) => setConsented(e.target.checked)}
                      />
                      <span>
                        I have permission to share these messages and agree to send the selected
                        text to OpenRouter and its model providers for this reading.{' '}
                        <button type="button" className="inline-button" onClick={privacy}>
                          Data details
                        </button>
                      </span>
                    </label>
                    <button
                      className="button primary step-submit"
                      disabled={busy || (!token && code.length !== 6) || !consented}
                    >
                      {busy ? (
                        <LoaderCircle className="spin" size={17} />
                      ) : (
                        <AudioLines size={17} />
                      )}
                      Read my case
                    </button>
                  </form>
                ))}
              {error && (
                <p className="form-error" role="alert">
                  <CircleHelp size={17} />
                  {error}
                </p>
              )}
            </>
          )}
        </section>
      </main>
      <footer className="flow-foot page-width">
        <MessagesSquare size={15} />
        Aftertone · The relationship hotline
      </footer>
    </div>
  )
}
