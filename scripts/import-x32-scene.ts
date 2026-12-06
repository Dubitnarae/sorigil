// npm run import:x32 [씬 파일] — X32 씬(.scn)으로 content/channels.yaml 초안을 만든다(PLAN.md 6.3).
// 파일을 주지 않으면 x32/·Scenes/ 폴더에서 가장 최근 .scn 을 쓴다(두 폴더 모두 저장소 제외). 한국어 이름·메모는 그대로 둔다.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { dump, load } from 'js-yaml'
import { channelsSchema } from '../src/content/schema.ts'
import { mergeChannels, parseScene } from '../src/engine/x32scene.ts'

const root = join(import.meta.dirname, '..')
const target = join(root, 'content', 'channels.yaml')

function pickScene(): string {
  if (process.argv[2]) return process.argv[2]
  let names: string[] = []
  for (const dir of ['x32', 'Scenes'].map((d) => join(root, d)))
    try {
      names.push(
        ...readdirSync(dir)
          .filter((f) => f.toLowerCase().endsWith('.scn'))
          .map((f) => join(dir, f)),
      )
    } catch {
      // 폴더가 없으면 건너뛴다
    }
  if (!names.length) {
    console.error('x32/ 나 Scenes/ 폴더에 씬 파일(.scn)이 없어요.')
    console.error(
      'X32에서 USB 메모리로 씬을 내보낸 뒤, 그 .scn 파일을 Scenes/ 폴더에 넣고 다시 실행하세요.',
    )
    process.exit(1)
  }
  const newest = names.map((f) => ({ f, t: statSync(f).mtimeMs })).sort((a, b) => b.t - a.t)[0].f
  if (names.length > 1)
    console.log(`씬 파일이 ${names.length}개라 가장 최근 것을 씁니다: ${newest}`)
  return newest
}

const file = pickScene()
const scene = parseScene(readFileSync(file, 'utf8'))
if (!scene.length) {
  console.error(
    `${file} 에서 /ch/01/config 같은 채널 줄을 찾지 못했어요. X32 씬 파일이 맞는지 확인하세요.`,
  )
  process.exit(1)
}

const old = channelsSchema.safeParse(load(readFileSync(target, 'utf8')))
if (!old.success) {
  console.error(
    '지금 content/channels.yaml 에 오류가 있어요. npm run content:check 로 먼저 고치세요.',
  )
  process.exit(1)
}

const merged = channelsSchema.parse(mergeChannels(old.data, scene))
const header = [
  '# 채널 맵. X32 씬 파일로 만든 초안을 사람이 고친다(npm run import:x32).',
  '# 씬에서 오는 칸(lcd·color·source·phantom·start)은 다시 가져오면 바뀌고,',
  '# name(앱에 보일 한국어 이름)·kind·device·photo·note 는 그대로 남는다.',
  '',
].join('\n')
writeFileSync(target, header + dump(merged, { flowLevel: 2, lineWidth: -1 }))

const added = merged.filter((c) => !old.data.some((o) => o.ch === c.ch)).length
console.log(`채널 ${scene.length}개를 읽어 content/channels.yaml 을 고쳤어요(새 채널 ${added}개).`)
console.log(
  '새 채널은 name 이 X32 이름 그대로예요. 한국어 이름과 kind(무선·유선·라인)를 고쳐 주세요.',
)
console.log('바뀐 내용은 git diff content/channels.yaml 로 확인하세요.')
