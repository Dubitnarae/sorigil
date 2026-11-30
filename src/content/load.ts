// 앱에서 content/ YAML을 읽는다. 빌드 전에 content:check를 통과하므로 여기서 오류가 나면 개발 중 실수다.
import { checkContent, type ContentFiles } from './check.ts'

const raw = import.meta.glob<string>('/content/**/*.yaml', {
  query: '?raw',
  import: 'default',
  eager: true,
})
export const files: ContentFiles = Object.fromEntries(
  Object.entries(raw).map(([path, text]) => [path.replace(/^\/content\//, ''), text]),
)

// 사진 존재는 content:check가 이미 확인했다
const result = checkContent(files, () => true)
if (!result.content) throw new Error(`콘텐츠 오류:\n${result.errors.join('\n')}`)

export const content = result.content

// 콘텐츠 버전: YAML 글자로 만든 짧은 지문(FNV-1a). 내용이 바뀌면 설정 화면의 값이 바뀐다.
let h = 0x811c9dc5
for (const [k, v] of Object.entries(files).sort())
  for (const c of k + v) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193)
export const contentVersion = (h >>> 0).toString(36)
