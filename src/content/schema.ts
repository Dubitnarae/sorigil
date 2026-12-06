// content/ YAML 파일의 형식(PLAN.md 4.3). 모르는 키는 오타일 수 있어 strictObject로 막는다.
import * as z from 'zod'

z.config(z.locales.ko())

const text = z.string().trim().min(1, '빈 글자입니다')
const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'id는 영어 소문자·숫자·하이픈(-)만 씁니다')

const hotspot = z.strictObject({
  id,
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  label: text,
})

export const siteSchema = z.strictObject({
  church: text,
  room: text,
  services: z
    .array(
      z.strictObject({
        id,
        name: text,
        weekday: z.int().min(0).max(6),
        scene: z.int().min(1).max(100),
        before: id,
        after: id.optional(), // 예배 후 체크리스트가 없는 예배도 있다
      }),
    )
    .min(1),
  mixer: z.strictObject({
    model: text,
    kind: z.enum(['digital', 'analog']),
    channelEq: z.strictObject({
      bands: z.array(text).min(1),
      types: z.array(text).min(1),
      freq: z.strictObject({ min: z.number(), max: z.number() }),
      gain: z.number().positive(),
      q: z.strictObject({ min: z.number(), max: z.number() }),
      defaultBand: z.array(z.strictObject({ upTo: z.number(), band: text })).min(1),
    }),
    busEqBands: z.int().positive().optional(),
    lowCut: text.optional(),
    rta: z.boolean().optional(),
    muteGroups: z.int().min(0).optional(),
    dcaGroups: z.int().min(0).optional(),
    // 사운드체크 때 미터 최고값이 이 사이면 게인이 적당(dBFS). 없으면 -18 ~ -12
    gainTarget: z.strictObject({ low: z.number().max(0), high: z.number().max(0) }).optional(),
  }),
  scenes: z
    .array(z.strictObject({ number: z.int().min(1).max(100), name: text, use: text.optional() }))
    .optional(),
  power: z.strictObject({ on: z.array(text).min(1), off: z.array(text).min(1) }).optional(),
  leader: z.strictObject({ message: text }),
  photos: z.array(z.strictObject({ id, file: text, hotspots: z.array(hotspot) })).optional(),
})

export const channelsSchema = z.array(
  z.strictObject({
    ch: z.int().min(1),
    name: text,
    lcd: text.optional(),
    color: text.optional(),
    kind: z.enum(['wireless', 'wired', 'line']),
    source: text.optional(),
    device: text.optional(),
    phantom: z.boolean().optional(),
    start: z
      .strictObject({ gain: text.optional(), lowCut: text.optional(), fader: text.optional() })
      .optional(),
    photo: text.optional(),
    note: text.optional(),
  }),
)

export const checklistSchema = z.strictObject({
  id,
  title: text,
  sections: z
    .array(
      z.strictObject({
        title: text,
        items: z
          .array(
            z.strictObject({
              id,
              text,
              critical: z.boolean().optional(),
              detail: text.optional(),
              hotspot: id.optional(),
              photo: text.optional(),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
})

const option = z
  .strictObject({
    label: text,
    next: id.optional(),
    end: z.enum(['solved', 'call-leader']).optional(),
  })
  .refine((o) => (o.next === undefined) !== (o.end === undefined), {
    message: '선택지에는 next나 end 중 하나만 씁니다',
  })

const treeNode = z
  .strictObject({
    ask: text.optional(),
    do: text.optional(),
    photo: text.optional(),
    hotspot: id.optional(),
    options: z.array(option).min(1, '선택지가 하나 이상 있어야 합니다'),
  })
  .refine((n) => (n.ask === undefined) !== (n.do === undefined), {
    message: '노드에는 ask(질문)나 do(조치) 중 하나만 씁니다',
  })

export const troubleSchema = z.strictObject({
  id,
  title: text,
  aliases: z.array(text).optional(),
  category: z.enum(['urgent', 'quality', 'equipment', 'broadcast']),
  start: id,
  nodes: z.record(id, treeNode),
})

const freq = z
  .number()
  .min(20, '주파수는 20–20000Hz 사이여야 합니다')
  .max(20000, '주파수는 20–20000Hz 사이여야 합니다')

export const eqmapSchema = z.array(
  z
    .strictObject({
      id,
      label: text,
      sources: z.array(text).min(1),
      freq,
      search: z.tuple([freq, freq]),
      type: z.enum(['PEQ', 'VEQ', 'LShv', 'HShv', 'LCut', 'HCut']).default('PEQ'), // X32 EQ 형태 표기
      gain: z
        .number()
        .min(-15, '게인은 ±15dB 안이어야 합니다')
        .max(15, '게인은 ±15dB 안이어야 합니다')
        .optional(),
      q: z
        .number()
        .min(0.3, 'Q는 0.3–10 사이여야 합니다')
        .max(10, 'Q는 0.3–10 사이여야 합니다')
        .optional(),
      first: text.optional(),
      fallback: text.optional(),
    })
    .superRefine((e, ctx) => {
      // 로우컷·하이컷은 주파수만, 쉘프는 게인까지, 피킹은 게인과 Q 모두 필요하다
      const cut = e.type === 'LCut' || e.type === 'HCut'
      const peak = e.type === 'PEQ' || e.type === 'VEQ'
      if (!cut && e.gain === undefined)
        ctx.addIssue({
          code: 'custom',
          path: ['gain'],
          message: `${e.type}에는 gain(dB)이 필요합니다`,
        })
      if (peak && e.q === undefined)
        ctx.addIssue({ code: 'custom', path: ['q'], message: `${e.type}에는 q가 필요합니다` })
    }),
)

export const glossarySchema = z.array(
  z.strictObject({
    term: text,
    aliases: z.array(text).optional(),
    short: text,
    detail: text.optional(),
  }),
)

export type Site = z.infer<typeof siteSchema>
export type Channel = z.infer<typeof channelsSchema>[number]
export type Checklist = z.infer<typeof checklistSchema>
export type Tree = z.infer<typeof troubleSchema>
export type TreeNode = Tree['nodes'][string]
export type EqEntry = z.infer<typeof eqmapSchema>[number]
export type GlossaryEntry = z.infer<typeof glossarySchema>[number]

export interface Content {
  site: Site
  channels: Channel[]
  checklists: Checklist[]
  troubles: Tree[]
  eqmap: EqEntry[]
  glossary: GlossaryEntry[]
}
