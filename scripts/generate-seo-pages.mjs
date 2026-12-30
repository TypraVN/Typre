import { mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { build } from 'vite'
import { LANGUAGE_PAGES, SHORTCUT_PAGES, CHESS_PAGE, FEATURE_PAGES } from './seo-pages-content.mjs'

/**
 * Sinh 14 trang tĩnh giới thiệu từng ngôn ngữ, chạy SAU `vite build`.
 *
 * Vì sao cần: app là SPA một địa chỉ duy nhất, nên cả site chỉ có MỘT URL để xếp hạng.
 * Không ai search "Typre" — họ search "python typing practice", "java typing test". Mỗi
 * ngôn ngữ một trang thật là 14 cửa vào thay vì 1, mỗi cửa nhắm một từ khoá cụ thể ít
 * cạnh tranh hơn hẳn từ khoá chung.
 *
 * Đây là trang TĨNH, không phải route của SPA: bot đọc được ngay mà không cần chạy
 * JavaScript, và không phải thêm rewrite nào trên Vercel.
 */

const SITE = 'https://www.typre.dev'
const DIST = 'dist'
const TMP_DIR = 'node_modules/.typre-seo'
const SHORTCUTS_TMP_DIR = 'node_modules/.typre-seo-shortcuts'
const CHESS_TMP_DIR = 'node_modules/.typre-seo-chess'

/**
 * Cùng công tắc với app (`src/features.ts`). Cờ đang cất thì không sinh trang cờ và
 * không trang nào, kể cả sitemap và llms.txt, còn trỏ tới nó.
 */
const CHESS_ENABLED = JSON.parse(readFileSync('src/features.json', 'utf8')).chess === true
const chessLink = (html) => (CHESS_ENABLED ? [html] : [])

/**
 * Nạp dữ liệu bài để lấy SỐ THẬT.
 *
 * Node không import trực tiếp file .ts được, nên nhờ chính Vite dịch một lần ra ESM tạm.
 * Cách này thay vì tự đếm bằng regex trên file dữ liệu: đếm bằng regex là sai ngay khi
 * cấu trúc file đổi, mà sai thì không ai phát hiện — trang vẫn build ra, chỉ là con số
 * quảng cáo bị lệch.
 */
async function loadSnippetCounts() {
  await build({
    logLevel: 'error',
    // Không có dòng này thì Vite copy cả public/ vào thư mục tạm rồi ta xoá đi — vô ích,
    // và một lần lỡ trỏ TMP_DIR sai chỗ là mất luôn thư mục thật.
    publicDir: false,
    build: {
      lib: {
        entry: 'src/data/snippets/index.ts',
        formats: ['es'],
        // Trả tên đầy đủ thay vì để Vite tự thêm đuôi: đuôi nó chọn (.js hay .mjs) phụ
        // thuộc `type` trong package.json, đổi cái đó là script này đứt.
        fileName: () => 'snippets.mjs',
      },
      outDir: TMP_DIR,
      emptyOutDir: true,
      minify: false,
    },
  })

  const mod = await import(`../${TMP_DIR}/snippets.mjs?t=${Date.now()}`)
  return {
    snippetCounts: mod.snippetCounts,
    sampleSnippets: mod.sampleSnippets,
    allSnippets: mod.allSnippets,
    poolIdsFor: mod.poolIdsFor,
  }
}

/**
 * Cùng kỹ thuật với `loadSnippetCounts`, cho bộ phím tắt thật: trang giới thiệu liệt kê
 * đúng phím tắt app đang dùng, không phải một bản chép tay có thể lệch dần theo thời gian.
 */
async function loadShortcuts() {
  await build({
    logLevel: 'error',
    publicDir: false,
    build: {
      lib: {
        entry: 'src/data/shortcuts.ts',
        formats: ['es'],
        fileName: () => 'shortcuts.mjs',
      },
      outDir: SHORTCUTS_TMP_DIR,
      emptyOutDir: true,
      minify: false,
    },
  })

  const mod = await import(`../${SHORTCUTS_TMP_DIR}/shortcuts.mjs?t=${Date.now()}`)
  return { vscode: mod.vscodeShortcuts, vim: mod.vimShortcuts }
}

/**
 * Cùng kỹ thuật với `loadShortcuts`, cho câu lệnh đi cờ thật của từng ngôn ngữ.
 *
 * Bảng cú pháp là toàn bộ giá trị của trang cờ — chép tay thì chỉ cần một lần sửa quy tắc
 * dấu nháy trong `commandParsers.ts` là trang quảng cáo một cú pháp app KHÔNG chấp nhận,
 * và người từ Google vào sẽ gõ đúng thứ trang dạy rồi bị báo sai cú pháp.
 */
async function loadChessExamples() {
  await build({
    logLevel: 'error',
    publicDir: false,
    build: {
      lib: {
        entry: 'src/lib/chess/commandParsers.ts',
        formats: ['es'],
        fileName: () => 'parsers.mjs',
      },
      outDir: CHESS_TMP_DIR,
      emptyOutDir: true,
      minify: false,
    },
  })

  const mod = await import(`../${CHESS_TMP_DIR}/parsers.mjs?t=${Date.now()}`)
  return mod.examplesFor
}

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Đổi `code` trong nội dung thành <code>. Nội dung do mình viết nên không cần parser. */
function inlineCode(text) {
  return escapeHtml(text).replace(/`([^`]+)`/g, '<code>$1</code>')
}

/**
 * CSS nhúng thẳng vào trang.
 *
 * Không dùng lại bundle CSS của app: tên file có hash đổi mỗi lần build, và các trang này
 * chỉ cần vài chục dòng. Nhúng vào là trang hiện đúng ngay ở lần tải đầu, không nhấp
 * trắng — quan trọng vì đây thường là lần đầu người ta thấy Typre.
 */
const STYLES = `
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: #18181b;
    color: #d4d4d8;
    font-family: 'JetBrains Mono', ui-monospace, monospace;
    line-height: 1.7;
    font-size: 16px;
  }
  .bar { height: 5px; background: #f97316; }
  .wrap { max-width: 720px; margin: 0 auto; padding: 40px 24px 72px; }
  header { display: flex; align-items: center; gap: 14px; margin-bottom: 48px; }
  header a { color: #fafafa; }
  header svg { display: block; width: 110px; height: 40px; }
  h1 { color: #fafafa; font-size: 30px; line-height: 1.3; margin: 0 0 12px; }
  h2 { color: #fafafa; font-size: 19px; margin: 40px 0 10px; }
  p { margin: 0 0 16px; }
  code {
    background: #09090b;
    color: #fdba74;
    padding: 1px 5px;
    border-radius: 4px;
    font-size: 0.9em;
  }
  pre {
    background: #09090b;
    border: 1px solid #27272a;
    border-radius: 8px;
    padding: 14px 16px;
    margin: 0 0 12px;
    overflow-x: auto;
    font-size: 14px;
    line-height: 1.6;
  }
  pre code { background: none; color: #d4d4d8; padding: 0; font-size: inherit; }
  /*
    Lưới tự co thay vì flex-wrap: trên màn 375px, flex-wrap cho 4 ô xếp DỌC thành 4 hàng
    và đẩy nút bấm xuống dưới đáy màn hình — người từ Google vào bằng điện thoại không
    thấy nút nào. Đã đo: nút ở 823px trong khi màn cao 812px.
  */
  .counts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 10px;
    margin: 24px 0 8px;
    padding: 0;
    list-style: none;
  }
  .counts li {
    border: 1px solid #3f3f46;
    border-radius: 8px;
    padding: 10px 16px;
    font-size: 14px;
    color: #a1a1aa;
  }
  .counts strong { color: #f97316; font-size: 20px; display: block; }
  .cta {
    display: inline-block;
    margin: 28px 0 8px;
    padding: 13px 26px;
    background: #f97316;
    color: #18181b;
    font-weight: 700;
    text-decoration: none;
    border-radius: 8px;
  }
  .cta:hover { background: #fb923c; }
  .others { margin: 40px 0 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 8px; }
  .others a {
    display: inline-block;
    border: 1px solid #3f3f46;
    border-radius: 6px;
    padding: 5px 12px;
    color: #a1a1aa;
    text-decoration: none;
    font-size: 14px;
  }
  .others a:hover { border-color: #f97316; color: #f97316; }
  footer { margin-top: 56px; padding-top: 24px; border-top: 1px solid #27272a; font-size: 14px; color: #71717a; }
  footer a { color: #f97316; }
`

/**
 * Vercel Web Analytics cho trang tĩnh.
 *
 * App đếm lượt xem bằng `<Analytics />` của `@vercel/analytics/react` — nhưng các trang
 * này là HTML thuần, không chạy React, nên trước đây KHÔNG được đếm. Mà đây lại chính là
 * cửa vào từ Google: người tìm "python typing practice" đáp xuống /practice/python/, và
 * bảng Analytics không hề thấy họ cho tới khi họ bấm sang trang chủ.
 *
 * Đúng đoạn Vercel hướng dẫn cho site không dùng framework: hàng đợi `va` để lệnh gọi
 * trước khi script tải xong không bị mất, rồi script `defer` từ chính domain này (cùng
 * endpoint `/_vercel/insights/` mà app đang dùng — không thêm cookie, không thêm bên thứ ba).
 */
const ANALYTICS = `    <script>
      window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    </script>
    <script defer src="/_vercel/insights/script.js"></script>`

/** Cùng hình với `src/components/Logo.tsx` — sửa thì sửa cả hai. */
const LOGO_SVG = `<svg viewBox="0 0 154 56" role="img" aria-label="Typre"><rect x="0.25" y="20.5" width="7.5" height="15" rx="3.75" fill="#fb923c"/><rect x="12.75" y="11.75" width="7.5" height="32.5" rx="3.75" fill="#f97316"/><rect x="25.25" y="16.75" width="7.5" height="22.5" rx="3.75" fill="#fb923c"/><g transform="translate(12.9 7.56) scale(0.73)" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path transform="translate(48 0)" d="M0 6V32A8 8 0 0 0 8 40H10M0 16H11"/><path transform="translate(72 0)" d="M0 16V28A12 12 0 0 0 12 40M24 16V42A10 10 0 0 1 14 52H9"/><path transform="translate(110 0)" d="M0 52V28A12 12 0 1 1 12 40"/><path transform="translate(146 0)" d="M0 40V28A12 12 0 0 1 12 16"/><path transform="translate(165 0)" d="M12 28H24A12 12 0 1 0 12 40H17"/></g></svg>`

function renderPage(page, counts, samples, siblings) {
  const url = `${SITE}/practice/${page.slug}/`
  const title = `${page.keyword} — ${page.titleTail ?? `type real ${page.label} code`} | Typre`

  const intro =
    page.intro ??
    `Typre is a free typing trainer for programmers. Instead of prose, you type real ${page.label} — brackets, operators and indentation included — and it measures WPM, accuracy, raw speed and consistency on every run.`

  // Dưới ~155 ký tự: dài hơn là Google cắt giữa câu trong kết quả tìm kiếm.
  const description = `Practice typing real ${page.label} code: ${counts.total} snippets, 15/30/60 second runs, WPM and accuracy tracking. Free, no account needed.`

  const siblingLinks = siblings
    .map((s) => `<li><a href="/practice/${s.slug}/">${escapeHtml(s.label)}</a></li>`)
    .join('\n        ')

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${url}" />
    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="theme-color" content="#18181b" />

    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Typre" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="${SITE}/og.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />

    <!-- Breadcrumb giúp kết quả tìm kiếm hiện đường dẫn thay vì URL thô. -->
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Typre", "item": "${SITE}/" },
          { "@type": "ListItem", "position": 2, "name": ${JSON.stringify(page.keyword)}, "item": "${url}" }
        ]
      }
    </script>

    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&display=swap"
      rel="stylesheet"
    />
    <style>${STYLES}</style>
${ANALYTICS}
  </head>
  <body>
    <div class="bar"></div>
    <div class="wrap">
      <header>
        <a href="/">${LOGO_SVG}</a>
      </header>

      <main>
        <h1>${escapeHtml(page.keyword)}</h1>
        <p>${escapeHtml(intro)}</p>

        <ul class="counts">
          <li><strong>${counts.total}</strong>${escapeHtml(page.label)} snippets</li>
          <li><strong>${counts.short}</strong>for 15 second runs</li>
          <li><strong>${counts.medium}</strong>for 30 second runs</li>
          <li><strong>${counts.long}</strong>for 60 second runs</li>
        </ul>

        <a class="cta" href="/?lang=${page.id}">Start typing ${escapeHtml(page.label)}</a>

        <h2>What slows you down in ${escapeHtml(page.label)}</h2>
        <p>${inlineCode(page.hard)}</p>

        <h2>What the snippets cover</h2>
        <p>${inlineCode(page.covers)}</p>

        <h2>Snippets you will actually type</h2>
        <p>Three of the ${counts.short} short ${escapeHtml(page.label)} snippets, exactly as they appear in the app:</p>
        ${samples.map((code) => `<pre><code>${escapeHtml(code)}</code></pre>`).join('\n        ')}

        <h2>How it works</h2>
        <p>
          Pick 15, 30 or 60 seconds. Snippets are served in shuffled order, so you never
          repeat one before finishing a full round — even across page reloads. Sign in to put
          scores on the leaderboard, race a friend on the same snippet in real time, or paste
          code from your own project. None of it is required: open the page and start typing.
        </p>

        <h2>Other languages</h2>
        <ul class="others">
        ${siblingLinks}
        </ul>
      </main>

      <footer>
        <a href="/">Typre</a> — typing practice for programmers. 14 languages, free, works
        offline.
      </footer>
    </div>
  </body>
</html>
`
}

/**
 * Trang giới thiệu bộ luyện phím tắt (VS Code / Vim) — cùng khuôn nhìn với `renderPage`
 * nhưng hình dạng nội dung khác hẳn nên tách hàm riêng: không có "snippet", chỉ có danh
 * sách phím tắt thật lấy từ `src/data/shortcuts.ts` lúc build.
 */
function renderShortcutsPage(page, shortcuts, otherPage) {
  const url = `${SITE}/practice/${page.slug}/`
  const title = `${page.keyword} | Typre`
  const description = `Practice ${page.label} keyboard shortcuts until they are muscle memory: ${shortcuts.length} real shortcuts, timed drill. Free, no account needed.`

  const rows = shortcuts
    .map(
      (s) =>
        `<li><span>${escapeHtml(s.description)}</span><code>${escapeHtml(s.keys.join(' + '))}</code></li>`,
    )
    .join('\n        ')

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${url}" />
    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="theme-color" content="#18181b" />

    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Typre" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="${SITE}/og.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />

    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Typre", "item": "${SITE}/" },
          { "@type": "ListItem", "position": 2, "name": ${JSON.stringify(page.keyword)}, "item": "${url}" }
        ]
      }
    </script>

    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&display=swap"
      rel="stylesheet"
    />
    <style>${STYLES}
      .shortcuts { list-style: none; margin: 20px 0; padding: 0; }
      .shortcuts li {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 16px;
        padding: 9px 0;
        border-bottom: 1px solid #27272a;
        font-size: 14px;
      }
      .shortcuts li:last-child { border-bottom: none; }
    </style>
${ANALYTICS}
  </head>
  <body>
    <div class="bar"></div>
    <div class="wrap">
      <header>
        <a href="/">${LOGO_SVG}</a>
      </header>

      <main>
        <h1>${escapeHtml(page.keyword)}</h1>
        <p>${escapeHtml(page.intro)}</p>

        <ul class="counts">
          <li><strong>${shortcuts.length}</strong>${escapeHtml(page.label)} shortcuts</li>
        </ul>

        <a class="cta" href="/?shortcuts=${page.param}">Start the ${escapeHtml(page.label)} drill</a>

        <h2>What is in the drill</h2>
        <ul class="shortcuts">
        ${rows}
        </ul>

        <h2>How it works</h2>
        <p>
          Each round shows one shortcut's description; type the keys it names, in order.
          Get it right and the next one appears immediately, so the drill moves at the
          speed of your recall, not a timer.
        </p>

        <h2>Other tools</h2>
        <ul class="others">
          <li><a href="/practice/${otherPage.slug}/">${escapeHtml(otherPage.keyword)}</a></li>
          <li><a href="/practice/">Practice typing code by language</a></li>
        </ul>
      </main>

      <footer>
        <a href="/">Typre</a> — typing practice for programmers. 14 languages, free, works
        offline.
      </footer>
    </div>
  </body>
</html>
`
}

/**
 * Trang giới thiệu một TÍNH NĂNG (xem `FEATURE_PAGES`): mở đầu, các bước làm, rồi vài
 * đoạn giải thích.
 *
 * Một khuôn dùng chung cho cả hai trang vì chúng cùng hình dạng — nội dung khác nhau nằm
 * trong `FEATURE_PAGES`, không nằm ở đây. Thêm trang tính năng thứ ba chỉ cần thêm một
 * mục vào mảng đó.
 *
 * `steps` cho phép <strong> nên KHÔNG escape — đây là nội dung mình tự viết trong repo,
 * không phải dữ liệu từ ngoài vào.
 */
function renderFeaturePage(page, related) {
  const url = `${SITE}/practice/${page.slug}/`
  const title = `${page.keyword} — ${page.titleTail} | Typre`

  const steps = page.steps.map((step) => `<li>${step}</li>`).join('\n          ')

  const sections = page.sections
    .map((s) => `<h2>${escapeHtml(s.heading)}</h2>\n        <p>${inlineCode(s.body)}</p>`)
    .join('\n\n        ')

  const relatedLinks = related
    .map((r) => `<li><a href="/practice/${r.slug}/">${escapeHtml(r.label)}</a></li>`)
    .join('\n        ')

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(page.description)}" />
    <link rel="canonical" href="${url}" />
    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="theme-color" content="#18181b" />

    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Typre" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(page.description)}" />
    <meta property="og:image" content="${SITE}/og.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />

    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Typre", "item": "${SITE}/" },
          { "@type": "ListItem", "position": 2, "name": ${JSON.stringify(page.keyword)}, "item": "${url}" }
        ]
      }
    </script>

    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&display=swap"
      rel="stylesheet"
    />
    <style>${STYLES}
      .steps { margin: 20px 0 0; padding-left: 22px; }
      .steps li { margin-bottom: 10px; }
      .steps strong { color: #fdba74; font-weight: 400; }
    </style>
${ANALYTICS}
  </head>
  <body>
    <div class="bar"></div>
    <div class="wrap">
      <header>
        <a href="/">${LOGO_SVG}</a>
      </header>

      <main>
        <h1>${escapeHtml(page.keyword)}</h1>
        <p>${escapeHtml(page.intro)}</p>

        <a class="cta" href="${page.ctaHref}">${escapeHtml(page.ctaLabel)}</a>

        <h2>How it works</h2>
        <ol class="steps">
          ${steps}
        </ol>

        ${sections}

        <h2>More practice</h2>
        <ul class="others">
        ${relatedLinks}
          <li><a href="/practice/">All 14 languages</a></li>
        </ul>
      </main>

      <footer>
        <a href="/">Typre</a> — typing practice for programmers. 14 languages, free, works
        offline.
      </footer>
    </div>
  </body>
</html>
`
}

/**
 * Trang giới thiệu chế độ cờ vua.
 *
 * Khuôn riêng chứ không dùng `renderFeaturePage`: nội dung chính là một BẢNG cú pháp 14
 * ngôn ngữ, lấy từ chính bộ phân tích câu lệnh của app (`examplesFor`) — xem
 * `loadChessExamples`.
 */
function renderChessPage(page, languages, examplesFor) {
  const url = `${SITE}/practice/${page.slug}/`
  const title = `${page.keyword} — ${page.titleTail} | Typre`

  const rows = languages
    .map((lang) => {
      const ex = examplesFor(lang.id)
      return `<tr><th scope="row">${escapeHtml(lang.label)}</th><td><code>${escapeHtml(ex.move)}</code></td></tr>`
    })
    .join('\n          ')

  // Ba câu lệnh của JavaScript làm ví dụ cho luật đi: ngôn ngữ nhiều người đọc được nhất.
  const js = examplesFor('javascript')

  const siblingLinks = languages
    .slice(0, 6)
    .map((s) => `<li><a href="/practice/${s.slug}/">${escapeHtml(s.label)}</a></li>`)
    .join('\n        ')

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(page.description)}" />
    <link rel="canonical" href="${url}" />
    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="theme-color" content="#18181b" />

    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Typre" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(page.description)}" />
    <meta property="og:image" content="${SITE}/og.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />

    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Typre", "item": "${SITE}/" },
          { "@type": "ListItem", "position": 2, "name": ${JSON.stringify(page.keyword)}, "item": "${url}" }
        ]
      }
    </script>

    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&display=swap"
      rel="stylesheet"
    />
    <style>${STYLES}
      .syntax { width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 14px; }
      .syntax th, .syntax td { text-align: left; padding: 9px 0; border-bottom: 1px solid #27272a; }
      .syntax th { color: #fafafa; font-weight: 400; white-space: nowrap; padding-right: 16px; }
      .syntax tr:last-child th, .syntax tr:last-child td { border-bottom: none; }
      /* Bảng dài hơn màn điện thoại thì cuộn trong khung của nó, không đẩy cả trang. */
      .scroll { overflow-x: auto; }
    </style>
${ANALYTICS}
  </head>
  <body>
    <div class="bar"></div>
    <div class="wrap">
      <header>
        <a href="/">${LOGO_SVG}</a>
      </header>

      <main>
        <h1>${escapeHtml(page.keyword)}</h1>
        <p>${escapeHtml(page.intro)}</p>

        <ul class="counts">
          <li><strong>14</strong>languages to move in</li>
          <li><strong>3</strong>bot strengths</li>
          <li><strong>ELO</strong>on online games</li>
        </ul>

        <a class="cta" href="/?chess=1">Play chess by typing</a>

        <h2>How a move is written</h2>
        <p>
          Pick a language, then type the move as a command in it. In JavaScript a pawn from
          e2 to e4 is:
        </p>
        <pre><code>${escapeHtml(js.move)}</code></pre>
        <p>${inlineCode(page.rules)}</p>
        <pre><code>${escapeHtml(js.castle)}
${escapeHtml(js.promote)}</code></pre>

        <h2>The same move in all 14 languages</h2>
        <p>Pawn e2 to e4, written the way each language would actually write it:</p>
        <div class="scroll">
          <table class="syntax">
          ${rows}
          </table>
        </div>

        <h2>Why the syntax is checked strictly</h2>
        <p>${inlineCode(page.syntax)}</p>

        <h2>Who you play</h2>
        <p>${escapeHtml(page.opponents)}</p>

        <h2>Practice the same languages without the board</h2>
        <ul class="others">
        ${siblingLinks}
          <li><a href="/practice/">All 14 languages</a></li>
        </ul>
      </main>

      <footer>
        <a href="/">Typre</a> — typing practice for programmers. 14 languages, free, works
        offline. Chess pieces by therealqtpi, from
        <a href="https://github.com/lichess-org/lila/tree/master/public/piece/pixel">lichess</a>
        (AGPLv3+).
      </footer>
    </div>
  </body>
</html>
`
}

/**
 * Trang hub /practice/ — một chỗ liệt kê cả 14 trang.
 *
 * Không phải để xếp hạng cho từ khoá nào cụ thể, mà để con bot có một trang duy nhất dẫn
 * tới toàn bộ: bò vào đây là thấy hết, không phải dò từng URL trong sitemap. Người dùng
 * gõ tay `/practice/` cũng không gặp lỗi 404.
 */
function renderHub(pages, countsFor) {
  const url = `${SITE}/practice/`
  const title = 'Typing practice by language — 14 languages | Typre'
  const description =
    'Practice typing real code in 14 languages: JavaScript, TypeScript, Python, C#, Java, Go, Rust, SQL, Bash and more. Free, no account needed.'

  const total = pages.reduce((sum, p) => sum + countsFor(p.id).total, 0)

  const cards = pages
    .map((p) => {
      const counts = countsFor(p.id)
      return `<li><a href="/practice/${p.slug}/"><strong>${escapeHtml(p.label)}</strong>${counts.total} snippets</a></li>`
    })
    .join('\n        ')

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${url}" />
    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="theme-color" content="#18181b" />

    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Typre" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="${SITE}/og.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />

    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&display=swap"
      rel="stylesheet"
    />
    <style>${STYLES}
      .grid { list-style: none; margin: 28px 0 0; padding: 0; display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); }
      .grid a { display: block; border: 1px solid #3f3f46; border-radius: 8px; padding: 14px 16px; color: #a1a1aa; text-decoration: none; font-size: 14px; }
      .grid a:hover { border-color: #f97316; }
      .grid strong { display: block; color: #fafafa; font-size: 17px; margin-bottom: 2px; }
      .grid a:hover strong { color: #f97316; }
    </style>
${ANALYTICS}
  </head>
  <body>
    <div class="bar"></div>
    <div class="wrap">
      <header>
        <a href="/">${LOGO_SVG}</a>
      </header>

      <main>
        <h1>Typing practice by language</h1>
        <p>
          ${total} code snippets across 14 languages. Pick one to see what it covers and what
          makes it awkward to type, or go straight to the app and start a run.
        </p>

        <a class="cta" href="/">Start typing</a>

        <ul class="grid">
        ${cards}
        </ul>

        <h2>Not a language</h2>
        <ul class="others">
${chessLink(`          <li><a href="/practice/${CHESS_PAGE.slug}/">Play chess by typing code</a></li>\n`).join('')}${FEATURE_PAGES.map((p) => `          <li><a href="/practice/${p.slug}/">${p.keyword}</a></li>`).join('\n')}
          <li><a href="/practice/vscode-shortcuts/">VS Code shortcuts</a></li>
          <li><a href="/practice/vim-shortcuts/">Vim shortcuts</a></li>
        </ul>
      </main>

      <footer>
        <a href="/">Typre</a> — typing practice for programmers. Free, works offline.
      </footer>
    </div>
  </body>
</html>
`
}

/**
 * `/llms.txt` — bản mô tả site viết cho các mô hình ngôn ngữ (chuẩn llmstxt.org).
 *
 * Vì sao cần: chatgpt.com đã xuất hiện trong danh sách nguồn truy cập, tức là AI đang
 * giới thiệu Typre cho người hỏi. Khi đó AI chỉ có HTML để đoán — mà trang chủ là SPA,
 * nội dung thật nằm trong JavaScript. File này cho nó một bản tóm tắt chính xác, ngắn,
 * đọc được ngay: Typre là gì, có gì, trang nào dẫn tới đâu.
 *
 * SINH LÚC BUILD chứ không viết tay trong `public/`, cùng lý do với sitemap: con số bài
 * và danh sách trang phải lấy từ dữ liệu thật. Viết tay là có ngày quảng cáo "2,590
 * snippets" trong khi kho đã 2.690 — đúng lỗi đã từng xảy ra ở trang chủ.
 *
 * CHỈ ghi tính năng app THẬT SỰ có: AI sẽ nhắc lại nguyên văn với người dùng, mà người
 * ta vào thấy khác lời giới thiệu thì còn tệ hơn không được giới thiệu.
 */
function renderLlmsTxt(pages, countsFor, toolPages) {
  const total = pages.reduce((sum, p) => sum + countsFor(p.id).total, 0)
  const isDrill = (p) => p.slug === 'special-characters'
  const languages = pages.filter((p) => !isDrill(p)).map((p) => p.label)

  const languageLinks = pages
    .map((p) => `- [${p.keyword}](${SITE}/practice/${p.slug}/): ${countsFor(p.id).total} snippets`)
    .join('\n')

  const toolLinks = [
    ...FEATURE_PAGES.map((p) => `- [${p.keyword}](${SITE}/practice/${p.slug}/): ${p.description}`),
    ...chessLink(`- [${CHESS_PAGE.keyword}](${SITE}/practice/${CHESS_PAGE.slug}/): ${CHESS_PAGE.description}`),
    ...toolPages.map((p) => `- [${p.keyword}](${SITE}/practice/${p.slug}/)`),
  ].join('\n')

  return `# Typre

> Free typing practice for programmers. Instead of English prose, you type real code — ${total.toLocaleString('en-US')} snippets across ${pages.length} languages — so you train the brackets, operators, symbols and indentation that actually slow you down while coding.

Typre runs in the browser at [typre.dev](${SITE}/), works offline, and needs no account to practise.

## What it does

- Real code in ${languages.join(', ')}, plus a special-characters drill.
- Snippets include everyday framework code: React, Next.js, Express, FastAPI, Django, pandas, Spring Boot, ASP.NET Core, Gin, Axum, Tailwind and HTMX, among others.
- Timed runs of 15, 30 or 60 seconds. Each run measures WPM, accuracy, raw WPM and consistency.
- Snippets are shuffled so none repeats before a full round, even across reloads.
- Leaderboards per language and run length, for all time, this week and today. Signing in is only needed to post scores${CHESS_ENABLED ? ' and to play rated online chess' : ''}.
- Real-time races against a friend on the same snippet, and challenge links to beat a specific score.
- Practice on your own code: paste up to 3,000 characters from your project.
- Keyboard shortcut drills for VS Code and Vim.
${chessLink('- Chess where every move is typed as a valid command in the language being practised.\n').join('')}- Works with any OS keyboard layout (QWERTY, Dvorak, Colemak, European layouts with AltGr and dead keys), and on phones and tablets with the on-screen keyboard. A physical keyboard is still the best way to build speed.

## Practice by language

${languageLinks}

## Modes and tools

${toolLinks}

## About

- Source code: https://github.com/TypraVN/Typre
- Pricing: free.
`
}

function renderSitemap(pages, toolPages) {
  const urls = [
    `${SITE}/`,
    `${SITE}/practice/`,
    ...pages.map((p) => `${SITE}/practice/${p.slug}/`),
    ...toolPages.map((p) => `${SITE}/practice/${p.slug}/`),
    ...chessLink(`${SITE}/practice/${CHESS_PAGE.slug}/`),
    ...FEATURE_PAGES.map((p) => `${SITE}/practice/${p.slug}/`),
  ]

  return `<?xml version="1.0" encoding="UTF-8"?>
<!--
  SINH TỰ ĐỘNG bởi scripts/generate-seo-pages.mjs — đừng sửa tay.

  Thêm ngôn ngữ vào scripts/seo-pages-content.mjs là sitemap tự có thêm URL. Viết tay thì
  chắc chắn có ngày lệch với số trang thật, mà Search Console chỉ báo lỗi rất muộn.
-->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (loc, i) => `  <url>
    <loc>${loc}</loc>
    <changefreq>weekly</changefreq>
    <priority>${i === 0 ? '1.0' : '0.8'}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>
`
}

/**
 * Thay nội dung giữa `<!--seo:name-->` và `<!--/seo:name-->`.
 *
 * NÉM LỖI khi không thấy dấu mốc, thay vì bỏ qua im lặng: ai đó sửa index.html mà xoá
 * mất dấu mốc thì build phải dừng ngay. Bỏ qua im lặng nghĩa là trang chủ lặng lẽ quay
 * về số viết cứng và không ai biết — đúng cái đã xảy ra với "2.170 snippets".
 */
function replaceRegion(html, name, replacement) {
  const open = `<!--seo:${name}-->`
  const close = `<!--/seo:${name}-->`
  const start = html.indexOf(open)
  const end = html.indexOf(close)

  if (start === -1 || end === -1 || end < start) {
    throw new Error(`khong thay vung "${name}" trong index.html (can ${open} ... ${close})`)
  }

  return html.slice(0, start + open.length) + replacement + html.slice(end)
}

/**
 * Ghi lại số liệu thật và danh sách liên kết vào trang chủ đã build.
 *
 * Liên kết là phần quan trọng hơn: trước đây trang chủ không trỏ tới trang /practice/
 * nào, nên Google chỉ tìm ra chúng qua sitemap và chúng không nhận được chút sức mạnh
 * liên kết nào từ trang được trỏ tới nhiều nhất của site.
 */
function patchIndexHtml(snippetCounts) {
  const path = `${DIST}/index.html`
  let html = readFileSync(path, 'utf8')

  const pages = LANGUAGE_PAGES.filter((page) => snippetCounts(page.id).total > 0)
  const total = pages.reduce((sum, page) => sum + snippetCounts(page.id).total, 0)

  /**
   * Rổ ký tự đặc biệt KHÔNG phải một ngôn ngữ, phải tách riêng ở cả hai chỗ: liệt kê
   * chung thì câu thành "…JSON, special characters, and a special-characters drill", còn
   * ghép vào khuôn liên kết thì ra "Practice typing special characters code".
   *
   * Cùng lý do file seo-pages-content.mjs phải cho trang này `titleTail` và `intro`
   * riêng — khuôn chung luôn gãy ở đúng mục này.
   */
  const isDrill = (page) => page.slug === 'special-characters'
  const languages = pages.filter((page) => !isDrill(page))

  // Rổ nhỏ nhất trên toàn bộ ngôn ngữ — câu "ít nhất N bài mỗi mốc" phải đúng với
  // ngôn ngữ nghèo bài nhất, không thì thành quảng cáo sai.
  const perBucket = Math.min(
    ...pages.flatMap((page) => {
      const c = snippetCounts(page.id)
      return [c.short, c.medium, c.long]
    }),
  )

  /**
   * Đếm CẢ rổ ký tự đặc biệt: thẻ title, JSON-LD, README và các bài viết đều nói "14
   * languages". Sửa riêng chỗ này thành 13 là để hai con số khác nhau trên cùng một
   * trang — tệ hơn hẳn việc gọi rổ ký tự là một "ngôn ngữ".
   */
  const stats = `
        <h2>${pages.length} languages, ${total.toLocaleString('en-US')} code snippets</h2>
        <p>
          ${languages.map((page) => page.label).join(', ')}, and a special-characters drill.
          Every language has at least ${perBucket} snippets for each of the 15, 30 and 60
          second runs, served in shuffled order so you never repeat one before finishing a
          full round — even across page reloads.
        </p>
        `

  const linkFor = (page) =>
    isDrill(page)
      ? `          <li><a href="/practice/${page.slug}/">Practice brackets, operators and symbols</a></li>`
      : `          <li><a href="/practice/${page.slug}/">Practice typing ${page.label} code</a></li>`

  const links = `
        <ul>
${pages.map(linkFor).join('\n')}
          <li><a href="/practice/">All ${pages.length} languages in one place</a></li>
${chessLink(`          <li><a href="/practice/${CHESS_PAGE.slug}/">Play chess by typing code</a></li>\n`).join('')}${FEATURE_PAGES.map((p) => `          <li><a href="/practice/${p.slug}/">${p.keyword}</a></li>`).join('\n')}
        </ul>
        `

  html = replaceRegion(html, 'stats', stats)
  html = replaceRegion(html, 'links', links)

  /**
   * JSON-LD nằm trong thẻ <script> nên không bọc được bằng dấu mốc HTML — dùng token
   * thay thế. Đây là dữ liệu Google đọc để hiểu site, để lệch là quảng cáo sai với
   * chính công cụ mình đang muốn xếp hạng.
   */
  const TOKEN = '__SNIPPET_TOTAL__'
  if (!html.includes(TOKEN)) {
    throw new Error(`khong thay token ${TOKEN} trong index.html (JSON-LD)`)
  }

  html = html.replaceAll(TOKEN, String(total))

  writeFileSync(path, html, 'utf8')
  console.log(`  index.html (${total} bai, ${pages.length + 1} lien ket noi bo)`)
}

/**
 * `/snippet-index.json` — toàn bộ kho bài cho Edge Function `submit-score` tra cứu.
 *
 * Server chấm lại điểm phải biết bài người chơi vừa gõ. Đặt kho ở ĐÂY (sinh ra mỗi lần
 * build site) thay vì nhúng vào function: thêm bài mới chỉ cần deploy site như mọi khi,
 * không ai phải nhớ deploy lại function — quên là mọi điểm gõ bài mới bị từ chối.
 *
 * Không lộ gì mới: mọi bài vốn đã nằm sẵn trong bundle JS của app.
 *
 *   snippets: { id: [ngôn ngữ, code] }
 *   pools:    { "ngôn ngữ|mốc": [id, ...] }  — rổ bài của từng mốc, xem `poolIdsFor`.
 */
const TIME_LIMITS = [15, 30, 60]

function buildSnippetIndex(allSnippets, poolIdsFor) {
  const snippets = {}
  const languages = new Set()
  for (const { language, snippet } of allSnippets()) {
    snippets[snippet.id] = [language, snippet.code]
    languages.add(language)
  }

  const pools = {}
  for (const language of languages) {
    for (const timeLimit of TIME_LIMITS) {
      pools[`${language}|${timeLimit}`] = poolIdsFor(language, timeLimit)
    }
  }

  return { version: 1, snippets, pools }
}

async function main() {
  const { snippetCounts, sampleSnippets, allSnippets, poolIdsFor } = await loadSnippetCounts()

  for (const page of LANGUAGE_PAGES) {
    const counts = snippetCounts(page.id)

    // Trang nào không có bài thì KHÔNG sinh: một trang quảng cáo "0 snippets" tệ hơn là
    // không có trang, và Google coi đó là trang mỏng.
    if (counts.total === 0) {
      console.warn(`bo qua ${page.slug}: khong co bai nao`)
      continue
    }

    const siblings = LANGUAGE_PAGES.filter((p) => p.id !== page.id)
    const dir = `${DIST}/practice/${page.slug}`

    mkdirSync(dir, { recursive: true })
    writeFileSync(
      `${dir}/index.html`,
      renderPage(page, counts, sampleSnippets(page.id, 3), siblings),
      'utf8',
    )

    console.log(`  /practice/${page.slug}/  (${counts.total} bai)`)
  }

  writeFileSync(`${DIST}/practice/index.html`, renderHub(LANGUAGE_PAGES, snippetCounts), 'utf8')
  console.log('  /practice/  (trang hub)')

  const shortcutsByParam = await loadShortcuts()
  for (const page of SHORTCUT_PAGES) {
    const shortcuts = shortcutsByParam[page.param]
    const otherPage = SHORTCUT_PAGES.find((p) => p.id !== page.id)
    const dir = `${DIST}/practice/${page.slug}`

    mkdirSync(dir, { recursive: true })
    writeFileSync(`${dir}/index.html`, renderShortcutsPage(page, shortcuts, otherPage), 'utf8')
    console.log(`  /practice/${page.slug}/  (${shortcuts.length} phim tat)`)
  }

  /**
   * Trang cờ dùng CHÍNH danh sách ngôn ngữ của các trang trên, và chỉ lấy những trang có
   * bài thật — để bảng cú pháp không bao giờ liệt kê một ngôn ngữ mà app không cho chọn.
   */
  if (CHESS_ENABLED) {
    const chessLanguages = LANGUAGE_PAGES.filter((page) => snippetCounts(page.id).total > 0)
    const examplesFor = await loadChessExamples()
    const chessDir = `${DIST}/practice/${CHESS_PAGE.slug}`

    mkdirSync(chessDir, { recursive: true })
    writeFileSync(
      `${chessDir}/index.html`,
      renderChessPage(CHESS_PAGE, chessLanguages, examplesFor),
      'utf8',
    )
    console.log(`  /practice/${CHESS_PAGE.slug}/  (${chessLanguages.length} ngon ngu)`)
  } else {
    console.log(`  /practice/${CHESS_PAGE.slug}/  (dang tat, khong sinh)`)
  }

  /**
   * Trang tính năng. `related` là các trang tính năng CÒN LẠI cộng trang cờ — cùng nhóm
   * "không phải ngôn ngữ", nên chúng trỏ lẫn nhau thay vì mỗi trang là một ngõ cụt.
   */
  for (const page of FEATURE_PAGES) {
    const related = [
      ...FEATURE_PAGES.filter((p) => p.slug !== page.slug).map((p) => ({
        slug: p.slug,
        label: p.keyword,
      })),
      ...chessLink({ slug: CHESS_PAGE.slug, label: CHESS_PAGE.keyword }),
    ]
    const dir = `${DIST}/practice/${page.slug}`

    mkdirSync(dir, { recursive: true })
    writeFileSync(`${dir}/index.html`, renderFeaturePage(page, related), 'utf8')
    console.log(`  /practice/${page.slug}/  (${page.steps.length} buoc)`)
  }

  patchIndexHtml(snippetCounts)

  const sitemap = renderSitemap(LANGUAGE_PAGES, SHORTCUT_PAGES)
  writeFileSync(`${DIST}/sitemap.xml`, sitemap, 'utf8')

  // Cùng danh sách trang có bài thật như trang chủ (`patchIndexHtml`) — không liệt kê
  // ngôn ngữ nào chưa có bài.
  const llmsPages = LANGUAGE_PAGES.filter((page) => snippetCounts(page.id).total > 0)
  writeFileSync(`${DIST}/llms.txt`, renderLlmsTxt(llmsPages, snippetCounts, SHORTCUT_PAGES), 'utf8')
  console.log(`  llms.txt (${llmsPages.length} ngon ngu)`)

  const index = buildSnippetIndex(allSnippets, poolIdsFor)
  writeFileSync(`${DIST}/snippet-index.json`, JSON.stringify(index), 'utf8')
  console.log(`  snippet-index.json (${Object.keys(index.snippets).length} bai)`)
  console.log(`  sitemap.xml (${(sitemap.match(/<loc>/g) ?? []).length} URL)`)

  rmSync(TMP_DIR, { recursive: true, force: true })
  rmSync(SHORTCUTS_TMP_DIR, { recursive: true, force: true })
  rmSync(CHESS_TMP_DIR, { recursive: true, force: true })
}

main()
