import { Suspense, useEffect, useRef, useState } from 'react'
import { lazyChunk } from './lib/lazyChunk'
import {
  Volume2,
  VolumeX,
  TriangleAlert,
  Sun,
  Moon,
  Swords,
  ClipboardPaste,
  Users,
  Bug,
  Share2,
  ShieldCheck,
  Braces,
  Target,
} from 'lucide-react'
import { Toast, ToastStack } from './components/Toast'
import { useTypingEngine } from './hooks/useTypingEngine'
import { CodeEditorDisplay } from './components/CodeEditorDisplay'
import { ShortcutTrainer } from './components/ShortcutTrainer'
import { Logo } from './components/Logo'
import { LevelBadge } from './components/LevelBadge'
import { XpAwardCard } from './components/XpAwardCard'
import { NoKeyboardNotice } from './components/NoKeyboardNotice'
import { WpmChart } from './components/WpmChart'
// Bảng xếp hạng nằm ở chunk riêng: chỉ tải khi thật sự mở tab Xếp hạng.
const Leaderboard = lazyChunk('Leaderboard', () =>
  import('./components/Leaderboard').then((m) => ({ default: m.Leaderboard })),
)

/**
 * Tai dong BAT BUOC, khong phai toi uu cho vui: chess.js nang 723 KB giai nen. Import
 * tinh la moi nguoi vao trang deu tai no, ke ca nguoi khong bao gio mo che do co.
 */
const ChessMode = lazyChunk('ChessMode', () =>
  import('./components/ChessMode').then((m) => ({ default: m.ChessMode })),
)
import { CHESS_ENABLED } from './features'
import { SubmitScore, type AutoSubmitState } from './components/SubmitScore'
import { isScoreEligible, submitScore, type RunSubmission, type SubmitError } from './lib/leaderboard'
import { isLeaderboardEnabled } from './lib/supabase'
// Cấp độ + thành tích: chỉ tải khi người dùng bấm huy hiệu ở header.
const ProgressDialog = lazyChunk('ProgressDialog', () =>
  import('./components/ProgressDialog').then((m) => ({ default: m.ProgressDialog })),
)
// Chỉ tải khi người dùng mở ô dán code — không nhét textarea vào bundle đầu.
const CustomCodeDialog = lazyChunk('CustomCodeDialog', () =>
  import('./components/CustomCodeDialog').then((m) => ({ default: m.CustomCodeDialog })),
)
// Báo lỗi: hộp thoại chỉ mở khi người dùng bấm, không nhét vào bundle đầu.
const ReportDialog = lazyChunk('ReportDialog', () =>
  import('./components/ReportDialog').then((m) => ({ default: m.ReportDialog })),
)
// Chỉ cần khi người dùng vào từ link đặt lại mật khẩu — không nhét vào bundle đầu.
const NewPasswordDialog = lazyChunk('NewPasswordDialog', () =>
  import('./components/NewPasswordDialog').then((m) => ({ default: m.NewPasswordDialog })),
)
import { AuthButton } from './components/AuthButton'
import { useAuth } from './hooks/useAuth'
import { readAuthErrorFromUrl } from './lib/auth'
import {
  buildChallengeUrl,
  clearChallengeUrl,
  readChallengeFromHash,
  readChallengeFromPath,
  type Challenge,
} from './lib/challenge'
import { usePendingScoreSubmit } from './hooks/usePendingScoreSubmit'
import { usePendingInvite } from './hooks/usePendingInvite'
import { getRandomSnippet, getSnippetById } from './data/snippets'
import { buildCustomSnippet } from './lib/customSnippet'
import { CHARS_PER_WORD, UNTIMED_LENGTHS, buildUntimed, validUntimedLength, wordCount } from './lib/untimed'
import { buildDrill, drillableChars, type DrillSpec } from './lib/drill'
import { clearCustomParam, readCustomParam } from './lib/toolParam'
import { pushXp } from './lib/xpSync'
import { buildRaceUrl, clearRaceHash, guestName, newRoomId, readRaceFromHash } from './lib/race'
import { useRace } from './hooks/useRace'
import { RaceLanes } from './components/RaceLanes'
import { useCustomCodeStore } from './store/useCustomCodeStore'
import type { SnippetLanguage } from './data/types'
import type { TypingStats } from './types/typing'
import { vscodeShortcuts, vimShortcuts } from './data/shortcuts'
import { useHistoryStore } from './store/useHistoryStore'
import { useThemeStore } from './store/useThemeStore'
import { useSoundStore } from './store/useSoundStore'
import { useUiThemeStore } from './store/useUiThemeStore'
import { usePreferencesStore } from './store/usePreferencesStore'
import { translations } from './i18n/translations'
import { CODE_THEMES, THEME_LABELS, prefetchLanguage, type CodeLanguage } from './lib/highlighter'
import { DEFAULT_TIME_LIMIT, LANGUAGES, TIME_LIMITS } from './data/languages'

// LANGUAGES / TIME_LIMITS chuyển sang `data/languages.ts`: file vừa xuất component vừa
// xuất hằng số thì React Fast Refresh tắt cho cả file, sửa một dòng JSX là mất trạng thái
// đang gõ dở.

const SHIKI_LANG: Record<SnippetLanguage, CodeLanguage> = {
  javascript: 'javascript',
  typescript: 'typescript',
  csharp: 'csharp',
  python: 'python',
  java: 'java',
  go: 'go',
  sql: 'sql',
  bash: 'bash',
  cpp: 'cpp',
  rust: 'rust',
  html: 'html',
  css: 'css',
  json: 'json',
  text: 'javascript',
}

const TAB_BTN_BASE =
  'px-3 py-1 text-sm rounded border cursor-pointer transition-colors duration-150'
const TAB_BTN = `${TAB_BTN_BASE} bg-white dark:hover:bg-zinc-800 dark:bg-zinc-900 border-zinc-300 dark:border-transparent text-zinc-500 dark:text-zinc-400 hover:border-zinc-400 dark:hover:border-zinc-500`
const TAB_BTN_ACTIVE = `${TAB_BTN_BASE} font-medium bg-[#fbd9b0] dark:bg-[#ff8a3d] border-orange-500 dark:border-transparent text-orange-500 dark:text-zinc-950`
const ACTION_BTN =
  'px-3 py-1 text-sm rounded cursor-pointer transition-colors duration-150 bg-zinc-100 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 hover:border-orange-500 dark:hover:border-orange-400'
const ACTION_BTN_ON_CARD =
  'px-3 py-1 text-sm rounded cursor-pointer transition-colors duration-150 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 hover:border-orange-500 dark:hover:border-orange-400'

/** Nhãn phím dùng trong dòng gợi ý phím tắt. */
function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="px-1.5 py-0.5 rounded border border-zinc-300 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400">
      {children}
    </kbd>
  )
}

function displayChar(ch: string): string {
  if (ch === ' ') return '␣'
  if (ch === '\n') return '⏎'
  return ch
}

/**
 * Mã riêng cho một lượt gõ (UUID v4) — server dùng để không ghi trùng một lượt gửi hai lần.
 * `randomUUID` chỉ có ở trình duyệt đủ mới; máy cũ thì tự dựng từ `getRandomValues`.
 */
function newRunId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

function countdownColor(remaining: number): string {
  if (remaining <= 5) return 'text-red-500 animate-pulse'
  return 'text-orange-500 dark:text-orange-400'
}

