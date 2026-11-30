import { describe, expect, it } from 'vitest'
import { splitTerms } from './terms.ts'

const words = new Map([
  ['페이더', '페이더'],
  ['메인 LR', '메인 LR'],
  ['LR', 'LR'],
  ['Q', 'Q'],
  ['EQ', 'EQ'],
  ['게인', '게인'],
  ['GAIN', '게인'],
  ['Hz', 'Hz'],
  ['뮤트', 'MUTE'],
  ['뮤트 그룹', '뮤트 그룹'],
])

describe('splitTerms', () => {
  it('조사가 붙어도 용어를 찾는다', () =>
    expect(splitTerms('메인 LR 페이더를 내리세요', words)).toEqual([
      { text: '메인 LR', term: '메인 LR' },
      ' ',
      { text: '페이더', term: '페이더' },
      '를 내리세요',
    ]))
  it('같은 용어는 처음 한 번만', () =>
    expect(splitTerms('페이더와 페이더', words)).toEqual([
      { text: '페이더', term: '페이더' },
      '와 페이더',
    ]))
  it('별칭도 같은 용어로 세고, 영어 낱말 안의 약어는 건너뛴다', () =>
    expect(splitTerms('PEQ, Q 1.4, GAIN 게인', words)).toEqual([
      'PEQ, ',
      { text: 'Q', term: 'Q' },
      ' 1.4, ',
      { text: 'GAIN', term: '게인' },
      ' 게인',
    ]))
  it('숫자 뒤 단위는 찾고, 이미 표시한 긴 말 안의 짧은 말은 건너뛴다', () =>
    expect(splitTerms('300Hz 뮤트 그룹, 뮤트 그룹', words)).toEqual([
      '300',
      { text: 'Hz', term: 'Hz' },
      ' ',
      { text: '뮤트 그룹', term: '뮤트 그룹' },
      ', 뮤트 그룹',
    ]))
  it('용어가 없으면 글 그대로', () =>
    expect(splitTerms('안녕하세요', words)).toEqual(['안녕하세요']))
})
