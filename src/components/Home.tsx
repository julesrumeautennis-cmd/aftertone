import {
  BookOpen,
  Headphones,
  MessageCircle,
  Instagram,
  Ghost,
  Phone,
  AudioLines,
  Files,
  Fingerprint,
  Quote,
  FileText,
} from 'lucide-react'
import { Brand } from './Brand'
import { sampleRun, sampleResult } from '../lib/sample'

export function Channels() {
  return (
    <div className="channel-strip" aria-label="Supported platforms">
      <span>
        <MessageCircle />
        WhatsApp
      </span>
      <span>
        <Instagram />
        Instagram
      </span>
      <span>
        <Ghost />
        Snapchat
      </span>
    </div>
  )
}
export function Home({
  start,
  sample,
  privacy,
  home,
}: {
  start: () => void
  sample: () => void
  privacy: () => void
  home: () => void
}) {
  return (
    <div className="home-page">
      <header className="mast page-width">
        <Brand onClick={home} />
        <nav aria-label="Main navigation">
          <a className="nav-text" href="#how">
            How it works
          </a>
          <a
            className="nav-text"
            href="/sample"
            onClick={(e) => {
              e.preventDefault()
              sample()
            }}
          >
            Sample report
          </a>
          <button className="button nav-button" onClick={start}>
            Get my verdict
          </button>
        </nav>
      </header>
      <main id="content">
        <section className="hero page-width">
          <div className="hero-copy">
            <div className="eyebrow hotline-label">
              <span className="live-mark" aria-hidden="true" />
              The relationship hotline
            </div>
            <h1>
              Are we <br />
              really <em>over?</em>
            </h1>
            <p className="hero-deck">
              Upload the chats you keep rereading. Get a straight yes or no on getting back
              together, with the messages that made the call.
            </p>
            <div className="hero-actions">
              <button className="button primary" onClick={start}>
                <Phone size={18} />
                Get my verdict
              </button>
              <a
                className="sample-link"
                href="/sample"
                onClick={(e) => {
                  e.preventDefault()
                  sample()
                }}
              >
                <BookOpen size={17} />
                Read a sample
              </a>
            </div>
            <Channels />
          </div>
          <div className="hero-picture">
            <img
              className="phone-photo"
              src="/art/hotline.webp"
              alt="A cherry-red rotary telephone with its handset suspended above the cradle."
              width="1254"
              height="1254"
              fetchPriority="high"
            />
            <a
              className="receipt-sticker"
              href="/sample"
              onClick={(e) => {
                e.preventDefault()
                sample()
              }}
            >
              <span className="receipt-tag">
                <span className="receipt-dot" />
                Sample transcript
              </span>
              <q>I miss us sometimes.</q>
              <span className="sticker-meta">Alex · Snapchat</span>
            </a>
          </div>
        </section>
        <section className="sample-band" aria-labelledby="sample-title">
          <div className="page-width band-grid">
            <div>
              <div className="eyebrow">
                <Headphones size={15} />
                On the record
              </div>
              <h2 id="sample-title">
                Inside a <em>reading.</em>
              </h2>
              <p>
                Meet Jamie and Alex. One missed coffee, one late-night text, and the sentence that
                settles it.
              </p>
              <a
                className="light-link"
                href="/sample"
                onClick={(e) => {
                  e.preventDefault()
                  sample()
                }}
              >
                <BookOpen size={17} />
                Open their full report
              </a>
            </div>
            <article className="case-slip">
              <div className="slip-head">
                <span>
                  <FileText size={16} />
                  Sample case
                </span>
                <span>Jamie + Alex</span>
              </div>
              <div className="slip-body">
                <strong>No.</strong>
                <div>
                  <h3>{sampleResult.narrative.headline}</h3>
                  <p>“{sampleRun.messages[15].text}”</p>
                </div>
              </div>
              <div className="slip-foot">
                {sampleRun.messages.length} messages <span>·</span> 3 platforms <span>·</span>{' '}
                Fictional conversation
              </div>
            </article>
          </div>
        </section>
        <section id="how" className="how page-width">
          <div className="eyebrow">
            <AudioLines size={16} />
            How it works
          </div>
          <h2>
            From chat to <em>verdict.</em>
          </h2>
          <div className="how-grid">
            {[
              {
                Icon: Files,
                title: 'Bring the conversation.',
                body: 'Choose an export from WhatsApp, Instagram, or Snapchat. Add more than one if your story moved between apps.',
              },
              {
                Icon: Fingerprint,
                title: 'Tell us who’s who.',
                body: 'Pick the thread, match names across apps, and identify yourself. Only the messages you select enter the reading.',
              },
              {
                Icon: Quote,
                title: 'Read the whole thing.',
                body: 'Get the call first. Then see the turning points, the strongest counterargument, the original receipts, and the research.',
              },
            ].map(({ Icon, title, body }) => (
              <article key={title}>
                <Icon strokeWidth={1.5} />
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer className="site-foot page-width">
        <Brand onClick={home} />
        <button className="text-button" onClick={privacy}>
          Your data
        </button>
      </footer>
    </div>
  )
}
