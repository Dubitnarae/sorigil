// 결정 트리 엔진(PLAN.md 6.3). React 없이 쓰는 순수 함수.
import type { Tree } from '../content/schema.ts'

export type TreeResult = 'solved' | 'call-leader'

export interface TreeState {
  treeId: string
  path: string[] // 지나온 노드 id, 마지막이 지금 노드
  result?: TreeResult
}

export function start(tree: Tree): TreeState {
  return { treeId: tree.id, path: [tree.start] }
}

export function current(tree: Tree, state: TreeState) {
  return tree.nodes[state.path[state.path.length - 1]]
}

export function choose(tree: Tree, state: TreeState, optionIndex: number): TreeState {
  if (state.result) return state
  const option = current(tree, state)?.options[optionIndex]
  if (!option) return state
  if (option.end) return { ...state, result: option.end }
  return { ...state, path: [...state.path, option.next!] }
}

export function back(state: TreeState): TreeState {
  if (state.result) return { treeId: state.treeId, path: state.path }
  if (state.path.length <= 1) return state
  return { ...state, path: state.path.slice(0, -1) }
}

/** 트리 구조 오류 목록(한국어). 비어 있으면 통과. content:check와 테스트가 같이 쓴다. */
export function validate(tree: Tree): string[] {
  const errors: string[] = []
  const ids = Object.keys(tree.nodes)
  if (!tree.nodes[tree.start]) {
    errors.push(`start 노드 '${tree.start}'가 없습니다`)
    return errors
  }
  for (const id of ids) {
    for (const o of tree.nodes[id].options) {
      if (o.next !== undefined && !tree.nodes[o.next]) {
        errors.push(`${id} 노드의 next '${o.next}'가 없습니다`)
      }
    }
  }
  if (errors.length) return errors

  // 선택지는 모두 next나 end를 갖고(스키마) next는 모두 있으므로, 순환만 없으면 모든 경로가 end로 끝난다.
  // 깊이 우선 탐색: 회색=탐색 중(다시 만나면 순환), 검정=끝남
  const color = new Map<string, 'gray' | 'black'>()
  const visit = (id: string, trail: string[]) => {
    color.set(id, 'gray')
    const here = [...trail, id]
    for (const o of tree.nodes[id].options) {
      if (o.next === undefined) continue
      const c = color.get(o.next)
      if (c === 'gray') {
        const loop = [...here.slice(here.indexOf(o.next)), o.next]
        errors.push(`순환이 있습니다: ${loop.join(' → ')} (끝나지 않는 경로)`)
      } else if (!c) visit(o.next, here)
    }
    color.set(id, 'black')
  }
  visit(tree.start, [])
  for (const id of ids) {
    if (!color.has(id)) errors.push(`${id} 노드는 start에서 닿지 않습니다`)
  }
  return errors
}
