import { describe, expect, it } from 'vitest'
import type { Channel } from '../content/schema.ts'
import { mergeChannels, parseScene, routeBase, sourceName, tokens } from './x32scene.ts'

// 실제 씬 파일 모양을 흉내 낸 조각(이름·값은 가짜)
const scene = [
  '#4.0# "주일예배" "" %000000000 1',
  '/ch/01/config "PASTOR" 1 YE 1',
  '/ch/01/preamp +0.0 OFF ON 24 101',
  '/ch/01/mix ON +0.0 ON +0 OFF -oo',
  '/ch/02/config "LEAD VOX" 1 RDi 2',
  '/ch/02/preamp +0.0 OFF OFF 12 80',
  '/ch/02/mix ON -oo ON +0 OFF -oo',
  '/ch/05/config "MR" 74 GN 39',
  '/ch/05/mix ON -10.0 ON +0 OFF -oo',
  '/ch/06/config "" 1 OFF 0',
  '/ch/33/config "없는 채널" 1 YE 1',
  '/bus/01/config "MON1" 1 BL',
  '/headamp/000 +30.0 OFF',
  '/headamp/001 +42.5 ON',
].join('\r\n')

describe('X32 씬 파일', () => {
  it('따옴표 안 공백은 한 토큰', () =>
    expect(tokens('/ch/02/config "LEAD VOX" 1 RDi 2')).toEqual([
      '/ch/02/config',
      'LEAD VOX',
      '1',
      'RDi',
      '2',
    ]))

  it('소스 번호 → 이름', () => {
    expect([0, 1, 32, 33, 39, 40, 41, 42, 48, 49, 64].map(sourceName)).toEqual([
      undefined,
      'IN01',
      'IN32',
      'AUX1',
      'USB L',
      'USB R',
      'FX1L',
      'FX1R',
      'FX4R',
      'BUS01',
      'BUS16',
    ])
  })

  it('채널 1–32의 이름·색·소스·게인·48V·로우컷·페이더를 읽는다', () => {
    const chans = parseScene(scene)
    expect(chans.map((c) => c.ch)).toEqual([1, 2, 5, 6])
    expect(chans[0]).toEqual({
      ch: 1,
      lcd: 'PASTOR',
      color: 'YE',
      source: 'IN01',
      input: 1,
      lowCut: '101Hz',
      fader: '0dB',
      gain: '+30dB',
      phantom: false,
    })
    expect(chans[1]).toMatchObject({
      lcd: 'LEAD VOX',
      color: 'RDi',
      lowCut: '끔',
      fader: '-∞dB',
      gain: '+42.5dB',
      phantom: true,
    })
    expect(chans[2]).toEqual({
      ch: 5,
      lcd: 'MR',
      color: 'GN',
      source: 'USB L',
      input: undefined,
      fader: '-10dB',
    })
    expect(chans[3]).toMatchObject({ ch: 6, lcd: '', source: undefined })
  })

  it('한국어 이름·메모·장비는 지키고 씬 값만 바꾼다, 씬에 없는 채널은 남긴다', () => {
    const existing: Channel[] = [
      {
        ch: 1,
        name: '목사님 핀마이크',
        lcd: 'OLD',
        kind: 'wireless',
        source: 'IN09',
        device: '무선 수신기 A',
        note: 'AA 배터리 2개',
        start: { gain: '+20dB' },
      },
      { ch: 5, name: 'MR 노트북', kind: 'line', start: { gain: '+10dB' } },
      { ch: 40, name: '예비', kind: 'line' },
    ]
    const out = mergeChannels(existing, parseScene(scene))
    expect(out.map((c) => c.ch)).toEqual([1, 2, 5, 40])
    expect(out[0]).toEqual({
      ch: 1,
      name: '목사님 핀마이크',
      lcd: 'PASTOR',
      color: 'YE',
      kind: 'wireless',
      source: 'IN01',
      device: '무선 수신기 A',
      phantom: false,
      start: { gain: '+30dB', lowCut: '101Hz', fader: '0dB' },
      note: 'AA 배터리 2개',
    })
    expect(out[1]).toMatchObject({ name: 'LEAD VOX', kind: 'wired' })
    expect(out[2]).toMatchObject({
      name: 'MR 노트북',
      source: 'USB L',
      start: { gain: '+10dB', fader: '-10dB' },
    })
    expect(out[3]).toEqual(existing[2]) // 이름 없는 6번은 새로 만들지 않는다
  })

  it('라우팅을 읽어 무대 박스(AES50) 입력의 게인을 찾는다', () => {
    expect(
      ['AN1-8', 'AN9-16', 'A1-8', 'A9-16', 'B41-48', 'CARD1-8', 'AUX1-4'].map(routeBase),
    ).toEqual([0, 8, 32, 40, 120, undefined, undefined])
    const chans = parseScene(
      [
        '/config/routing/IN AN1-8 AN9-16 A1-8 CARD1-8 AUX1-4',
        '/ch/16/config "FOH" 1 YE 16',
        '/ch/17/config "PIN" 53 RD 17',
        '/ch/26/config "CARD" 1 YE 26',
        '/headamp/015 +46.0 OFF',
        '/headamp/016 +0.0 OFF',
        '/headamp/032 +25.0 ON',
        '/headamp/025 +10.0 OFF',
      ].join('\n'),
    )
    expect(chans.map((c) => [c.ch, c.gain, c.phantom])).toEqual([
      [16, '+46dB', false],
      [17, '+25dB', true],
      [26, undefined, undefined],
    ])
  })
})
