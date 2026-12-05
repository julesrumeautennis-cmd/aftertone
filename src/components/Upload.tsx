import { useRef, useState } from 'react'
import {
  BookOpen,
  Check,
  ChevronDown,
  FileText,
  FolderOpen,
  Plus,
  UploadCloud,
  X,
} from 'lucide-react'
import { importFiles, mergeThreads, type DateOrder } from '../lib/imports'
import type { Platform, Thread } from '../lib/contracts'

const guides: Record<Platform, { accept: string; note: string; url: string; steps: string[] }> = {
  WhatsApp: {
    accept: '.zip,.txt',
    note: 'TXT or ZIP · export without media',
    url: 'https://faq.whatsapp.com/1180414079177245/',
    steps: [
      'Open the conversation and tap the contact name. On Android, use the chat menu, More, then Export chat.',
      'Choose Export Chat and select Without Media. Save the TXT or ZIP to your device.',
    ],
  },
  Instagram: {
    accept: '.zip,.json,.html,.htm',
    note: 'ZIP, message JSON or HTML · multiple files supported',
    url: 'https://help.instagram.com/181231772500920/',
    steps: [
      'In Accounts Center, open Your information and permissions and choose Export your information. Select your Instagram profile and export to device.',
      'Select Messages and choose JSON for the most reliable import. Upload the ZIP, or select all message files from one conversation folder.',
    ],
  },
  Snapchat: {
    accept: '.zip,.json,.html,.htm',
    note: 'My Data ZIP, chat_history.json or a chat HTML page',
    url: 'https://help.snapchat.com/hc/en-us/articles/7012305371156-How-do-I-download-my-data-from-Snapchat',
    steps: [
      'Open accounts.snapchat.com, choose My Data and request Saved Chat History for the date range you want.',
      'Download the ZIP when it is ready. Use the ZIP, chat_history.json, or the HTML page for one chat. Snapchat may only include saved messages.',
    ],
  },
}
export function Upload({
  platform,
  threads,
  setThreads,
  another,
  next,
}: {
  platform: Platform
  threads: Thread[]
  setThreads: (t: Thread[]) => void
  another: () => void
  next: () => void
}) {
  const [choices, setChoices] = useState<Thread[]>([])
  const [selected, setSelected] = useState('')
  const [reading, setReading] = useState(false),
    [error, setError] = useState(''),
    [drag, setDrag] = useState(false)
  const [order, setOrder] = useState<DateOrder>('auto')
  const input = useRef<HTMLInputElement>(null)
  const guide = guides[platform]
  async function read(files: File[]) {
    if (!files.length || reading) return
    setReading(true)
    setError('')
    setChoices([])
    try {
      const t = await importFiles(files, platform, order)
      if (t.length === 1) setThreads(mergeThreads([...threads, t[0]]))
      else {
        setChoices(t.sort((a, b) => a.title.localeCompare(b.title)))
        setSelected('')
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The export could not be read.')
    } finally {
      setReading(false)
      if (input.current) input.current.value = ''
    }
  }
  return (
    <>
      <details className="export-guide">
        <summary>
          <BookOpen size={17} />
          How to export from {platform}
          <ChevronDown size={16} />
        </summary>
        <ol>
          {guide.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <a href={guide.url} target="_blank" rel="noreferrer">
          Official export guide
        </a>
      </details>
      {platform === 'WhatsApp' && (
        <label className="date-format">
          Date order in this file{' '}
          <select value={order} onChange={(e) => setOrder(e.target.value as DateOrder)}>
            <option value="auto">Detect (month first if ambiguous)</option>
            <option value="dmy">Day / month / year</option>
            <option value="mdy">Month / day / year</option>
          </select>
        </label>
      )}
      <button
        type="button"
        className={'dropzone' + (drag ? ' drag' : '')}
        disabled={reading}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDrag(false)
          void read([...e.dataTransfer.files])
        }}
      >
        <UploadCloud />
        <strong>{reading ? 'Reading your files…' : 'Choose an export or drop it here'}</strong>
        <small>{guide.note}</small>
      </button>
      <input
        ref={input}
        data-testid="file-input"
        aria-label={'Choose ' + platform + ' export'}
        type="file"
        multiple
        accept={guide.accept}
        hidden
        onChange={(e) => void read(Array.from(e.target.files || []))}
      />
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {choices.length > 0 && (
        <div className="thread-choice">
          <label htmlFor="thread-picker">
            <FolderOpen size={17} />
            Choose one conversation
          </label>
          <select id="thread-picker" value={selected} onChange={(e) => setSelected(e.target.value)}>
            <option value="">Select a thread…</option>
            {choices.map((c) => (
              <option key={c.key} value={c.key}>
                {c.title} · {c.messages.length} messages
              </option>
            ))}
          </select>
          <button
            className="button small outline"
            disabled={!selected}
            onClick={() => {
              const t = choices.find((c) => c.key === selected)
              if (t) {
                setThreads(mergeThreads([...threads, t]))
                setChoices([])
              }
            }}
          >
            Add selected thread
          </button>
        </div>
      )}
      {!!threads.length && (
        <div className="selected-files">
          {threads.map((t) => (
            <div key={t.key}>
              <FileText size={17} />
              <span>
                <strong>{t.title.split('/').pop()}</strong>
                <small>
                  {t.platform} · {t.messages.length} messages
                </small>
              </span>
              <button
                className="icon-button"
                aria-label={'Remove ' + t.title}
                onClick={() => setThreads(threads.filter((v) => v.key !== t.key))}
              >
                <X size={16} />
              </button>
            </div>
          ))}
          <button className="text-button add-source" onClick={another}>
            <Plus size={16} />
            Add another platform
          </button>
        </div>
      )}
      <button
        className="button primary step-submit"
        disabled={!threads.length || !!choices.length || reading}
        onClick={next}
      >
        <Check size={17} />
        Continue
      </button>
    </>
  )
}
