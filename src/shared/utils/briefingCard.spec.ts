import assert from 'node:assert/strict'
import { test } from 'node:test'
import path from 'node:path'
import { createServer } from 'vite'
import type {
  BriefingDisplayReport,
  BriefingEnvelopeV1,
  BriefingSection,
  BriefingSlot,
} from '@/shared/types/briefing'

function makeSection(id: string, isHeadline = false): BriefingSection {
  return {
    id,
    title: id,
    conclusion: `${id} 结论`,
    source: 'morning',
    tags: [],
    claim_ids: [],
    judgment_id: null,
    is_headline: isHeadline,
  }
}

function makeReport(overrides: Partial<BriefingDisplayReport> = {}): BriefingDisplayReport {
  return {
    summary: '隔夜美股上涨，A股有望高开。',
    highlight: {
      label: '今日头条',
      conclusion: '隔夜美股上涨',
      tags: [{ text: '算力' }, { text: '半导体' }],
    },
    sections: [makeSection('headline', true), makeSection('s1'), makeSection('s2')],
    risks: [],
    ...overrides,
  }
}

function makeEnvelope(overrides: Partial<BriefingEnvelopeV1> = {}): BriefingEnvelopeV1 {
  return {
    schema_version: 'briefing.v1',
    report_type: 'morning',
    slot: 'pre',
    date: '2026-11-24',
    as_of: '2026-11-24T09:10:00+08:00',
    display_report: makeReport(),
    podcast_brief: null,
    audio_path: null,
    judgment_ids: [],
    evening_extras: null,
    ...overrides,
  }
}

async function loadModule() {
  const server = await createServer({
    root: process.cwd(),
    configFile: false,
    resolve: { alias: { '@': path.resolve(process.cwd(), 'src') } },
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
  })
  try {
    return await server.ssrLoadModule('/src/shared/utils/briefingCard.ts') as typeof import('./briefingCard')
  } finally {
    await server.close()
  }
}

test('toBriefingCardModel 优先使用 highlight 标签并排除头条计数', async () => {
  const { toBriefingCardModel } = await loadModule()
  const model = toBriefingCardModel(makeEnvelope())

  assert.equal(model.summary, '隔夜美股上涨，A股有望高开。')
  assert.deepEqual(model.tags, ['算力', '半导体'])
  assert.equal(model.clueCount, 2)
  assert.equal(model.date, '2026-11-24')
  assert.equal(model.slot, 'pre')
  assert.equal(model.reportType, 'morning')
})

test('toBriefingCardModel 无 highlight 时从 summary 切分最多 3 个标签', async () => {
  const { toBriefingCardModel } = await loadModule()
  const model = toBriefingCardModel(makeEnvelope({
    report_type: 'midday',
    slot: 'mid',
    display_report: makeReport({
      summary: '沪指震荡，关注算力、半导体、军工。',
      highlight: null,
      sections: [makeSection('a'), makeSection('b')],
    }),
  }))

  assert.deepEqual(model.tags, ['沪指震荡', '关注算力', '半导体'])
  assert.equal(model.clueCount, 2)
})

test('toBriefingCardModel 不把降级文案当标签，空 sections 计数为 0', async () => {
  const { toBriefingCardModel } = await loadModule()
  const model = toBriefingCardModel(makeEnvelope({
    display_report: makeReport({
      summary: '今日证据不足，未确认主因。',
      highlight: null,
      sections: [],
    }),
  }))

  assert.deepEqual(model.tags, [])
  assert.equal(model.clueCount, 0)
})

test('toBriefingCardModel judgment.key_drivers 优先于 highlight/summary，去空去重最多 3 条', async () => {
  const { toBriefingCardModel } = await loadModule()
  const model = toBriefingCardModel(makeEnvelope({
    report_type: 'midday',
    slot: 'mid',
    judgment: {
      primary_cause: '量能不足导致冲高回落',
      confidence: 'low',
      key_drivers: ['量能不足', '高位股分化', '量能不足', '', '储能'],
    },
  }))

  assert.deepEqual(model.tags, ['量能不足', '高位股分化', '储能'])
})

test('toBriefingCardModel judgment.key_drivers 单条超过 12 字截断加省略号', async () => {
  const { toBriefingCardModel } = await loadModule()
  const model = toBriefingCardModel(makeEnvelope({
    report_type: 'midday',
    slot: 'mid',
    judgment: {
      primary_cause: null,
      confidence: 'medium',
      key_drivers: ['ABCDEFGHIJKLMNO'],
    },
  }))

  assert.deepEqual(model.tags, ['ABCDEFGHIJKL…'])
})

test('toBriefingCardModel 降级 summary 时即使带 judgment 也不产标签', async () => {
  const { toBriefingCardModel } = await loadModule()
  const model = toBriefingCardModel(makeEnvelope({
    report_type: 'midday',
    slot: 'mid',
    display_report: makeReport({
      summary: '今日证据不足，未确认主因。',
      highlight: null,
      sections: [],
    }),
    judgment: {
      primary_cause: 'x',
      confidence: 'low',
      key_drivers: ['量能不足'],
    },
  }))

  assert.deepEqual(model.tags, [])
})

test('fetchBriefingWithFallback 首日为空时回退到前一交易日', async () => {
  const { fetchBriefingWithFallback } = await loadModule()
  const calls: string[] = []
  const fetcher = async (_slot: BriefingSlot, date: string) => {
    calls.push(date)
    return date === '2026-11-23' ? makeEnvelope({ date }) : null
  }

  const outcome = await fetchBriefingWithFallback(fetcher, 'pre', '2026-11-24', 7)

  assert.equal(outcome.kind, 'ready')
  if (outcome.kind === 'ready') {
    assert.equal(outcome.offset, 1)
    assert.equal(outcome.date, '2026-11-23')
  }
  assert.deepEqual(calls, ['2026-11-24', '2026-11-23'])
})

test('fetchBriefingWithFallback 全部为空返回 empty，全部异常返回 error', async () => {
  const { fetchBriefingWithFallback } = await loadModule()
  const empty = await fetchBriefingWithFallback(async () => null, 'mid', '2026-11-24', 7)
  assert.equal(empty.kind, 'empty')

  const failed = await fetchBriefingWithFallback(async () => {
    throw new Error('network')
  }, 'post', '2026-11-24', 7)
  assert.equal(failed.kind, 'error')
})

test('fetchBriefingWithFallback 某日异常后仍可回退命中', async () => {
  const { fetchBriefingWithFallback } = await loadModule()
  const fetcher = async (_slot: BriefingSlot, date: string) => {
    if (date === '2026-11-24') throw new Error('network')
    return makeEnvelope({ date })
  }

  const outcome = await fetchBriefingWithFallback(fetcher, 'post', '2026-11-24', 7)

  assert.equal(outcome.kind, 'ready')
  if (outcome.kind === 'ready') {
    assert.equal(outcome.date, '2026-11-23')
  }
})

test('fetchBriefingWithFallback 回退不超过 maxDays', async () => {
  const { fetchBriefingWithFallback } = await loadModule()
  const calls: string[] = []
  const outcome = await fetchBriefingWithFallback(async (_slot, date) => {
    calls.push(date)
    return null
  }, 'pre', '2026-11-24', 1)

  assert.equal(outcome.kind, 'empty')
  assert.deepEqual(calls, ['2026-11-24', '2026-11-23'])
})
