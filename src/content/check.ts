// content/ YAML 읽기와 검사(PLAN.md 4.2). content:check 스크립트와 앱 로더가 같이 쓴다.
import { load, YAMLException } from 'js-yaml'
import type * as z from 'zod'
import { validate } from '../engine/tree.ts'
import {
  channelsSchema,
  checklistSchema,
  eqmapSchema,
  glossarySchema,
  siteSchema,
  troubleSchema,
  type Content,
} from './schema.ts'

/** content/ 기준 경로('troubles/no-sound.yaml', 구분자 /) → 파일 글자 */
export type ContentFiles = Record<string, string>

export interface CheckResult {
  content?: Content // 오류가 없을 때만
  errors: string[]
}

function issuePath(path: PropertyKey[]): string {
  return path.reduce<string>(
    (s, p) => (typeof p === 'number' ? `${s}[${p}]` : s ? `${s}.${String(p)}` : String(p)),
    '',
  )
}

export function checkContent(
  files: ContentFiles,
  photoExists: (file: string) => boolean,
): CheckResult {
  const errors: string[] = []
  const err = (file: string, msg: string) => errors.push(`${file} – ${msg}`)

  function parse<T>(file: string, schema: z.ZodType<T>): T | undefined {
    let data: unknown
    try {
      data = load(files[file])
    } catch (e) {
      if (e instanceof YAMLException) {
        const line = e.mark ? `${e.mark.line + 1}번째 줄` : '위치 모름'
        err(file, `YAML 문법 오류(${line}): 들여쓰기·콜론(:)·따옴표를 확인하세요`)
        return undefined
      }
      throw e
    }
    const r = schema.safeParse(data)
    if (r.success) return r.data
    for (const i of r.error.issues) {
      const where = issuePath(i.path)
      err(file, where ? `${where}: ${i.message}` : i.message)
    }
    return undefined
  }

  const names = Object.keys(files).sort()
  const required = ['site.yaml', 'channels.yaml']
  for (const f of required) if (!(f in files)) err(f, '파일이 없습니다')

  const site = 'site.yaml' in files ? parse('site.yaml', siteSchema) : undefined
  const channels = 'channels.yaml' in files ? parse('channels.yaml', channelsSchema) : undefined
  const eqmap = 'eqmap.yaml' in files ? parse('eqmap.yaml', eqmapSchema) : []
  const glossary = 'glossary.yaml' in files ? parse('glossary.yaml', glossarySchema) : []

  const checklists = names
    .filter((f) => f.startsWith('checklists/'))
    .map((f) => ({ file: f, data: parse(f, checklistSchema) }))
  const troubles = names
    .filter((f) => f.startsWith('troubles/'))
    .map((f) => ({ file: f, data: parse(f, troubleSchema) }))

  const known = new Set([...required, 'eqmap.yaml', 'glossary.yaml'])
  for (const f of names) {
    if (!known.has(f) && !f.startsWith('checklists/') && !f.startsWith('troubles/')) {
      err(f, '어디에 쓰는 파일인지 모릅니다(이름이나 폴더를 확인하세요)')
    }
  }

  // 사진과 위치 표시(규칙 4)
  const hotspots = new Set(site?.photos?.flatMap((p) => p.hotspots.map((h) => h.id)) ?? [])
  const checkPhoto = (file: string, where: string, photo?: string) => {
    if (photo !== undefined && !photoExists(photo)) {
      err(file, `${where}: 사진 public/${photo} 파일이 없습니다`)
    }
  }
  const checkHotspot = (file: string, where: string, hotspot?: string) => {
    if (hotspot !== undefined && !hotspots.has(hotspot)) {
      err(file, `${where}: 위치 표시 '${hotspot}'가 site.yaml photos에 없습니다`)
    }
  }
  site?.photos?.forEach((p, i) => checkPhoto('site.yaml', `photos[${i}](${p.id})`, p.file))
  channels?.forEach((c, i) => checkPhoto('channels.yaml', `[${i}](${c.ch}번)`, c.photo))

  // 체크리스트(규칙 5)
  const checklistIds = new Map<string, string>()
  for (const { file, data } of checklists) {
    if (!data) continue
    const dup = checklistIds.get(data.id)
    if (dup) err(file, `체크리스트 id '${data.id}'가 ${dup}와 겹칩니다`)
    checklistIds.set(data.id, file)
    const itemIds = new Set<string>()
    data.sections.forEach((s, si) =>
      s.items.forEach((it, ii) => {
        const where = `sections[${si}].items[${ii}](${it.id})`
        if (itemIds.has(it.id)) err(file, `${where}: 항목 id '${it.id}'가 겹칩니다`)
        itemIds.add(it.id)
        checkPhoto(file, where, it.photo)
        checkHotspot(file, where, it.hotspot)
      }),
    )
  }
  if (checklists.every((c) => c.data)) {
    site?.services.forEach((s, i) => {
      for (const key of ['before', 'after'] as const) {
        if (s[key] !== undefined && !checklistIds.has(s[key])) {
          err('site.yaml', `services[${i}](${s.id})의 ${key} '${s[key]}' 체크리스트가 없습니다`)
        }
      }
    })
  }

  // 결정 트리(규칙 2·3)
  const troubleIds = new Map<string, string>()
  for (const { file, data } of troubles) {
    if (!data) continue
    const dup = troubleIds.get(data.id)
    if (dup) err(file, `증상 id '${data.id}'가 ${dup}와 겹칩니다`)
    troubleIds.set(data.id, file)
    for (const msg of validate(data)) err(file, msg)
    for (const [nid, n] of Object.entries(data.nodes)) {
      checkPhoto(file, `${nid} 노드`, n.photo)
      checkHotspot(file, `${nid} 노드`, n.hotspot)
    }
  }

  // EQ 지도 id, 용어 이름·별칭은 겹치면 화면에서 어느 것을 보일지 모른다
  const eqIds = new Set<string>()
  eqmap?.forEach((e, i) => {
    if (eqIds.has(e.id)) err('eqmap.yaml', `[${i}]: id '${e.id}'가 겹칩니다`)
    eqIds.add(e.id)
  })
  const words = new Set<string>()
  glossary?.forEach((g, i) => {
    for (const w of [g.term, ...(g.aliases ?? [])]) {
      if (words.has(w)) err('glossary.yaml', `[${i}](${g.term}): '${w}'가 다른 용어와 겹칩니다`)
      words.add(w)
    }
  })

  if (errors.length || !site || !channels || !eqmap || !glossary) return { errors }
  return {
    errors,
    content: {
      site,
      channels,
      checklists: checklists.map((c) => c.data!),
      troubles: troubles.map((t) => t.data!),
      eqmap,
      glossary,
    },
  }
}
