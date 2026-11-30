// 본문 용어 표시: 글을 '보통 글'과 '용어'로 나눈다. 화면은 용어에 점선 밑줄과 팝업을 붙인다(PLAN.md 3.6).
export type Piece = string | { text: string; term: string }

const letter = /[A-Za-z]/

/**
 * words: 찾을 말 → 용어 사전의 표제어. 같은 용어는 글 하나에서 처음 한 번만 표시한다(밑줄이 너무 많지 않게).
 * 영어 약어(Q, LR 등)는 PEQ 처럼 다른 영어 낱말 안에 든 경우는 건너뛴다(숫자 뒤 300Hz 는 찾는다).
 * 긴 말을 먼저 찾는다(메인 LR 이 LR 보다 먼저). 이미 표시한 긴 말은 통째로 건너뛴다(뮤트 그룹 안의 뮤트를 따로 잡지 않게).
 */
export function splitTerms(text: string, words: Map<string, string>): Piece[] {
  const sorted = [...words.keys()].sort((a, b) => b.length - a.length)
  const used = new Set<string>()
  const out: Piece[] = []
  let plain = ''
  let i = 0
  outer: while (i < text.length) {
    for (const w of sorted) {
      const term = words.get(w)!
      if (!text.startsWith(w, i)) continue
      const before = text[i - 1] ?? ''
      const after = text[i + w.length] ?? ''
      if (
        (letter.test(w[0]) && letter.test(before)) ||
        (letter.test(w.at(-1)!) && letter.test(after))
      )
        continue
      if (used.has(term)) {
        plain += w
        i += w.length
        continue outer
      }
      if (plain) out.push(plain)
      plain = ''
      out.push({ text: w, term })
      used.add(term)
      i += w.length
      continue outer
    }
    plain += text[i++]
  }
  if (plain) out.push(plain)
  return out
}
