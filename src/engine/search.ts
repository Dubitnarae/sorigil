// 증상 검색: 띄어쓰기·대소문자 무시, 초성만 치면 초성으로 찾는다(ㅎㅇㄹ → 하울링)
import { getChoseong } from 'es-hangul'

const squash = (s: string) => s.replace(/\s+/g, '').toLowerCase()
const CHOSEONG_ONLY = /^[ㄱ-ㅎ]+$/

export function matches(query: string, words: string[]): boolean {
  const q = squash(query)
  if (!q) return true
  const cho = CHOSEONG_ONLY.test(q)
  return words.some((w) => squash(w).includes(q) || (cho && squash(getChoseong(w)).includes(q)))
}
