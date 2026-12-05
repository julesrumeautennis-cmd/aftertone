import { useEffect } from 'react'
import {
  AudioLines,
  BookOpen,
  ChevronDown,
  ClipboardList,
  FileText,
  Headphones,
  Layers3,
  LockKeyhole,
  MessageSquareQuote,
  Phone,
  Printer,
  Quote,
  Radio,
  ScanText,
  Search,
  SlidersHorizontal,
  Waypoints,
} from 'lucide-react'
import { Brand } from './Brand'
import { studies } from '../lib/studies'
import { dateText, statistics, timing } from '../lib/stats'
import type { Chapter, Passage, Result, Run } from '../lib/contracts'

const chapters = [
  ['signals', 'The signals'],
  ['timeline', 'Turning points'],
  ['numbers', 'By the numbers'],
  ['counter', 'The other reading'],
  ['next', 'Your next move'],
  ['research', 'Research notes'],
  ['sources', 'Case notes'],
]
function friendly(model: string | null) {
  if (!model) return 'Rule-based reading'
  if (model === 'anthropic/claude-opus-5.5') return 'Claude Opus 5.5'
  if (model === 'qwen/qwen4-35b-a3b') return 'Qwen4 35B-A3B'
  return model
}
function Receipt({ run, id }: { run: Run; id: number }) {
  const m = run.messages[id]
  if (!m) return null
  const name = m.side === 'you' ? run.profile.you : run.profile.ex
  return (
    <blockquote className="receipt">
      <div className="receipt-by">
        <span>{name}</span>
        <span>
          {m.platform} · {dateText(m.at)}
        </span>
      </div>
      <p>{m.text}</p>
    </blockquote>
  )
}
function Evidence({ ids, run, source }: { ids: number[]; run: Run; source: string }) {
  const unique = [...new Set(ids)]
  const channels = [...new Set(unique.map((i) => run.messages[i].platform))].join(' · ')
  return (
    <details className="evidence">
      <summary>
        <MessageSquareQuote size={16} />
        {unique.length} original {unique.length === 1 ? 'message' : 'messages'}
        <span className="evidence-channels">{channels}</span>
        <ChevronDown size={16} />
      </summary>
      <div className="evidence-body">
        {unique.map((id) => (
          <Receipt key={id} run={run} id={id} />
        ))}
      </div>
      <small>Reading by {source}</small>
    </details>
  )
}
function Finding({ item, run, source }: { item: Passage; run: Run; source: string }) {
  return (
    <article className="finding">
      <h3>{item.title}</h3>
      <p>{item.body}</p>
      {source.includes('deterministic') && (
        <small className="verdict-source">Rule-based chapter</small>
      )}
      <Evidence ids={item.refs} run={run} source={source} />
    </article>
  )
}
export function Report({
  run,
  result,
  home,
  start,
  privacy,
}: {
  run: Run
  result: Result
  home: () => void
  start: () => void
  privacy: () => void
}) {
  const n = result.narrative,
    o = result.origin,
    s = statistics(run.messages),
    sample = o.mode === 'sample'
  const source = sample
    ? 'Aftertone'
    : o.writer
      ? friendly(o.writer)
      : 'Aftertone’s deterministic rules'
  const chapterSource = (key: Chapter) =>
    o.ruleChapters?.includes(key) ? 'Aftertone’s deterministic rules' : source
  const leadId = n.refs[0],
    lead = run.messages[leadId]
  const leadName = lead.side === 'you' ? run.profile.you : run.profile.ex
  useEffect(() => {
    let opened: HTMLDetailsElement[] = []
    const before = () => {
      opened = [
        ...document.querySelectorAll<HTMLDetailsElement>('.report-page details:not([open])'),
      ]
      opened.forEach((el) => (el.open = true))
    }
    const after = () => {
      opened.forEach((el) => (el.open = false))
      opened = []
    }
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => {
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
    }
  }, [])
  return (
    <div className="report-page">
      <header className="mast page-width">
        <Brand onClick={home} />
        <nav>
          <button className="text-button print-button" onClick={() => window.print()}>
            <Printer size={16} />
            Print report
          </button>
          <button className="button nav-button" onClick={start}>
            Get my verdict
          </button>
        </nav>
      </header>
      <main id="content">
        <section className="report-hero">
          <div className="page-width verdict-grid">
            <div className="verdict-main">
              <div className="eyebrow">
                <Radio size={15} />
                Will you get back together?
                <span className="meta-dot">/</span>
                {run.profile.you} + {run.profile.ex}
              </div>
              <h1>
                <strong>{n.call === 'yes' ? 'Yes.' : 'No.'}</strong> <em>{n.headline}</em>
              </h1>
              <p>{n.lead}</p>
              <span className="verdict-source">
                {sample ? 'Fictional sample · Written by Aftertone' : 'Verdict by ' + source}
              </span>
            </div>
            <article className="verdict-receipt">
              <div className="eyebrow">
                <ScanText size={15} />
                The deciding receipt
              </div>
              <Quote className="quote-mark" size={34} />
              <blockquote>{lead.text}</blockquote>
              <footer>
                <b>{leadName}</b>
                <span>
                  {lead.platform} · {dateText(lead.at)}
                </span>
              </footer>
            </article>
          </div>
        </section>
        {o.mode === 'rules' || o.mode === 'mixed' ? (
          <p className="model-notice page-width" role="status">
            {o.mode === 'rules'
              ? 'This report uses a rule-based reading. The models were unavailable.'
              : o.ruleChapters?.length
                ? 'Some chapters use the rule-based reading. The source appears with each chapter.'
                : o.writer
                  ? 'Some reading batches used deterministic evidence selection. The writer used the available verified receipts.'
                  : 'The model writer was unavailable. This report uses a rule-based verdict.'}
          </p>
        ) : null}
        <div className="report-layout page-width">
          <aside className="contents">
            <div className="eyebrow">
              <Layers3 size={15} />
              In this reading
            </div>
            <nav>
              {chapters.map(([id, name]) => (
                <a key={id} href={'#' + id}>
                  {name}
                </a>
              ))}
            </nav>
            <button className="text-button" onClick={() => window.print()}>
              <Printer size={15} />
              Save as PDF
            </button>
          </aside>
          <div className="report-article">
            <section id="signals">
              <div className="eyebrow">
                <AudioLines size={16} />
                The signals
              </div>
              <h2>
                What gave it <em>away.</em>
              </h2>
              {n.signals.map((p, i) => (
                <Finding key={i} item={p} run={run} source={chapterSource('signals')} />
              ))}
            </section>
            <section id="timeline">
              <div className="eyebrow">
                <Waypoints size={16} />
                Turning points
              </div>
              <h2>
                Where the tone <em>changed.</em>
              </h2>
              <div className="timeline">
                {n.timeline.map((p, i) => (
                  <article key={i}>
                    <div className="timeline-date">{dateText(run.messages[p.refs[0]].at)}</div>
                    <Finding item={p} run={run} source={chapterSource('timeline')} />
                  </article>
                ))}
              </div>
            </section>
            <section id="numbers">
              <div className="eyebrow">
                <SlidersHorizontal size={16} />
                By the numbers
              </div>
              <h2>
                Who kept it <em>going?</em>
              </h2>
              <p>
                {s.total.toLocaleString('en-US')} selected messages across {s.channels.join(', ')}.{' '}
                {s.days > 0
                  ? s.days + ' active ' + (s.days === 1 ? 'day.' : 'days.')
                  : 'The export did not include usable dates.'}
              </p>
              <div className="activity-label">
                <b>{run.profile.you}</b>
                <b>{run.profile.ex}</b>
              </div>
              <div
                className="activity-bar"
                role="img"
                aria-label={
                  run.profile.you +
                  ' sent ' +
                  s.totals.you +
                  ' messages and ' +
                  run.profile.ex +
                  ' sent ' +
                  s.totals.ex
                }
              >
                <i style={{ width: (s.totals.you / s.total) * 100 + '%' }} />
              </div>
              <table className="numbers">
                <thead>
                  <tr>
                    <th>Measure</th>
                    <th>{run.profile.you}</th>
                    <th>{run.profile.ex}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>Messages sent</th>
                    <td>{s.totals.you}</td>
                    <td>{s.totals.ex}</td>
                  </tr>
                  <tr>
                    <th>Conversation starts</th>
                    <td>{s.dated ? s.starts.you : '—'}</td>
                    <td>{s.dated ? s.starts.ex : '—'}</td>
                  </tr>
                  <tr>
                    <th>Median reply time</th>
                    <td>{timing(s.replies.you)}</td>
                    <td>{timing(s.replies.ex)}</td>
                  </tr>
                </tbody>
              </table>
              <details className="evidence">
                <summary>
                  <ClipboardList size={16} />
                  How these are counted
                  <ChevronDown size={16} />
                </summary>
                <p>
                  Counts use the selected text messages. The first dated message per platform and
                  the first after 12 hours of silence count as starts. Reply time measures a change
                  of speaker within those sessions. Missing dates are excluded from timing. A dash
                  means there was no usable interval.
                </p>
              </details>
            </section>
            <section id="counter">
              <div className="eyebrow">
                <Search size={16} />
                The other reading
              </div>
              <h2>
                Give the other side <em>its say.</em>
              </h2>
              <Finding item={n.counter} run={run} source={chapterSource('counter')} />
              <Finding item={n.change} run={run} source={chapterSource('change')} />
            </section>
            <section id="next" className="next-section">
              <div className="eyebrow">
                <Phone size={16} />
                Your next move
              </div>
              <h2>{n.next.title}</h2>
              <p>{n.next.body}</p>
              <Evidence ids={n.next.refs} run={run} source={chapterSource('next')} />
            </section>
            <section id="research">
              <div className="eyebrow">
                <BookOpen size={16} />
                Research notes
              </div>
              <h2>
                What the studies <em>say.</em>
              </h2>
              {n.studies.map((item) => {
                const paper = studies[item.id]
                return (
                  <article className="study" key={item.id}>
                    <span className="paper-journal">
                      {paper.journal} · {paper.year}
                    </span>
                    <h3>{paper.title}</h3>
                    <p>{paper.finding}</p>
                    <p>
                      <b>In this thread.</b> {item.application}
                    </p>
                    <p className="study-limit">{paper.scope}</p>
                    <a href={paper.url} target="_blank" rel="noreferrer">
                      Read the study · {paper.authors}
                    </a>
                    <Evidence ids={item.refs} run={run} source={chapterSource('studies')} />
                  </article>
                )
              })}
            </section>
            <section id="sources">
              <div className="eyebrow">
                <FileText size={16} />
                Case notes
              </div>
              <h2>
                How this was <em>read.</em>
              </h2>
              <dl className="case-notes">
                <div>
                  <dt>Conversation</dt>
                  <dd>
                    {sample ? 'Fictional example written for Aftertone' : run.profile.context} ·{' '}
                    {run.profile.you} and {run.profile.ex}
                  </dd>
                </div>
                <div>
                  <dt>Coverage</dt>
                  <dd>
                    {s.total} selected messages · {s.channels.join(', ')}
                    {s.first && ' · ' + dateText(s.first) + ' through ' + dateText(s.last)}
                  </dd>
                </div>
                <div>
                  <dt>Reader</dt>
                  <dd>
                    {sample
                      ? 'Illustrative transcript'
                      : o.reader
                        ? friendly(o.reader) +
                          ' · ' +
                          o.modelBatches +
                          ' of ' +
                          o.batches +
                          ' batches' +
                          (o.modelBatches < o.batches ? ', remaining batches read by rules' : '')
                        : 'Deterministic evidence selection'}
                  </dd>
                </div>
                <div>
                  <dt>Writer</dt>
                  <dd>{source}</dd>
                </div>
              </dl>
              <p>
                The verdict reflects the selected conversation and can change with new evidence.
                Unsent, deleted, offline, and unsaved conversations are outside this reading. Dates
                without timezone information are shown as recorded.
              </p>
            </section>
          </div>
        </div>
      </main>
      <footer className="site-foot page-width">
        <div className="report-footmark">
          <Headphones size={17} />
          Aftertone
        </div>
        <button className="text-button" onClick={privacy}>
          <LockKeyhole size={15} />
          Your data
        </button>
      </footer>
    </div>
  )
}