function App() {
  const containerRef = useRef<HTMLDivElement>(null)
  const recordedRef = useRef(false)
  /** Trạng thái tự gửi điểm của lượt vừa xong — xem effect ghi kết quả. */
  const [autoSubmit, setAutoSubmit] = useState<AutoSubmitState>('idle')
  /** Lý do server từ chối lần tự gửi (nhịp gõ không giống người…), để báo đúng cho người chơi. */
  const [autoSubmitError, setAutoSubmitError] = useState<SubmitError | null>(null)
  /** Lượt vừa xong, kèm bản ghi phím — cho nút gửi tay và cho lần gửi sau khi đăng nhập. */
  const [lastRun, setLastRun] = useState<RunSubmission | null>(null)
  /**
   * Số thứ tự lượt gửi. Kết quả của một lượt gửi về muộn — sau khi người dùng đã sang bài
   * khác — thì bỏ qua, không thì "đã lưu" của bài cũ hiện lên bài mới.
   */
  const submitTokenRef = useRef(0)

  const storedMode = usePreferencesStore((s) => s.mode)
  const setMode = usePreferencesStore((s) => s.setMode)

  const mode = storedMode
  const shortcutSet = usePreferencesStore((s) => s.shortcutSet)
  const setShortcutSet = usePreferencesStore((s) => s.setShortcutSet)
  const language = usePreferencesStore((s) => s.language)
  const setLanguage = usePreferencesStore((s) => s.setLanguage)
  const storedTimeLimit = usePreferencesStore((s) => s.timeLimit)
  const setTimeLimit = usePreferencesStore((s) => s.setTimeLimit)
  const noTimer = usePreferencesStore((s) => s.noTimer)
  const setNoTimer = usePreferencesStore((s) => s.setNoTimer)
  const untimedWords = validUntimedLength(usePreferencesStore((s) => s.untimedWords))
  const setUntimedWords = usePreferencesStore((s) => s.setUntimedWords)
  const strictMode = usePreferencesStore((s) => s.strictMode)
  const setStrictMode = usePreferencesStore((s) => s.setStrictMode)
  /** Toast báo vừa bật/tắt Strict mode giữa lượt — xem `toggleStrict`. */
  const [strictNotice, setStrictNotice] = useState<'on' | 'off' | null>(null)
  const strictNoticeTimerRef = useRef<number | undefined>(undefined)

  // Mốc đã lưu có thể không còn trong danh sách (đổi mốc giữa các phiên bản, hoặc
  // localStorage bị sửa tay). Không chặn thì không nút nào sáng mà đồng hồ vẫn chạy
  // theo mốc "mồ côi" đó — trông như hỏng.
  const timeLimit = (TIME_LIMITS as readonly number[]).includes(storedTimeLimit)
    ? storedTimeLimit
    : DEFAULT_TIME_LIMIT

  /**
   * Lời thách đấu đọc MỘT LẦN lúc mount. Giữ nguyên trong suốt lượt để bảng Kết quả
   * biết mà so điểm; bấm "next snippet" là bỏ (xem `goNext`).
   */
  const [challenge, setChallenge] = useState(() => {
    // Link mới là path thật (`/c/...`); `readChallengeFromHash` chỉ còn để đọc link
    // dạng cũ ai đó đã copy từ trước.
    const found = readChallengeFromPath() ?? readChallengeFromHash()
    if (!found) return null
    // Link cũ trỏ bài đã bị xoá khỏi dataset thì bỏ qua, đừng để app trắng bài.
    return getSnippetById(found.snippetId) ? found : null
  })

  /**
   * Phòng đua đọc MỘT LẦN lúc mount, như lời thách đấu. Link mang theo cả bài nên người
   * nhận mở link là vào đúng bài, không phải hỏi ai đang gõ gì.
   */
  const [race, setRace] = useState(() => {
    const found = readRaceFromHash()
    // Link cũ trỏ bài đã bị xoá khỏi kho thì bỏ, đừng để app trắng bài.
    return found && getSnippetById(found.snippetId) ? found : null
  })

  const [snippet, setSnippet] = useState(() => {
    // Đua đứng TRƯỚC mọi thứ khác: cả phòng phải gõ đúng một bài, không thể để chế độ
    // luyện điểm yếu hay code tự dán đổi bài của riêng một người.
    const fromRace = race && getSnippetById(race.snippetId)
    if (fromRace) return fromRace

    const fromChallenge = challenge && getSnippetById(challenge.snippetId)
    if (fromChallenge) return fromChallenge

    const prefs = usePreferencesStore.getState()

    // Đang luyện code của mình thì reload phải quay lại đúng code đó, không rơi về kho.
    const custom = useCustomCodeStore.getState()
    if (custom.active && custom.code.length > 0) {
      return buildCustomSnippet(custom.code, prefs.language)
    }

    if (prefs.noTimer) return buildUntimed(prefs.language, validUntimedLength(prefs.untimedWords))

    return getRandomSnippet(prefs.language, undefined, prefs.timeLimit)
  })
  const [frozenStats, setFrozenStats] = useState<TypingStats | null>(null)
  const [capsLockOn, setCapsLockOn] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)
  const [shareCopied, setShareCopied] = useState(false)
  /**
   * Mở sẵn hộp thoại dán code khi vào bằng `/?custom=1` (trang /practice/custom/).
   *
   * Đọc NGAY trong `useState` chứ không đợi effect: effect chạy sau lần vẽ đầu, người
   * dùng sẽ thấy màn hình thường nháy một cái rồi hộp thoại mới bật lên.
   */
  const [customDialogOpen, setCustomDialogOpen] = useState(() => {
    const wanted = readCustomParam()
    if (wanted) clearCustomParam()
    return wanted
  })
  const [progressOpen, setProgressOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)

  const customCode = useCustomCodeStore((s) => s.code)
  const customActive = useCustomCodeStore((s) => s.active)
  const setCustomCode = useCustomCodeStore((s) => s.setCode)
  const exitCustom = useCustomCodeStore((s) => s.exit)

  /** Đang thật sự luyện code của mình (bật cờ VÀ có code). */
  const customOn = customActive && customCode.length > 0

  /**
   * Bài luyện ký hiệu / phím yếu đang bật (`lib/drill.ts`). KHÔNG lưu qua lần tải lại:
   * bài sinh ngẫu nhiên, mở lại trang thì về kho bài là hợp lý nhất.
   */
  const [drill, setDrill] = useState<DrillSpec | null>(null)
  /** Bài đang gõ không nằm trong kho: không gửi bảng xếp hạng, không có link thách đấu. */
  const offLibrary = getSnippetById(snippet.id) === undefined

  /**
   * Lượt đang mở có thật sự chạy không đồng hồ không. Đua và thách đấu luôn dùng bài
   * trong kho và luôn tính giờ, kể cả khi người dùng đang chọn no timer.
   */
  const untimed = noTimer && offLibrary

  const {
    charStatuses,
    cursor,
    status,
    stats,
    mistakeCounts,
    handleKeyDown,
    reset,
    typeChar,
    typeEnter,
    backspace,
    getActions,
  } = useTypingEngine(snippet.code, { strict: strictMode, timeLimitMs: untimed ? Number.POSITIVE_INFINITY : timeLimit * 1000 })

  const theme = useThemeStore((s) => s.theme)
  const setTheme = useThemeStore((s) => s.setTheme)

  const t = translations

  const soundEnabled = useSoundStore((s) => s.enabled)
  const toggleSound = useSoundStore((s) => s.toggle)

  const uiMode = useUiThemeStore((s) => s.mode)
  const toggleUiMode = useUiThemeStore((s) => s.toggle)

  const { user, loading: authLoading, recovery, clearRecovery } = useAuth()
  const { notice: pendingNotice, dismissNotice } = usePendingScoreSubmit(user)
  const { inviteNotice, dismissInviteNotice } = usePendingInvite(user)
  // Đọc MỘT LẦN lúc mount: hàm này dọn luôn URL nên gọi trong render sẽ mất thông báo
  // ở lần render thứ hai.
  const [authError, setAuthError] = useState<string | null>(readAuthErrorFromUrl)

  /** Tên trong phòng đua: tên tài khoản nếu đã đăng nhập, không thì tên khách. */
  const guestNameRef = useRef(guestName())
  const raceName = user?.displayName ?? guestNameRef.current


  const results = useHistoryStore((s) => s.results)
  const addResult = useHistoryStore((s) => s.addResult)
  const markStarted = useHistoryStore((s) => s.markStarted)
  const xp = useHistoryStore((s) => s.progress.xp)
  const lastAward = useHistoryStore((s) => s.lastAward)
  const progress = useHistoryStore((s) => s.progress)

  /*
    Đồng hồ tính bằng mili giây, KHÔNG làm tròn giây. Trước đây làm tròn nên lượt 30s thật
    ra kết thúc ở 29,5s — nửa giây cuối của ai cũng bị cắt, và điểm trình duyệt hiện lệch
    với điểm server tính lại từ bản ghi phím.
  */
  const remainingMs = untimed ? Number.POSITIVE_INFINITY : Math.max(0, timeLimit * 1000 - stats.elapsedMs)
  const remaining = Math.ceil(remainingMs / 1000)
  const sessionOver = status === 'finished' || (status === 'typing' && remainingMs === 0)
  const displayStats = frozenStats ?? stats

  /**
   * `done` dùng `sessionOver` (gõ xong HOẶC hết giờ), không dùng riêng `status ===
   * 'finished'`: ai hết giờ giữa bài mà không báo "đã dừng" thì vạch của họ đứng im ở
   * phần trăm dở dang và cả phòng tưởng họ vẫn đang gõ.
   */
  const raceProgress = {
    percent: snippet.code.length === 0 ? 0 : (cursor / snippet.code.length) * 100,
    wpm: displayStats.wpm,
    done: sessionOver,
    completed: status === 'finished',
  }

  const { racers, connected: raceConnected, myKey } = useRace(race, raceName, raceProgress)
  const sessionTopMistakes = Object.entries(mistakeCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
  /** Phím của lượt vừa xong đủ điều kiện làm bài "practice these keys". */
  const weakKeys = drillableChars(mistakeCounts)

  /**
   * Một cửa duy nhất để rút bài, dùng cho cả 4 chỗ (đổi ngôn ngữ, đổi mốc, bài kế,
   * bấm logo). Trước đây mỗi chỗ gọi `getRandomSnippet` riêng nên thêm chế độ chọn bài
   * mới là phải sửa 4 nơi và rất dễ bỏ sót một nơi.
   */
  const drawSnippet = (lang: SnippetLanguage, tl: number) =>
    noTimer ? buildUntimed(lang, untimedWords) : getRandomSnippet(lang, snippet.id, tl)

  const pickNext = (lang: SnippetLanguage) => {
    setLanguage(lang)

    // Đang đua thì đổi ngôn ngữ chỉ đổi cách tô màu. Đổi bài là mỗi người gõ một thứ
    // khác nhau và cuộc đua vô nghĩa.
    if (race) return

    // Đang luyện ký hiệu thì đổi ngôn ngữ là luyện cụm ký hiệu của ngôn ngữ mới.
    if (drill) {
      setSnippet(buildDrill(drill, lang, timeLimit))
      return
    }

    // Đang gõ code của mình thì đổi ngôn ngữ chỉ là đổi cách tô màu — giữ nguyên code,
    // không rút bài mới khiến người dùng mất đoạn đang luyện.
    setSnippet(customOn ? buildCustomSnippet(customCode, lang) : drawSnippet(lang, timeLimit))
  }

  /** Vào bài luyện. Thoát code tự dán: mỗi lúc chỉ luyện một loại bài. */
  const startDrill = (spec: DrillSpec) => {
    exitCustom()
    setChallenge(null)
    setDrill(spec)
    setSnippet(buildDrill(spec, language, timeLimit))
    containerRef.current?.focus()
  }

  /** Về kho bài. */
  const leaveDrill = () => {
    setDrill(null)
    setSnippet(drawSnippet(language, timeLimit))
    containerRef.current?.focus()
  }

  /**
   * Tạo phòng đua từ bài đang mở và copy link.
   *
   * Cố ý dùng ĐÚNG bài đang mở chứ không rút bài mới: người tạo phòng đã thấy bài, biết
   * mình mời người khác gõ cái gì.
   */
  const startRace = async () => {
    // Người được mời chỉ nhận id bài, nên bài phải có trong kho. Đang gõ bài luyện hay
    // code tự dán thì đua bằng một bài kho mới — không thì cả phòng mở link ra là trượt.
    const raceSnippet = getSnippetById(snippet.id) ?? getRandomSnippet(language, undefined, timeLimit)
    const room = { roomId: newRoomId(), language: raceSnippet.language, timeLimit, snippetId: raceSnippet.id }
    const url = buildRaceUrl(room)

    setRace(room)
    setChallenge(null)
    exitCustom()
    setDrill(null)
    if (raceSnippet !== snippet) setSnippet(raceSnippet)
    setFrozenStats(null)
    recordedRef.current = false
    reset()
    // Ghi hash để F5 vẫn ở trong phòng, và để copy từ thanh địa chỉ cũng đúng link.
    window.history.replaceState(null, '', url.slice(url.indexOf('#')))

    try {
      await navigator.clipboard.writeText(url)
      setLinkCopied(true)
      window.setTimeout(() => setLinkCopied(false), 2500)
    } catch {
      window.prompt(t.challengeCopyFailed, url)
    }
  }

  /** Rời phòng: về bài mới bình thường. */
  const leaveRace = () => {
    setRace(null)
    clearRaceHash()
    setFrozenStats(null)
    recordedRef.current = false
    setSnippet(drawSnippet(language, timeLimit))
  }

  /** Bật chế độ gõ code của mình với đoạn code vừa dán. */
  const startCustom = (code: string, detected?: SnippetLanguage) => {
    // Code tải từ link GitHub mang theo ngôn ngữ đoán từ đuôi file: tô màu theo đúng nó,
    // đừng tô file Rust bằng luật JavaScript chỉ vì người dùng đang chọn JS.
    const lang = detected ?? language
    if (lang !== language) setLanguage(lang)
    setDrill(null)
    setCustomCode(code)
    setSnippet(buildCustomSnippet(code, lang))
    setCustomDialogOpen(false)
    setChallenge(null)
    setFrozenStats(null)
    recordedRef.current = false
  }

  /** Về kho bài. Giữ lại code đã dán để lần sau không phải dán lại. */
  const leaveCustom = () => {
    exitCustom()
    setSnippet(drawSnippet(language, timeLimit))
    setFrozenStats(null)
    recordedRef.current = false
  }

  /**
   * Đổi mốc thời gian là phải đổi luôn bài, vì mỗi mốc rút từ một rổ độ dài khác nhau:
   * giữ bài 1 dòng ở mốc 60s thì gõ 8 giây đã xong lượt, còn giữ bài 13 dòng ở mốc 15s
   * thì không ai gõ kịp.
   */
  const chooseTimeLimit = (tl: number) => {
    setTimeLimit(tl)
    setNoTimer(false)
    // Bài luyện sinh lại theo độ dài của mốc mới.
    if (drill) {
      setSnippet(buildDrill(drill, language, tl))
      return
    }
    // Code của mình không có rổ theo độ dài, nên đổi mốc chỉ là đổi đồng hồ.
    if (customOn) restartSame()
    // Gọi thẳng, không qua `drawSnippet`: `noTimer` của lần vẽ này vẫn là giá trị cũ.
    else setSnippet(getRandomSnippet(language, snippet.id, tl))
  }

  /** Bật no timer, hoặc đổi độ dài khi đang bật. Bỏ lời thách đấu: nó tính giờ. */
  const chooseUntimed = (words: number) => {
    setNoTimer(true)
    setUntimedWords(words)
    setChallenge(null)
    // Code của mình và bài luyện giữ nguyên nội dung, chỉ bỏ đồng hồ.
    if (customOn || drill) {
      restartSame()
      return
    }
    setSnippet(buildUntimed(language, words))
  }

  /**
   * Copy link mở đúng bài này, đúng mốc này, kèm điểm vừa đạt làm mốc cần vượt.
   * `navigator.clipboard` chỉ chạy trên https hoặc localhost — chỗ khác thì báo lỗi
   * chứ không im lặng, để người dùng biết mà copy tay.
   */
  const copyChallengeLink = async () => {
    const url = buildChallengeUrl({
      language: snippet.language,
      timeLimit,
      snippetId: snippet.id,
      target: displayStats.wpm,
    })

    try {
      await navigator.clipboard.writeText(url)
      setLinkCopied(true)
      window.setTimeout(() => setLinkCopied(false), 2500)
    } catch {
      window.prompt(t.challengeCopyFailed, url)
    }
  }

  /**
   * Share kết quả ra ngoài app. Ưu tiên Web Share API (mở share sheet của hệ điều
   * hành) vì đó là nơi share thật sự xảy ra trên mobile; máy tính không có
   * `navigator.share` thì copy sẵn text+link vào clipboard.
   * Code tự dán không có link thách đấu hợp lệ (người nhận không có code của bạn),
   * nên share về trang chủ thay vì một link mở ra là trượt.
   */
  const shareResult = async () => {
    const url = offLibrary
      ? window.location.origin
      : buildChallengeUrl({
          language: snippet.language,
          timeLimit,
          snippetId: snippet.id,
          target: displayStats.wpm,
        })
    const text = t.shareResultText
      .replace('{wpm}', String(displayStats.wpm))
      .replace('{language}', strictMode ? `${snippet.language} ${t.shareStrictSuffix}` : snippet.language)

    if (navigator.share) {
      try {
        await navigator.share({ text, url })
      } catch {
        // Người dùng bấm huỷ share sheet — không phải lỗi, không cần fallback.
      }
      return
    }

    try {
      await navigator.clipboard.writeText(`${text} ${url}`)
      setShareCopied(true)
      window.setTimeout(() => setShareCopied(false), 2500)
    } catch {
      window.prompt(t.challengeCopyFailed, `${text} ${url}`)
    }
  }

  /** Gõ lại đúng bài đang mở. */
  const restartSame = () => {
    reset()
    setFrozenStats(null)
    recordedRef.current = false
    containerRef.current?.focus()
  }

  /**
   * Bật/tắt Strict mode. Gõ lại bài từ đầu: đổi luật giữa lượt thì accuracy nửa tính
   * kiểu này nửa tính kiểu kia, con số ra không còn nghĩa gì.
   */
  const toggleStrict = () => {
    // Chỉ báo khi lượt đang gõ dở bị bỏ: bài tự về đầu mà không nói gì thì người dùng
    // tưởng app lỗi. Chưa gõ chữ nào hoặc đang ở màn kết quả thì chẳng mất gì để báo.
    if (status === 'typing' && !sessionOver) {
      window.clearTimeout(strictNoticeTimerRef.current)
      setStrictNotice(strictMode ? 'off' : 'on')
      strictNoticeTimerRef.current = window.setTimeout(() => setStrictNotice(null), 2500)
    }
    setStrictMode(!strictMode)
    restartSame()
  }

  /**
   * Sang bài mới cùng ngôn ngữ. Bỏ luôn lời thách đấu vì đã sang bài khác.
   *
   * Ở chế độ code của mình chỉ có ĐÚNG MỘT bài, nên "next" = gõ lại chính nó. Cố ý
   * không tự thoát về kho: thoát phải là hành động người dùng chủ động bấm, không thì
   * gõ xong nhấn Enter là mất đoạn code đang luyện mà không hiểu vì sao.
   */
  const goNext = () => {
    // Đua và code-của-mình đều chỉ có ĐÚNG MỘT bài, nên "next" = gõ lại chính nó. Rời
    // phòng phải là hành động chủ động bấm, không thì nhấn Enter là tự thoát cuộc đua.
    if (customOn || race) {
      restartSame()
      return
    }

    setChallenge(null)
    pickNext(language)
    containerRef.current?.focus()
  }

  // Bấm logo = về màn gõ code với bài mới, xoá kết quả đang hiện (không xoá lịch sử/cài đặt).
  const goHome = () => {
    setMode('code')
    reset()
    setFrozenStats(null)
    recordedRef.current = false
    // Logo = về kho bài: thoát bài luyện. Code tự dán thì giữ, như trước giờ.
    if (drill) {
      leaveDrill()
      return
    }
    // Đang luyện code của mình thì giữ nguyên — bấm logo chỉ là làm mới lượt gõ, không
    // phải bỏ đoạn code người dùng vừa dán vào.
    if (!customOn) setSnippet(drawSnippet(language, timeLimit))
    containerRef.current?.focus()
  }

  useEffect(() => {
    document.documentElement.classList.toggle('dark', uiMode === 'dark')
  }, [uiMode])

  /**
   * Nhận lời thách đấu: ép ngôn ngữ + mốc thời gian cho khớp, nạp đúng bài, rồi DỌN
   * HASH — không dọn thì reload hay bấm "next snippet" xong tải lại là quay về bài cũ,
   * trông như app kẹt ở một bài.
   */
  const applyChallenge = (next: Challenge) => {
    const target = getSnippetById(next.snippetId)
    if (!target) return

    setChallenge(next)
    setSnippet(target)
    setLanguage(next.language)
    setTimeLimit(next.timeLimit)
    setFrozenStats(null)
    recordedRef.current = false
    clearChallengeUrl()
  }

  useEffect(() => {
    if (challenge) applyChallenge(challenge)

    /**
     * Người đang mở sẵn app mà bấm link thách đấu thì trình duyệt CHỈ đổi hash, không
     * tải lại trang — đọc lúc mount thôi là không bao giờ thấy lời thách đó.
     */
    const onHashChange = () => {
      const next = readChallengeFromHash()
      if (next) applyChallenge(next)
    }

    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
    // Chỉ gắn một lần; `applyChallenge` chỉ dùng setter nên không cần vào deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Focus lại khung gõ khi nó VỪA hiện ra. Gọi focus() ngay trong hàm reset không
  // ăn: lúc bấm "reset" từ bảng kết quả, khung gõ chưa mount nên ref còn null.
  useEffect(() => {
    if (mode === 'code' && !sessionOver) containerRef.current?.focus()
  }, [mode, sessionOver])

  // Ghi lại mốc đã sửa, không thì localStorage giữ mãi giá trị mồ côi.
  useEffect(() => {
    if (timeLimit !== storedTimeLimit) setTimeLimit(timeLimit)
  }, [timeLimit, storedTimeLimit, setTimeLimit])

  /**
   * Vào phòng bằng link thì mốc thời gian, ngôn ngữ VÀ BÀI phải theo phòng, không theo
   * cài đặt cũ của người nhận — cả phòng chạy khác đồng hồ hoặc khác bài thì không so
   * được với nhau.
   */
  useEffect(() => {
    if (!race) return

    setTimeLimit(race.timeLimit)
    setLanguage(race.language)

    const target = getSnippetById(race.snippetId)
    if (target) setSnippet(target)
  }, [race, setTimeLimit, setLanguage])

  /**
   * Bắt link đua mở khi đang Ở TRÊN site: cùng origin chỉ khác hash thì trình duyệt
   * KHÔNG tải lại trang, nên đọc hash một lần lúc mount là bỏ sót — người nhận dán link
   * vào tab đang mở sẽ thấy hash đổi mà app không vào phòng.
   */
  useEffect(() => {
    const onHashChange = () => {
      const room = readRaceFromHash()
      if (room && getSnippetById(room.snippetId)) {
        setRace(room)
        setFrozenStats(null)
        recordedRef.current = false
        return
      }

      // Link thách đấu cũng bị bỏ sót vì cùng lý do: dán vào tab đang mở thì chỉ hash
      // đổi, app không tải lại nên lời thách không bao giờ được áp dụng.
      const found = readChallengeFromHash()
      const target = found && getSnippetById(found.snippetId)
      if (found && target) {
        setChallenge(found)
        setRace(null)
        setTimeLimit(found.timeLimit)
        setLanguage(found.language)
        setSnippet(target)
        setFrozenStats(null)
        recordedRef.current = false
      }
    }

    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [setTimeLimit, setLanguage])

  // Vào phòng đua hay nhận lời thách đấu là gõ bài trong kho: thoát bài luyện.
  useEffect(() => {
    if (race || challenge) setDrill(null)
  }, [race, challenge])

  useEffect(() => {
    recordedRef.current = false
    setFrozenStats(null)
    // Lượt mới bắt đầu lại từ bài này; các bài nối thêm của lượt trước không còn tính.
    containerRef.current?.focus()
  }, [snippet, timeLimit])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => setCapsLockOn(e.getModifierState('CapsLock'))
    window.addEventListener('keydown', handler)
    window.addEventListener('keyup', handler)
    return () => {
      window.removeEventListener('keydown', handler)
      window.removeEventListener('keyup', handler)
    }
  }, [])

  // Phím tắt để không phải rời tay khỏi bàn phím giữa các lượt gõ.
  // Chỉ bắt khi KHÔNG đang gõ dở: Esc lúc đang gõ (làm lại), còn Enter/Tab chỉ
  // hoạt động sau khi xong — lúc đó engine đã ngừng nhận input nên không tranh phím.
  useEffect(() => {
    if (mode !== 'code') return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return

      // Có hộp thoại/menu đang mở thì phím thuộc về nó. Không chặn ở đây thì Escape
      // đóng hộp thoại đăng nhập (hay menu tài khoản) sẽ ĐỒNG THỜI reset bài, xoá mất
      // màn Kết quả — cả hai đều nghe trên window nên không thể trông vào thứ tự listener.
      if (document.querySelector('[role="dialog"][aria-modal="true"], [role="menu"]')) return

      // Đang gõ trong ô input (vd ô email ở màn đăng nhập) thì không can thiệp.
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return

      if (e.key === 'Escape') {
        e.preventDefault()
        restartSame()
        return
      }

      if (!sessionOver) return

      if (e.key === 'Enter') {
        e.preventDefault()
        goNext()
      } else if (e.key === 'Tab') {
        e.preventDefault()
        restartSame()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
    /*
      CỐ Ý bỏ `goNext` và `restartSame` khỏi mảng phụ thuộc.

      Hai hàm này tạo lại ở mỗi lần vẽ, nên đưa vào là gỡ và gắn lại trình nghe phím sau
      MỖI ký tự gõ — vừa phí vừa có nguy cơ mất phím ngay lúc đang chuyển. Chúng chỉ đọc
      state qua closure của lần vẽ hiện tại, mà effect này đã chạy lại theo `sessionOver`
      và `snippet.id` rồi, nên closure không bao giờ cũ ở thời điểm người dùng bấm.
    */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, sessionOver, language, snippet.id])

  // Đếm "tests started" theo lần CHUYỂN sang trạng thái đang gõ, không phải theo
  // snippet/timeLimit — reset rồi gõ lại cùng một bài vẫn là một lần thử mới.
  const prevStatusRef = useRef(status)
  useEffect(() => {
    if (prevStatusRef.current !== 'typing' && status === 'typing') markStarted()
    prevStatusRef.current = status
  }, [status, markStarted])

  useEffect(() => {
    if (sessionOver && !recordedRef.current) {
      recordedRef.current = true
      setFrozenStats(stats)
      addResult({
        id: `${Date.now()}`,
        date: new Date().toISOString(),
        language: snippet.language,
        wpm: stats.wpm,
        cpm: stats.cpm,
        accuracy: stats.accuracy,
        mistakeCounts,
        timeLimit: untimed ? undefined : timeLimit,
        // Gõ xong sớm thì thời lượng thật ngắn hơn mốc đã chọn.
        durationSeconds: untimed
          ? Math.max(1, Math.round(stats.elapsedMs / 1000))
          : Math.min(Math.round(stats.elapsedMs / 1000), timeLimit),
        rawWpm: stats.rawWpm,
        consistency: stats.consistency,
        // 'finished' = gõ hết bài; hết giờ thì `status` vẫn là 'typing'.
        completed: status === 'finished',
        custom: customOn,
        strict: strictMode,
        drill: drill?.kind,
        untimed,
      })

      /**
       * Đẩy XP lên tài khoản nếu đang đăng nhập. Đọc `lastAward` từ store SAU khi
       * `addResult` chạy — `addResult` là hàm đồng bộ của zustand nên `getState()` ngay
       * sau đó đã thấy giá trị mới, không cần chờ React render lại.
       *
       * Không `await`, không báo lỗi: XP ở máy đã cộng xong rồi, phần đồng bộ hỏng thì
       * lần sau cộng tiếp — không đáng để chặn luồng gõ.
       */
      if (user) {
        const earned = useHistoryStore.getState().lastAward?.breakdown.total ?? 0
        if (earned > 0) void pushXp(earned)
      }

      /*
        Tự gửi điểm lên bảng xếp hạng khi đã đăng nhập.

        Trước đây phải bấm "submit score" sau MỖI lượt. Số liệu cho thấy người ta không
        bấm: tuần 22–29/10 có 188 khách và vài lượt đăng nhập Google, nhưng 9 ngày không
        có ai mới lên bảng. Đăng nhập rồi mà điểm không đi đâu cả thì đăng nhập để làm gì.

        Gửi ở ĐÂY, không phải trong SubmitScore: chỗ này đã chạy đúng một lần mỗi lượt
        (`recordedRef`), nên không bao giờ gửi trùng — kể cả khi màn kết quả vẽ lại. Bảng
        xếp hạng gộp sẵn mỗi người một dòng điểm cao nhất, nên gửi mọi lượt không làm bảng
        rối, chỉ làm "this week"/"today" phản ánh đúng người đang chơi.

        Code tự dán KHÔNG gửi — cùng lý do với nhánh `customOn` ở màn kết quả.
      */
      // Đóng gói lượt gõ kèm bản ghi phím: server chấm lại từ đây, cả khi gửi tự động lẫn
      // khi người dùng bấm gửi tay hay đăng nhập xong mới gửi.
      const run: RunSubmission = {
        snippetId: snippet.id,
        language: snippet.language,
        timeLimit,
        strict: strictMode,
        runId: newRunId(),
        actions: getActions(),
      }
      setLastRun(run)

      if (user && !offLibrary && isLeaderboardEnabled && isScoreEligible(stats.wpm, stats.accuracy)) {
        const token = ++submitTokenRef.current
        setAutoSubmit('sending')
        setAutoSubmitError(null)
        void submitScore({ user, run, stats }).then(({ error }) => {
          if (token !== submitTokenRef.current) return
          setAutoSubmit(error ? 'failed' : 'done')
          setAutoSubmitError(error)
        })
      }
    }

    // Lượt mới bắt đầu: xoá trạng thái gửi của lượt trước, và vô hiệu kết quả còn đang về.
    if (!sessionOver) {
      submitTokenRef.current += 1
      setAutoSubmit('idle')
      setAutoSubmitError(null)
      setLastRun(null)
    }
    /*
      CỐ Ý chỉ phụ thuộc `sessionOver`.

      Effect này GHI LẠI kết quả đúng một lần khi lượt gõ kết thúc. Đưa `stats` vào mảng
      phụ thuộc là chạy lại mỗi lần chỉ số nhúc nhích — tức mỗi 250ms trong lúc gõ — và
      ghi trùng hàng chục bản ghi cho một lượt. `recordedRef` chặn được lần thứ hai,
      nhưng dựa vào một cái chốt để bù cho mảng phụ thuộc sai thì mong manh.

      Các giá trị đọc trong đây đều là ẢNH CHỤP tại đúng thời điểm kết thúc, và đó chính
      là thứ cần ghi.
    */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionOver])

  return (
    <div className="min-h-screen bg-page text-zinc-900 dark:text-zinc-100 flex flex-col">
      <header className="flex flex-col gap-2 px-4 sm:px-6 py-3 border-b bg-zinc-50 dark:bg-transparent border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center justify-between flex-wrap gap-y-2">
          <Logo size="sm" onClick={goHome} title={t.homeTooltip} />

          <div className="flex items-center flex-wrap justify-end gap-2">
            <LevelBadge xp={xp} onClick={() => setProgressOpen(true)} t={t} />

            <div className="flex gap-2">
              {(['code', 'shortcuts', 'chess', 'leaderboard'] as const)
                .filter((m) => m !== 'chess' || CHESS_ENABLED)
                .map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={mode === m ? TAB_BTN_ACTIVE : TAB_BTN}
                >
                  {m === 'code'
                    ? t.modeCode
                    : m === 'shortcuts'
                      ? t.modeShortcuts
                      : m === 'chess'
                        ? t.modeChess
                        : t.modeLeaderboard}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleUiMode}
              title={uiMode === 'dark' ? t.switchToLight : t.switchToDark}
              aria-label={uiMode === 'dark' ? t.switchToLight : t.switchToDark}
              className="p-1.5 rounded border cursor-pointer transition-colors duration-150 dark:bg-zinc-900 border-zinc-300 dark:border-transparent text-zinc-500 dark:text-zinc-400 hover:border-zinc-400 dark:hover:border-zinc-500"
            >
              {uiMode === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={toggleSound}
              title={soundEnabled ? t.muteSounds : t.unmuteSounds}
              aria-label={soundEnabled ? t.muteSounds : t.unmuteSounds}
              className={`p-1.5 rounded border cursor-pointer transition-colors duration-150 ${
                soundEnabled
                  ? 'border-orange-500 dark:border-orange-400 text-orange-500 dark:text-orange-400'
                  : 'dark:bg-zinc-900 border-zinc-300 dark:border-transparent text-zinc-500 dark:text-zinc-400 hover:border-zinc-400 dark:hover:border-zinc-500'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {/* Báo lỗi phải dùng được KHI CHƯA đăng nhập: phần lớn lỗi xảy ra đúng lúc
                người ta chưa kịp tạo tài khoản, mà đó lại là lúc cần nghe nhất. */}
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              title={t.reportTitle}
              aria-label={t.reportTitle}
              className="p-1.5 rounded border cursor-pointer transition-colors duration-150 dark:bg-zinc-900 border-zinc-300 dark:border-transparent text-zinc-500 dark:text-zinc-400 hover:border-orange-500 dark:hover:border-orange-400 hover:text-orange-500 dark:hover:text-orange-400"
            >
              <Bug className="w-4 h-4" />
            </button>

            <AuthButton
              user={user}
              loading={authLoading}
              languages={LANGUAGES}
              timeLimits={TIME_LIMITS}
              t={t}
            />
          </div>
        </div>

        {mode === 'code' && (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <div className="flex flex-wrap justify-center gap-2">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => pickNext(lang)}
                  /* Nạp grammar ngay khi con trỏ vừa chạm vào nút: khoảng cách giữa lúc
                     rê chuột và lúc bấm thường đủ để tải xong, nên cú bấm không phải chờ
                     đổi màu. `onFocus` để người dùng bàn phím cũng được lợi. */
                  onMouseEnter={() => prefetchLanguage(SHIKI_LANG[lang])}
                  onFocus={() => prefetchLanguage(SHIKI_LANG[lang])}
                  className={lang === language ? TAB_BTN_ACTIVE : TAB_BTN}
                >
                  {lang}
                </button>
              ))}
            </div>

            <div className="hidden sm:block w-px h-6 bg-zinc-300 dark:bg-zinc-700" />

            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as (typeof CODE_THEMES)[number])}
              className="px-2 py-1 text-sm rounded border border-zinc-300 dark:border-transparent bg-white dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 hover:border-zinc-400 dark:hover:border-zinc-500"
            >
              {CODE_THEMES.map((ct) => (
                <option key={ct} value={ct}>
                  {THEME_LABELS[ct]}
                </option>
              ))}
            </select>

            <div className="hidden sm:block w-px h-6 bg-zinc-300 dark:bg-zinc-700" />

            <div className="flex flex-wrap justify-center gap-2">
              {TIME_LIMITS.map((tl) => (
                <button
                  key={tl}
                  type="button"
                  onClick={() => chooseTimeLimit(tl)}
                  className={!untimed && timeLimit === tl ? TAB_BTN_ACTIVE : TAB_BTN}
                >
                  {tl}s
                </button>
              ))}
              {/* Ẩn khi đang đua: cả phòng chạy chung một đồng hồ. */}
              {!race && (
                <button
                  type="button"
                  onClick={() => chooseUntimed(untimedWords)}
                  title={t.noTimerTitle}
                  aria-pressed={untimed}
                  className={untimed ? TAB_BTN_ACTIVE : TAB_BTN}
                >
                  {t.noTimer}
                </button>
              )}
            </div>

            {/* Độ dài chỉ có nghĩa với bài rút từ kho; code tự dán và bài luyện có độ dài riêng. */}
            {untimed && !customOn && !drill && (
              <div className="flex flex-wrap justify-center gap-2" data-testid="untimed-lengths">
                {UNTIMED_LENGTHS.map((words) => (
                  <button
                    key={words}
                    type="button"
                    onClick={() => chooseUntimed(words)}
                    aria-pressed={untimedWords === words}
                    className={untimedWords === words ? TAB_BTN_ACTIVE : TAB_BTN}
                  >
                    {words === 0 ? t.untimedOneSnippet : t.untimedWords.replace('{n}', String(words))}
                  </button>
                ))}
              </div>
            )}

            <div className="hidden sm:block w-px h-6 bg-zinc-300 dark:bg-zinc-700" />

            <button
              type="button"
              onClick={() => setCustomDialogOpen(true)}
              title={customOn ? t.customCodeEdit : t.customCodeTitle}
              className={`${customOn ? TAB_BTN_ACTIVE : TAB_BTN} flex items-center gap-1.5`}
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              {t.customCode}
            </button>

            {/* Ẩn khi đang đua: cả phòng phải gõ đúng một bài trong kho. */}
            {!race && (
              <button
                type="button"
                onClick={() => (drill?.kind === 'symbols' ? leaveDrill() : startDrill({ kind: 'symbols' }))}
                title={t.symbolDrillTitle}
                aria-pressed={drill?.kind === 'symbols'}
                className={`${drill?.kind === 'symbols' ? TAB_BTN_ACTIVE : TAB_BTN} flex items-center gap-1.5`}
              >
                <Braces className="w-3.5 h-3.5" />
                {t.symbolDrill}
              </button>
            )}

            <button
              type="button"
              onClick={toggleStrict}
              title={t.strictModeHint}
              aria-pressed={strictMode}
              className={`${strictMode ? TAB_BTN_ACTIVE : TAB_BTN} flex items-center gap-1.5`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {t.strictMode}
            </button>

            {/* Đang trong phòng thì nút đổi thành "rời phòng": tạo phòng mới trong khi
                đang đua sẽ bỏ rơi những người đang ở phòng cũ mà họ không biết. */}
            <button
              type="button"
              onClick={race ? leaveRace : startRace}
              className={`${race ? TAB_BTN_ACTIVE : TAB_BTN} flex items-center gap-1.5`}
            >
              <Users className="w-3.5 h-3.5" />
              {race ? t.raceLeave : linkCopied ? t.raceCopied : t.raceStart}
            </button>
          </div>
        )}

        {mode === 'code' && customOn && (
          <div className="flex items-center justify-center gap-3 font-mono text-xs">
            <span className="px-2 py-0.5 rounded bg-orange-500/15 text-orange-600 dark:text-orange-400">
              {t.customCodeActive}
            </span>
            <button
              type="button"
              onClick={leaveCustom}
              className="cursor-pointer text-zinc-500 dark:text-zinc-400 hover:text-orange-500 transition-colors duration-150"
            >
              {t.customCodeExit}
            </button>
          </div>
        )}

        {mode === 'code' && drill && (
          <div className="flex items-center justify-center gap-3 font-mono text-xs">
            <span className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-orange-500/15 text-orange-600 dark:text-orange-400">
              {drill.kind === 'symbols' ? (
                t.symbolDrillActive
              ) : (
                <>
                  {t.weakDrillActive}
                  {drill.chars.map((ch) => (
                    <kbd key={ch} className="px-1 rounded border border-orange-500/40">
                      {ch}
                    </kbd>
                  ))}
                </>
              )}
            </span>
            <button
              type="button"
              onClick={leaveDrill}
              className="cursor-pointer text-zinc-500 dark:text-zinc-400 hover:text-orange-500 transition-colors duration-150"
            >
              {t.drillExit}
            </button>
          </div>
        )}

      </header>

      {/* Luôn chiếm sẵn chiều cao dù chưa bật Caps Lock: nếu chỉ render khi bật thì
          banner sẽ đẩy layout (nhảy khung), còn nếu dùng `fixed` với toạ độ cứng thì
          lại đè lên đồng hồ mỗi khi layout đổi. */}
      {/* Hàng này luôn chiếm sẵn chiều cao dù chưa bật Caps Lock, để lúc bật/tắt không
          đẩy khung gõ nhảy lên xuống. `items-end` đẩy badge xuống sát đáy hàng cho
          tách khỏi header. */}
      <div className="h-16 flex items-end justify-center shrink-0">
        {capsLockOn && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded border border-yellow-500/50 bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 text-sm font-mono animate-fade-in">
            <TriangleAlert className="w-4 h-4" />
            {t.capsLockWarning}
          </div>
        )}
      </div>

      <main
        key={mode}
        className="flex-1 flex flex-col items-center justify-center gap-6 px-6 pb-6 animate-fade-in-up"
      >
      {mode === 'code' && (
        <>
          {/* Đặt TRƯỚC vùng gõ: người vào bằng điện thoại phải đọc được lý do ngay, trước
              khi họ chạm vào code và thấy không có gì xảy ra. */}
          <NoKeyboardNotice t={t} />

          {/* Vạch đua nằm NGOÀI khối `!sessionOver`: gõ xong rồi vẫn phải thấy người
              khác chạy tới đâu, không thì về đích trước là mất luôn cuộc đua. */}
          {race && (
            <RaceLanes racers={racers} myKey={myKey} connected={raceConnected} t={t} />
          )}

          {!sessionOver && (
            <>
              <div
                className={`font-mono text-2xl font-bold tabular-nums transition-colors duration-300 ${untimed ? 'sticky top-2 z-10 px-4 py-1 rounded-lg bg-white/90 dark:bg-zinc-900/90 text-orange-500 dark:text-orange-400' : countdownColor(remaining)}`}
                data-testid="clock"
              >
                {untimed
                  ? t.untimedProgress
                      .replace('{done}', String(Math.floor(cursor / CHARS_PER_WORD)))
                      .replace('{total}', String(wordCount(snippet.code.length)))
                  : formatTime(remaining)}
              </div>

              {/* Nói thẳng luật đang áp dụng, ngay chỗ đang nhìn: lời giải thích trong
                  tooltip của nút không ai thấy trên điện thoại. */}
              {strictMode && (
                <div className="flex items-center gap-1.5 font-mono text-xs text-orange-600 dark:text-orange-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {t.strictModeActive}
                </div>
              )}

              {challenge && (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded border border-orange-500/50 bg-orange-500/10 text-orange-600 dark:text-orange-400 text-sm font-mono animate-fade-in">
                  <Swords className="w-4 h-4" />
                  {t.challengeBanner} <span className="font-bold">{challenge.target} wpm</span>
                </div>
              )}

              {/* Chừa sẵn chỗ cho bài cao nhất (4 dòng × 28px + padding) rồi canh giữa
                  khung trong đó: khung ôm sát nội dung nên bài 1 dòng và bài 4 dòng cao
                  khác nhau, không chừa chỗ thì mỗi lần đổi bài là cả trang nhảy. Vùng
                  chừa này vô hình vì nền khung code trùng nền trang. */}
              <div className="min-h-[144px] flex items-center justify-center">
              <CodeEditorDisplay
                key={snippet.id}
                ref={containerRef}
                code={snippet.code}
                language={SHIKI_LANG[snippet.language]}
                theme={theme}
                uiMode={uiMode}
                charStatuses={charStatuses}
                cursor={cursor}
                topInset={untimed ? 60 : 0}
                onKeyDown={handleKeyDown}
                onTypeChar={typeChar}
                onEnter={typeEnter}
                onBackspace={backspace}
              />
              </div>

              <div className="flex gap-6 font-mono text-sm text-zinc-500 dark:text-zinc-400">
                <span>
                  {t.statusLabel}: {status === 'idle' ? t.statusIdle : t.statusTyping}
                </span>
                <span>wpm: {stats.wpm}</span>
                <span>cpm: {stats.cpm}</span>
                <span>accuracy: {stats.accuracy}%</span>
              </div>

              <div className="flex gap-3">
                <button type="button" onClick={restartSame} className={ACTION_BTN}>
                  {t.reset}
                </button>
                <button type="button" onClick={goNext} className={ACTION_BTN}>
                  {t.nextSnippet}
                </button>
              </div>

              <div className="font-mono text-xs text-zinc-400 dark:text-zinc-600">
                <Kbd>Esc</Kbd> {t.hintRestart}
              </div>
            </>
          )}

          {sessionOver && (
            <div className="flex flex-col items-center gap-4 w-full max-w-md rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 px-8 py-6 animate-pop-in">
              <div className="text-xs font-mono text-zinc-500 uppercase tracking-wider">{t.resultTitle}</div>
              <div className="flex items-baseline gap-2 font-mono text-orange-500 dark:text-orange-400">
                <span className="text-6xl font-bold tabular-nums">{displayStats.wpm}</span>
                <span className="text-lg text-zinc-500">wpm</span>
              </div>
              <div className="flex items-center gap-6 font-mono text-sm text-zinc-500 dark:text-zinc-400">
                <span>cpm: {displayStats.cpm}</span>
                <span>accuracy: {displayStats.accuracy}%</span>
                {/* Bật/tắt Strict là gõ lại từ đầu, nên cờ hiện tại luôn khớp lượt vừa xong. */}
                {strictMode && (
                  <span
                    title={t.strictModeHint}
                    className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-orange-500/50 text-xs text-orange-600 dark:text-orange-400"
                  >
                    <ShieldCheck className="w-3 h-3" />
                    {t.strictMode}
                  </span>
                )}
              </div>
              <div className="flex gap-6 font-mono text-sm text-zinc-500 dark:text-zinc-400">
                <span title={t.rawHint}>raw: {displayStats.rawWpm}</span>
                <span title={t.consistencyHint}>consistency: {displayStats.consistency}%</span>
              </div>

              {lastAward && (lastAward.breakdown.total > 0 || lastAward.unlockedNow.length > 0 || lastAward.streakGrew) && (
                <div className="w-full pt-3 border-t border-zinc-300 dark:border-zinc-700">
                  <XpAwardCard award={lastAward} t={t} />
                </div>
              )}

              {challenge && (
                <div
                  className={`flex items-center gap-2 px-3 py-1.5 rounded border font-mono text-sm ${
                    displayStats.wpm > challenge.target
                      ? 'border-green-600/40 bg-green-500/10 text-green-700 dark:text-green-400'
                      : 'border-zinc-300 dark:border-zinc-600 text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  <Swords className="w-4 h-4" />
                  {displayStats.wpm > challenge.target
                    ? t.challengeWon
                    : `${t.challengeLost} ${challenge.target} wpm`}
                </div>
              )}

              <div className="flex flex-wrap justify-center gap-3">
                <button type="button" onClick={restartSame} className={ACTION_BTN_ON_CARD}>
                  {t.reset}
                </button>
                <button type="button" onClick={goNext} className={ACTION_BTN_ON_CARD}>
                  {t.nextSnippet}
                </button>
                {/* Link thách đấu chỉ mang theo ID bài: người nhận không có code của
                    bạn nên mở link ra là trượt. Ẩn hẳn thay vì để họ copy một link hỏng. */}
                {!offLibrary && (
                  <button
                    type="button"
                    onClick={copyChallengeLink}
                    className={`${ACTION_BTN_ON_CARD} flex items-center gap-1.5`}
                  >
                    <Swords className="w-4 h-4" />
                    {linkCopied ? t.challengeCopied : t.challengeFriend}
                  </button>
                )}
                <button
                  type="button"
                  onClick={shareResult}
                  className={`${ACTION_BTN_ON_CARD} flex items-center gap-1.5`}
                >
                  <Share2 className="w-4 h-4" />
                  {shareCopied ? t.shareResultCopied : t.shareResult}
                </button>
              </div>

              <div className="flex gap-4 font-mono text-xs text-zinc-400 dark:text-zinc-500">
                <span>
                  <Kbd>Tab</Kbd> {t.hintRestart}
                </span>
                <span>
                  <Kbd>Enter</Kbd> {t.hintNext}
                </span>
              </div>

              {/* Code tự dán KHÔNG được gửi lên bảng xếp hạng: ai cũng dán được đoạn
                  dễ nhất rồi cày điểm, bảng mất hết ý nghĩa so sánh. */}
              {offLibrary ? (
                <p className="font-mono text-xs text-zinc-400 dark:text-zinc-500 text-center">
                  {customOn ? t.customCodeNoLeaderboard : drill ? t.drillNoLeaderboard : t.untimedNoLeaderboard}
                </p>
              ) : (
              lastRun && (
              <SubmitScore
                user={user}
                run={lastRun}
                wpm={displayStats.wpm}
                cpm={displayStats.cpm}
                rawWpm={displayStats.rawWpm}
                consistency={displayStats.consistency}
                accuracy={displayStats.accuracy}
                autoState={autoSubmit}
                autoError={autoSubmitError}
                t={t}
              />
              )
              )}

              {sessionTopMistakes.length > 0 && (
                <div className="font-mono text-sm text-zinc-500 dark:text-zinc-400">
                  <div className="text-zinc-500 mb-1 text-center">{t.thisRunMistakes}</div>
                  <div className="flex gap-2 flex-wrap justify-center">
                    {sessionTopMistakes.map(([ch, count]) => (
                      <span
                        key={ch}
                        className="px-2 py-0.5 rounded bg-white dark:bg-zinc-900 border border-orange-500/40 dark:border-orange-400/40 text-orange-600 dark:text-orange-400"
                      >
                        {displayChar(ch)} ×{count}
                      </span>
                    ))}
                  </div>
                  {/* Chỉ hiện khi có phím luyện được (sai toàn dấu cách/xuống dòng thì
                      không có dòng nào để luyện), và không hiện khi đang đua. */}
                  {!race && weakKeys.length > 0 && (
                    <div className="flex justify-center mt-2">
                      <button
                        type="button"
                        onClick={() => startDrill({ kind: 'weak', chars: weakKeys })}
                        className={`${ACTION_BTN_ON_CARD} flex items-center gap-1.5`}
                      >
                        <Target className="w-4 h-4" />
                        {t.drillPracticeKeys}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <WpmChart results={results} title={t.wpmChartTitle} attemptLabel={t.attemptLabel} />

        </>
      )}

      {mode === 'shortcuts' && (
        <>
          <div className="flex gap-2">
            {(['vscode', 'vim'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setShortcutSet(s)}
                className={shortcutSet === s ? TAB_BTN_ACTIVE : TAB_BTN}
              >
                {s === 'vscode' ? 'VS Code' : 'Vim'}
              </button>
            ))}
          </div>

          <ShortcutTrainer
            key={shortcutSet}
            shortcuts={shortcutSet === 'vscode' ? vscodeShortcuts : vimShortcuts}
            t={t}
          />
        </>
      )}

      {mode === 'chess' && CHESS_ENABLED && (
        <Suspense
          fallback={<div className="font-mono text-sm text-zinc-500">{t.leaderboardLoading}</div>}
        >
          <ChessMode
            language={language}
            languages={LANGUAGES}
            onSelectLanguage={setLanguage}
            myName={raceName}
            currentUser={user}
            t={t}
          />
        </Suspense>
      )}

      {mode === 'leaderboard' && (
        <Suspense
          fallback={
            <div className="font-mono text-sm text-zinc-500">{t.leaderboardLoading}</div>
          }
        >
          <Leaderboard
            languages={LANGUAGES}
            timeLimits={TIME_LIMITS}
            currentUser={user}
            defaultLanguage={language}
            defaultTimeLimit={timeLimit}
            t={t}
          />
        </Suspense>
      )}
      </main>

      {/*
        Chân trang (`SiteFooter`) đã ẩn theo yêu cầu, 2026-10-07 — giao diện gọn hơn.

        Cái giá, để ai muốn bật lại thì biết vì sao: nó là chỗ DUY NHẤT trong bản trang đã
        render (thứ Google lập chỉ mục) có liên kết tới 14 trang /practice/ và tới GitHub
        (đối chiếu `sameAs` trong schema). Bật lại chỉ cần đặt `<SiteFooter />` vào đây.
      */}

      <ToastStack>
        {strictNotice && (
          <Toast kind="info" dismissLabel={t.dismiss} onDismiss={() => setStrictNotice(null)}>
            {strictNotice === 'on' ? t.strictModeOn : t.strictModeOff}
          </Toast>
        )}

        {/* Đăng nhập lỗi thì Supabase chỉ trả lý do trong URL rồi thôi — không hiện ra
            thì người dùng bấm đăng nhập, quay về, và không hiểu vì sao vẫn chưa vào được. */}
        {authError && (
          <Toast kind="error" dismissLabel={t.dismiss} onDismiss={() => setAuthError(null)}>
            {authError}
          </Toast>
        )}

        {/* Điểm gửi sau khi đăng nhập diễn ra lúc trang vừa tải lại, người dùng không hề
            bấm gì — nên phải nói rõ là đã gửi, đừng để họ tưởng mất điểm. */}
        {pendingNotice && (
          <Toast
            kind={
              pendingNotice.status === 'done'
                ? 'success'
                : pendingNotice.status === 'failed'
                  ? 'error'
                  : 'info'
            }
            dismissLabel={t.dismiss}
            onDismiss={dismissNotice}
          >
            {pendingNotice.status === 'sending' && t.pendingSubmitting}
            {pendingNotice.status === 'done' && (
              <>
                <span className="font-bold">{pendingNotice.wpm} wpm</span> {t.pendingSubmitted}
              </>
            )}
            {pendingNotice.status === 'failed' && t.pendingSubmitFailed}
          </Toast>
        )}

        {/* Cùng lý do pendingNotice ở trên: lời mời được gửi lúc trang vừa tải lại sau
            khi đăng nhập, người dùng không hề bấm gì nên phải nói rõ đã xảy ra. */}
        {inviteNotice && (
          <Toast
            kind={
              inviteNotice === 'done'
                ? 'success'
                : inviteNotice === 'failed'
                  ? 'error'
                  : 'info'
            }
            dismissLabel={t.dismiss}
            onDismiss={dismissInviteNotice}
          >
            {inviteNotice === 'sending' && t.inviteSending}
            {inviteNotice === 'done' && t.inviteAccepted}
            {inviteNotice === 'exists' && t.friendAlreadyLinked}
            {inviteNotice === 'self' && t.inviteSelf}
            {inviteNotice === 'failed' && t.inviteFailed}
          </Toast>
        )}
      </ToastStack>

      {recovery && (
        <Suspense fallback={null}>
          <NewPasswordDialog onDone={clearRecovery} t={t} />
        </Suspense>
      )}

      {progressOpen && (
        <Suspense fallback={null}>
          <ProgressDialog progress={progress} onClose={() => setProgressOpen(false)} t={t} />
        </Suspense>
      )}

      {reportOpen && (
        <Suspense fallback={null}>
          <ReportDialog userId={user?.id ?? null} onClose={() => setReportOpen(false)} t={t} />
        </Suspense>
      )}

      {customDialogOpen && (
        <Suspense fallback={null}>
          <CustomCodeDialog
            initialCode={customCode}
            onSubmit={startCustom}
            onClose={() => setCustomDialogOpen(false)}
            t={t}
          />
        </Suspense>
      )}
    </div>
  )
}

export default App
