import { allSnippets, getRandomSnippet } from '../data/snippets'
import type { Snippet, SnippetLanguage } from '../data/types'

/**
 * Chế độ "no timer": gõ hết bài mới dừng, không có đồng hồ.
 *
 * Độ dài tính bằng TỪ (1 từ = 5 ký tự, cùng thước với wpm). 0 = đúng một snippet.
 */
export const UNTIMED_LENGTHS = [0, 100, 200, 300] as const

export const CHARS_PER_WORD = 5

export function validUntimedLength(words: number): number {
  return (UNTIMED_LENGTHS as readonly number[]).includes(words) ? words : 0
}

/** Số từ của một đoạn code, làm tròn lên để gõ hết bài là đúng 100%. */
export function wordCount(chars: number): number {
  return Math.ceil(chars / CHARS_PER_WORD)
}

let untimedSeq = 0

/**
 * Ghép các snippet TRỌN VẸN cho tới khi đủ số từ. Không cắt ngang code, nên bài có thể
 * dài hơn mốc đã chọn một chút.
 *
 * Mỗi lần gọi ra id mới, không trùng id trong kho: bài này không gửi bảng xếp hạng và
 * không làm link thách đấu được.
 */
export function buildUntimed(language: SnippetLanguage, words: number): Snippet {
  const target = words * CHARS_PER_WORD
  const picked: Snippet[] = []
  let total = 0

  // Kho có hữu hạn bài: chặn số vòng để không bao giờ lặp vô tận.
  const maxDraws = allSnippets().length
  for (let i = 0; i < maxDraws; i += 1) {
    const next = getRandomSnippet(language, picked.at(-1)?.id, 30)
    if (!picked.some((snippet) => snippet.id === next.id)) {
      picked.push(next)
      total += next.code.length + (picked.length > 1 ? 1 : 0)
    }
    if (total >= target) break
  }

  untimedSeq += 1
  return {
    id: `untimed-${words}-${untimedSeq}`,
    language,
    code: picked.map((snippet) => snippet.code).join('\n'),
  }
}
