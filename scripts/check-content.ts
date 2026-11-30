// npm run content:check — content/ YAML을 검사하고 오류가 있으면 실패(종료 코드 1)한다.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { checkContent, type ContentFiles } from '../src/content/check.ts'

const root = join(import.meta.dirname, '..')
const contentDir = join(root, 'content')

const files: ContentFiles = {}
for (const f of readdirSync(contentDir, { recursive: true, encoding: 'utf8' })) {
  if (/\.ya?ml$/i.test(f)) files[f.replaceAll(sep, '/')] = readFileSync(join(contentDir, f), 'utf8')
}

const { errors } = checkContent(files, (photo) => existsSync(join(root, 'public', photo)))
if (errors.length) {
  console.error(`콘텐츠 검사 실패: 오류 ${errors.length}개\n`)
  for (const e of errors) console.error(`  ✗ ${e}`)
  console.error('\ncontent/ 폴더의 YAML을 고친 뒤 다시 실행하세요.')
  process.exit(1)
}
console.log(`콘텐츠 검사 통과: YAML ${Object.keys(files).length}개`)
