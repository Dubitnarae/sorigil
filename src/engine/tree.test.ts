import { describe, expect, it } from 'vitest'
import type { Tree } from '../content/schema.ts'
import { back, choose, current, start, validate } from './tree.ts'

const tree: Tree = {
  id: 'no-sound',
  title: '소리가 안 나요',
  category: 'urgent',
  start: 'scope',
  nodes: {
    scope: {
      ask: '어떤 소리가 안 나나요?',
      options: [
        { label: '전부', next: 'amp' },
        { label: '하나', end: 'call-leader' },
      ],
    },
    amp: {
      do: '앰프 전원을 보세요',
      options: [
        { label: '해결됐어요', end: 'solved' },
        { label: '그래도 안 나요', end: 'call-leader' },
      ],
    },
  },
}

describe('start·choose·back', () => {
  it('처음 노드에서 시작한다', () => {
    const s = start(tree)
    expect(s).toEqual({ treeId: 'no-sound', path: ['scope'] })
    expect(current(tree, s)?.ask).toBe('어떤 소리가 안 나나요?')
  })

  it('선택지를 따라가고 끝나면 결과를 갖는다', () => {
    const s1 = choose(tree, start(tree), 0)
    expect(s1.path).toEqual(['scope', 'amp'])
    const s2 = choose(tree, s1, 0)
    expect(s2.result).toBe('solved')
    expect(choose(tree, s2, 1)).toBe(s2) // 끝난 뒤에는 그대로
  })

  it('back은 결과를 지우고, 그다음 한 칸 뒤로 간다', () => {
    const done = choose(tree, choose(tree, start(tree), 0), 1)
    expect(back(done)).toEqual({ treeId: 'no-sound', path: ['scope', 'amp'] })
    expect(back(back(done)).path).toEqual(['scope'])
    expect(back(start(tree)).path).toEqual(['scope']) // 처음에서는 그대로
  })

  it('없는 선택지 번호는 무시한다', () => {
    const s = start(tree)
    expect(choose(tree, s, 9)).toBe(s)
  })
})

describe('validate', () => {
  const nodes = (n: Tree['nodes']): Tree => ({ ...tree, nodes: n })

  it('올바른 트리는 오류가 없다', () => {
    expect(validate(tree)).toEqual([])
  })

  it('start 노드가 없으면 알린다', () => {
    expect(validate({ ...tree, start: 'nope' })).toEqual(["start 노드 'nope'가 없습니다"])
  })

  it('없는 next를 알린다', () => {
    const t = nodes({
      ...tree.nodes,
      amp: { do: 'x', options: [{ label: 'a', next: 'amp2' }] },
    })
    expect(validate(t)).toEqual(["amp 노드의 next 'amp2'가 없습니다"])
  })

  it('닿지 않는 노드를 알린다', () => {
    const t = nodes({
      ...tree.nodes,
      lonely: { do: 'x', options: [{ label: 'a', end: 'solved' }] },
    })
    expect(validate(t)).toEqual(['lonely 노드는 start에서 닿지 않습니다'])
  })

  it('순환을 알린다(자기 자신 포함)', () => {
    const t = nodes({
      ...tree.nodes,
      amp: { do: 'x', options: [{ label: 'a', next: 'scope' }] },
    })
    expect(validate(t)).toEqual(['순환이 있습니다: scope → amp → scope (끝나지 않는 경로)'])
    const self = nodes({
      ...tree.nodes,
      amp: { do: 'x', options: [{ label: 'a', next: 'amp' }] },
    })
    expect(validate(self)).toEqual(['순환이 있습니다: amp → amp (끝나지 않는 경로)'])
  })
})
