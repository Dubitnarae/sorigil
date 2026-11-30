import { readdirSync, readFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkContent, type ContentFiles } from './check.ts'

// 실제 content/ 폴더를 바탕으로 하나씩 틀리게 바꿔 본다
const dir = join(import.meta.dirname, '../../content')
const real: ContentFiles = {}
for (const f of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
  if (f.endsWith('.yaml')) real[f.replaceAll(sep, '/')] = readFileSync(join(dir, f), 'utf8')
}
const noPhotos = () => false
const check = (changes: ContentFiles) => checkContent({ ...real, ...changes }, noPhotos).errors
const edit = (file: string, from: string, to: string) => {
  if (!real[file].includes(from)) throw new Error(`${file}에 '${from}' 없음`)
  return { [file]: real[file].replace(from, to) }
}

describe('checkContent', () => {
  it('지금 content/ 는 통과하고 내용을 돌려준다', () => {
    const r = checkContent(real, noPhotos)
    expect(r.errors).toEqual([])
    expect(r.content?.troubles.map((t) => t.id).sort()).toEqual([
      'howling',
      'no-sound',
      'wireless-drop',
    ])
  })

  it('1: 스키마 오류(모르는 키, 빠진 값)를 파일·위치와 함께 알린다', () => {
    const errors = check(edit('site.yaml', 'weekday: 0', 'weekdey: 0'))
    expect(errors).toContain(
      'site.yaml – services[0].weekday: 잘못된 입력: 예상 타입은 number, 받은 타입은 undefined입니다',
    )
    expect(
      errors.some((e) => e.startsWith('site.yaml – services[0]:') && e.includes('weekdey')),
    ).toBe(true)
  })

  it('1: YAML 문법 오류는 줄 번호를 알린다', () => {
    const errors = check({ 'channels.yaml': '- ch: 1\n  name: [닫히지 않음\n' })
    expect(errors).toHaveLength(1)
    expect(errors[0]).toMatch(/^channels\.yaml – YAML 문법 오류\(\d+번째 줄\)/)
  })

  it('필수 파일이 없거나 모르는 파일이 있으면 알린다', () => {
    const files: ContentFiles = { ...real, 'extra.yaml': 'a: 1' }
    delete files['site.yaml']
    const errors = checkContent(files, noPhotos).errors
    expect(errors).toContain('site.yaml – 파일이 없습니다')
    expect(errors).toContain(
      'extra.yaml – 어디에 쓰는 파일인지 모릅니다(이름이나 폴더를 확인하세요)',
    )
  })

  it('2·3: 결정 트리 오류를 파일 이름과 함께 알린다', () => {
    const errors = check(edit('troubles/no-sound.yaml', 'next: all-main', 'next: all-amp2'))
    expect(errors).toEqual(["troubles/no-sound.yaml – all-amp 노드의 next 'all-amp2'가 없습니다"])
  })

  it('2: 선택지에 next와 end가 둘 다 있으면 알린다', () => {
    const errors = check(
      edit(
        'troubles/howling.yaml',
        '{ label: 내렸어요, next: position }',
        '{ label: 내렸어요, next: position, end: solved }',
      ),
    )
    expect(errors).toEqual([
      'troubles/howling.yaml – nodes.lower.options[0]: 선택지에는 next나 end 중 하나만 씁니다',
    ])
  })

  it('4: 없는 사진과 없는 위치 표시를 알린다', () => {
    const errors = check(
      edit(
        'checklists/sunday-before.yaml',
        'id: power-mixer',
        'id: power-mixer\n        photo: photos/x.jpg\n        hotspot: mixer-power',
      ),
    )
    expect(errors).toEqual([
      'checklists/sunday-before.yaml – sections[0].items[0](power-mixer): 사진 public/photos/x.jpg 파일이 없습니다',
      "checklists/sunday-before.yaml – sections[0].items[0](power-mixer): 위치 표시 'mixer-power'가 site.yaml photos에 없습니다",
    ])
  })

  it('4: 사진이 있고 위치 표시가 site.yaml에 있으면 통과한다', () => {
    const site =
      real['site.yaml'] +
      'photos:\n  - id: x32-top\n    file: photos/x32-top.jpg\n    hotspots:\n      - { id: mixer-power, x: 95, y: 5, label: 전원 스위치 }\n'
    const list = edit(
      'checklists/sunday-before.yaml',
      'id: power-mixer',
      'id: power-mixer\n        hotspot: mixer-power',
    )
    const r = checkContent(
      { ...real, 'site.yaml': site, ...list },
      (p) => p === 'photos/x32-top.jpg',
    )
    expect(r.errors).toEqual([])
  })

  it('5: 없는 체크리스트 id와 겹치는 항목 id를 알린다', () => {
    expect(check(edit('site.yaml', 'before: sunday-before', 'before: sunday-ready'))).toEqual([
      "site.yaml – services[0](sunday)의 before 'sunday-ready' 체크리스트가 없습니다",
    ])
    expect(
      check(edit('checklists/sunday-before.yaml', 'id: line-check', 'id: wl-battery')),
    ).toEqual([
      "checklists/sunday-before.yaml – sections[2].items[1](wl-battery): 항목 id 'wl-battery'가 겹칩니다",
    ])
  })

  it('6: eqmap 범위를 벗어나면 알린다', () => {
    const eq =
      '- { id: muddy, label: 답답해요, sources: [speech], freq: 30000, search: [200, 400], gain: -20, q: 1.4 }\n'
    expect(check({ 'eqmap.yaml': eq })).toEqual([
      'eqmap.yaml – [0].freq: 주파수는 20–20000Hz 사이여야 합니다',
      'eqmap.yaml – [0].gain: 게인은 ±15dB 안이어야 합니다',
    ])
  })

  it('6: eqmap 형태별로 필요한 값이 없으면 알린다', () => {
    const eq = [
      '- { id: a, label: 답답해요, sources: [speech], freq: 300, search: [200, 400] }',
      '- { id: b, label: 고음, sources: [speech], freq: 10000, search: [8000, 16000], type: HShv }',
      '- { id: c, label: 쿵쿵, sources: [speech], freq: 100, search: [80, 120], type: LCut }',
    ].join('\n')
    expect(check({ 'eqmap.yaml': eq })).toEqual([
      'eqmap.yaml – [0].gain: PEQ에는 gain(dB)이 필요합니다',
      'eqmap.yaml – [0].q: PEQ에는 q가 필요합니다',
      'eqmap.yaml – [1].gain: HShv에는 gain(dB)이 필요합니다',
    ])
  })

  it('eqmap id와 용어 이름·별칭이 겹치면 알린다', () => {
    const eq = [
      '- { id: a, label: 답답해요, sources: [말씀], freq: 300, search: [200, 400], gain: -3, q: 1 }',
      '- { id: a, label: 쿵쿵, sources: [말씀], freq: 100, search: [80, 120], type: LCut }',
    ].join('\n')
    const gl =
      '- { term: 게인, short: 입구 크기 }\n- { term: 트림, aliases: [게인], short: 같은 말 }\n'
    expect(check({ 'eqmap.yaml': eq, 'glossary.yaml': gl })).toEqual([
      "eqmap.yaml – [1]: id 'a'가 겹칩니다",
      "glossary.yaml – [1](트림): '게인'가 다른 용어와 겹칩니다",
    ])
  })
})
