export function Wave({ className = '' }: { className?: string }) {
  return (
    <span aria-hidden="true" className={'wave ' + className}>
      {[8, 17, 27, 20, 12, 19, 7].map((h, i) => (
        <i key={i} style={{ height: h }} />
      ))}
    </span>
  )
}
export function Brand({ onClick }: { onClick: () => void }) {
  return (
    <a
      href="/"
      className="brand"
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey) return
        e.preventDefault()
        onClick()
      }}
      aria-label="Aftertone home"
    >
      <Wave />
      Aftertone<span className="brand-period">.</span>
    </a>
  )
}
