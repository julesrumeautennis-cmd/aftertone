import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { LockKeyhole, X } from 'lucide-react'
import { Home } from './components/Home'
import { sampleRun, sampleResult } from './lib/sample'
import type { Run, Result } from './lib/contracts'

const Setup = lazy(() => import('./components/Setup').then((m) => ({ default: m.Setup })))
const Report = lazy(() => import('./components/Report').then((m) => ({ default: m.Report })))
type Page = '/' | '/start' | '/report' | '/sample'
const readPage = (): Page =>
  ['/start', '/report', '/sample'].includes(location.pathname) ? (location.pathname as Page) : '/'
export default function App() {
  const [page, setPage] = useState<Page>(readPage)
  const [reading, setReading] = useState<{ run: Run; result: Result } | null>(null)
  const [setupKey, setSetupKey] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  function go(path: Page) {
    if (location.pathname !== path) history.pushState({}, '', path)
    setPage(path)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  function start() {
    setSetupKey((k) => k + 1)
    go('/start')
  }
  useEffect(() => {
    const pop = () => setPage(readPage())
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [])
  useEffect(() => {
    document.title =
      (page === '/sample'
        ? 'Sample report'
        : page === '/start'
          ? 'Open a case'
          : page === '/report'
            ? 'Your verdict'
            : 'The relationship hotline') + ' · Aftertone'
  }, [page])
  const privacy = () => dialog.current?.showModal()
  return (
    <>
      <a href="#content" className="skip-link">
        Skip to content
      </a>
      <Suspense
        fallback={
          <main id="content" className="empty-report" role="status">
            Opening your reading…
          </main>
        }
      >
        {page === '/' ? (
          <Home home={() => go('/')} start={start} sample={() => go('/sample')} privacy={privacy} />
        ) : page === '/start' ? (
          <Setup
            key={setupKey}
            home={() => go('/')}
            privacy={privacy}
            onResult={(run, result) => {
              setReading({ run, result })
              go('/report')
            }}
          />
        ) : page === '/sample' || reading ? (
          <Report
            run={page === '/sample' ? sampleRun : reading!.run}
            result={page === '/sample' ? sampleResult : reading!.result}
            home={() => go('/')}
            start={start}
            privacy={privacy}
          />
        ) : (
          <main id="content" className="empty-report">
            <h1>This reading has closed.</h1>
            <p>
              Personal reports live in the tab that created them. Start a new reading or explore the
              complete sample.
            </p>
            <button className="button primary" onClick={start}>
              Start a reading
            </button>{' '}
            <button className="button outline" onClick={() => go('/sample')}>
              Read a sample
            </button>
          </main>
        )}
      </Suspense>
      <dialog
        ref={dialog}
        className="privacy-dialog"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close()
        }}
      >
        <div className="dialog-header">
          <LockKeyhole size={25} />
          <button
            autoFocus
            aria-label="Close data details"
            className="icon-button"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <h2>Your conversation.</h2>
        <p>
          Your browser opens the archive and lets you choose the people and threads. When you start
          a reading, Aftertone sends the selected text, names, and timestamps to OpenRouter and its
          model providers for analysis.
        </p>
        <p>
          Aftertone keeps the conversation and report in memory while you read. Closing or
          refreshing the tab clears your reading. You can save a copy with the report’s print
          button.
        </p>
        <p>
          Email verification is separate. Your email is never included in the model request. The
          local preview identifies its test mailbox on the verification screen.
        </p>
        <div className="dialog-links">
          <a href="https://openrouter.ai/privacy" target="_blank" rel="noreferrer">
            OpenRouter privacy policy
          </a>
        </div>
      </dialog>
    </>
  )
}
