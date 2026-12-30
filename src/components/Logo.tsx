interface LogoProps {
  size?: 'sm' | 'lg'
  showTagline?: boolean
  tagline?: string
  onClick?: () => void
  title?: string
}

/**
 * Logo tự vẽ: ba vạch cam + chữ "typre", mọi nét cùng kiểu đầu tròn. Là hình chứ không
 * phải font, nên không phụ thuộc font nào tải xong.
 *
 * Cùng hình này còn ở `scripts/generate-seo-pages.mjs` và `scripts/og-builder.html` — sửa
 * thì sửa cả ba. Riêng ba vạch của icon nằm ở `public/favicon.svg` và `generate-icons.mjs`.
 */
const VIEW_WIDTH = 154
const VIEW_HEIGHT = 56

/** Thu chữ còn 73% quanh trục giữa, ba vạch giữ nguyên cỡ. */
const LETTERS_TRANSFORM = 'translate(12.9 7.56) scale(0.73)'

const BARS = [
  { x: 0.25, y: 20.5, h: 15, color: '#fb923c' },
  { x: 12.75, y: 11.75, h: 32.5, color: '#f97316' },
  { x: 25.25, y: 16.75, h: 22.5, color: '#fb923c' },
]

const LETTERS = [
  { x: 48, d: 'M0 6V32A8 8 0 0 0 8 40H10M0 16H11' }, // t
  { x: 72, d: 'M0 16V28A12 12 0 0 0 12 40M24 16V42A10 10 0 0 1 14 52H9' }, // y
  { x: 110, d: 'M0 52V28A12 12 0 1 1 12 40' }, // p
  { x: 146, d: 'M0 40V28A12 12 0 0 1 12 16' }, // r
  { x: 165, d: 'M12 28H24A12 12 0 1 0 12 40H17' }, // e
]

export function Logo({
  size = 'lg',
  showTagline = false,
  tagline = 'luyện gõ code, đa ngôn ngữ',
  onClick,
  title,
}: LogoProps) {
  const height = size === 'lg' ? 52 : 28

  const content = (
    <div className="flex flex-col items-center gap-3">
      <svg
        role="img"
        aria-label="Typre"
        width={(height * VIEW_WIDTH) / VIEW_HEIGHT}
        height={height}
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        className="text-zinc-900 dark:text-zinc-100"
      >
        {BARS.map((bar) => (
          <rect key={bar.x} x={bar.x} y={bar.y} width={7.5} height={bar.h} rx={3.75} fill={bar.color} />
        ))}
        <g
          transform={LETTERS_TRANSFORM}
          fill="none"
          stroke="currentColor"
          strokeWidth={6}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {LETTERS.map((letter) => (
            <path key={letter.x} transform={`translate(${letter.x} 0)`} d={letter.d} />
          ))}
        </g>
      </svg>
      {showTagline && (
        <span className="font-mono text-xs text-zinc-500" style={{ letterSpacing: '0.02em' }}>
          {tagline}
        </span>
      )}
    </div>
  )

  if (!onClick) return content

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="rounded-lg cursor-pointer transition-opacity hover:opacity-70 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:focus-visible:ring-orange-400"
    >
      {content}
    </button>
  )
}
