import { describe, expect, it } from 'vitest'
import type {
  FiveQuestionView,
  FiveQuestionsPayload,
  RefutationCoverage,
} from '@/shared/api/modules/review'
import {
  QUESTION_TITLES,
  claimRefutationLabel,
  claimRefutationTone,
  conflictPartiesText,
  conflictText,
  containsPrecisePricingPercentage,
  coverageText,
  coverageWindowText,
  depthDowngradeNote,
  depthHint,
  depthLabel,
  depthTone,
  expectationHonestyText,
  humanizeMissing,
  invalidIfText,
  missingLines,
  normalizeFiveQuestions,
  parentJudgmentText,
  refutationVerdictLabel,
  refutationVerdictTone,
  sanitizePricingText,
  sourcesForItem,
  statusLabel,
  transmissionChain,
} from './judgmentDisplay'
import { makeFiveQuestionsPayload } from './__fixtures__/five-questions.sample'

function itemOf(payload: FiveQuestionsPayload, key: string): FiveQuestionView {
  const found = payload.questions_view?.find((q) => q.key === key)
  if (!found) throw new Error(`missing question ${key}`)
  return found
}

describe('FB-1 五问固定标题与顺序', () => {
  it('固定五问 key 与中文标题按顺序', () => {
    expect(QUESTION_TITLES.map((q) => q.key)).toEqual([
      'world_change',
      'transmission',
      'expectation',
      'pricing',
      'regime_break',
    ])
    expect(QUESTION_TITLES.map((q) => q.title)).toEqual([
      '世界在变什么',
      '怎么影响经济-产业-公司',
      '市场形成了什么预期',
      '价格里反映多少',
      '什么会打破平衡',
    ])
  })
})

describe('normalizeFiveQuestions 容错解析', () => {
  it('非对象输入返回 null（页面走空态）', () => {
    expect(normalizeFiveQuestions(null)).toBeNull()
    expect(normalizeFiveQuestions(undefined)).toBeNull()
    expect(normalizeFiveQuestions('oops')).toBeNull()
    expect(normalizeFiveQuestions(42)).toBeNull()
    expect(normalizeFiveQuestions([])).toBeNull()
  })

  it('只给 3 项时仍按固定顺序补足 5 项占位', () => {
    const normalized = normalizeFiveQuestions({
      schema_version: 'five_questions.v1',
      date: '2026-12-17',
      judgment_id: 'review:2026-12-17',
      parent_judgment_ids: ['morning:2026-12-17'],
      questions_view: [
        { key: 'pricing', title: '价格里反映多少', status: 'hypothesis', claims: [], missing: [], sources: [] },
        {
          key: 'world_change',
          title: '世界在变什么',
          status: 'confirmed',
          claims: [{ claim_id: 'c1', statement: '现象事实', status: 'confirmed' }],
          missing: [],
          sources: ['EVID_1'],
        },
        {
          key: 'transmission',
          title: '怎么影响经济-产业-公司',
          status: 'confirmed',
          claims: [],
          missing: [],
          sources: [],
          transmission_depth: { depth: 'mechanism', self_assessed: false, chain: ['a', 'b', 'c'] },
        },
      ],
      conflicts: [],
      sources: [],
    })
    expect(normalized).not.toBeNull()
    const qs = normalized!.questions_view ?? []
    expect(qs.map((q) => q.key)).toEqual([
      'world_change',
      'transmission',
      'expectation',
      'pricing',
      'regime_break',
    ])
    expect(qs.map((q) => q.title)).toEqual(QUESTION_TITLES.map((q) => q.title))
    const expectation = qs.find((q) => q.key === 'expectation')!
    expect(expectation.status).toBe('insufficient')
    expect(expectation.claims).toEqual([])
    expect(expectation.missing).toEqual(['数据缺失'])
    const regime = qs.find((q) => q.key === 'regime_break')!
    expect(regime.missing).toEqual(['数据缺失'])
    expect(qs.find((q) => q.key === 'transmission')?.transmission_depth).toEqual({
      depth: 'mechanism',
      self_assessed: false,
      chain: ['a', 'b', 'c'],
    })
  })

  it('字段缺失/脏值不抛异常，给安全默认值', () => {
    const normalized = normalizeFiveQuestions({
      questions_view: [
        { key: 'world_change', claims: 'bad', missing: 123, status: 42, sources: 'x' },
        { key: 'transmission', transmission_depth: { depth: 1, chain: 'bad' } },
        { key: 'pricing', pricing: 'bad' },
      ],
      conflicts: 'bad',
      sources: 'bad',
      refutation: 'bad',
      parent_judgment_ids: 'bad',
    })
    expect(normalized).not.toBeNull()
    const qs = normalized!.questions_view ?? []
    expect(qs).toHaveLength(5)
    expect(qs[0].claims).toEqual([])
    expect(qs[0].missing).toEqual([])
    expect(qs[0].sources).toEqual([])
    expect(qs[1].transmission_depth).toBeUndefined()
    expect(qs[3].pricing).toBeUndefined()
    expect(normalized!.conflicts).toEqual([])
    expect(normalized!.sources).toEqual([])
    expect(normalized!.refutation).toBeNull()
    expect(normalized!.parent_judgment_ids).toEqual([])
    expect(normalized!.date).toBe('')
    expect(normalized!.judgment_id).toBe('')
    expect(normalized!.questions_view?.find((q) => q.key === 'pricing')).toBeTruthy()
  })

  it('容错保留正常 references/sources/conflicts', () => {
    const normalized = normalizeFiveQuestions(makeFiveQuestionsPayload())
    expect(normalized).not.toBeNull()
    expect(normalized!.questions_view).toHaveLength(5)
    expect(normalized!.sources).toHaveLength(2)
    expect(normalized!.conflicts).toHaveLength(1)
    expect(normalized!.refutation?.overall_verdict).toBe('weakened')
    expect(normalized!.parent_judgment_ids).toEqual(['morning:2026-12-17'])
  })
})

describe('状态文案', () => {
  it('四态 + 未知', () => {
    expect(statusLabel('confirmed')).toBe('已答')
    expect(statusLabel('hypothesis')).toBe('假设')
    expect(statusLabel('insufficient')).toBe('暂不可答')
    expect(statusLabel('not_applicable')).toBe('不适用')
    expect(statusLabel(null)).toBe('未知')
    expect(statusLabel(undefined)).toBe('未知')
    expect(statusLabel('weird')).toBe('未知')
  })
})

describe('FB-2 Q3 主动诚实文案（不裸露机器码）', () => {
  it('机器码 + 中文缺口句：输出主动不答文案，仅保留人话', () => {
    const payload = makeFiveQuestionsPayload()
    const text = expectationHonestyText(itemOf(payload, 'expectation'))
    expect(text).toContain('主动不答')
    expect(text).toContain('暂不可答')
    expect(text).toContain('官方首发证据来源尚未接入，本批不投影预期证据')
    expect(text).not.toContain('official_release_proof_unavailable')
  })

  it('missing 只有机器码：翻译成中文，不裸露下划线机器码', () => {
    const item: FiveQuestionView = {
      key: 'expectation',
      status: 'insufficient',
      claims: [],
      missing: ['official_release_proof_unavailable'],
      sources: [],
    }
    const text = expectationHonestyText(item)
    expect(text).toContain('缺官方首发证明')
    expect(text).toContain('暂不可答')
    expect(text).not.toContain('official_release_proof_unavailable')
  })

  it('missing 只有未知机器码或为空：回退官方首发证据未接入说明', () => {
    const unknownCode: FiveQuestionView = {
      key: 'expectation',
      status: 'insufficient',
      claims: [],
      missing: ['some_future_blocker_code'],
      sources: [],
    }
    const emptyMissing: FiveQuestionView = {
      key: 'expectation',
      status: 'insufficient',
      claims: [],
      missing: [],
      sources: [],
    }
    const t1 = expectationHonestyText(unknownCode)
    const t2 = expectationHonestyText(emptyMissing)
    expect(t1).toContain('官方首发证据来源尚未接入')
    expect(t1).toContain('暂不可答')
    expect(t1).not.toContain('some_future_blocker_code')
    expect(t2).toContain('官方首发证据来源尚未接入')
    expect(t2).toContain('暂不可答')
  })

  it('通用 missing 人话过滤：翻译已知码、丢弃未知机器码、保留中文', () => {
    expect(humanizeMissing(['official_release_proof_unavailable', '中文缺口说明', 'future_code_x'])).toEqual([
      '缺官方首发证明',
      '中文缺口说明',
    ])
    expect(humanizeMissing(['future_code_x'])).toEqual([])
    expect(missingLines({ key: 'world_change', status: 'insufficient', claims: [], missing: ['future_code_x'] })).toEqual([
      '暂缺可读依据说明',
    ])
    expect(missingLines({ key: 'expectation', status: 'insufficient', claims: [], missing: ['official_release_proof_unavailable'] })).toEqual([])
  })
})

describe('FB-4 传导深度三档与降级提示', () => {
  it('三档文案/语义类/提示各不相同', () => {
    expect(depthLabel('flow')).toBe('已到资金层')
    expect(depthLabel('mechanism')).toBe('仅机制')
    expect(depthLabel('fact')).toBe('仅事实')
    expect(depthLabel(undefined)).toBe('未知')

    expect(depthTone('flow')).toBe('flow')
    expect(depthTone('mechanism')).toBe('mechanism')
    expect(depthTone('fact')).toBe('fact')
    expect(depthTone('whatever')).toBe('unknown')

    expect(depthHint('flow')).toContain('已传导到资金层面')
    expect(depthHint('fact')).toContain('分析较浅')
    expect(depthHint('mechanism')).not.toContain('分析较浅')
    expect(depthHint('mechanism')).toContain('机制')
    expect(depthHint(undefined)).toBe('')
  })

  it('传导链只取 transmission_depth.chain，不把 claims 编造成链', () => {
    const withChain: FiveQuestionView = {
      key: 'transmission',
      status: 'confirmed',
      claims: [{ claim_id: 'c1', statement: 'claims 里的结论不应变成链节点', status: 'confirmed' }],
      missing: [],
      sources: [],
      transmission_depth: { depth: 'mechanism', self_assessed: false, chain: ['a', 'b', 'c'] },
    }
    expect(transmissionChain(withChain)).toEqual(['a', 'b', 'c'])

    const noChain: FiveQuestionView = {
      key: 'transmission',
      status: 'confirmed',
      claims: [{ claim_id: 'c1', statement: '资金回流成长股', status: 'confirmed' }],
      missing: [],
      sources: [],
      transmission_depth: { depth: 'fact', self_assessed: false, chain: [] },
    }
    expect(transmissionChain(noChain)).toEqual([])
    expect(transmissionChain({ key: 'transmission', status: 'insufficient', claims: [], missing: ['数据缺失'] })).toEqual([])
  })

  it('自评与校验不一致时给出降级说明', () => {
    const downgraded: FiveQuestionView = {
      key: 'transmission',
      status: 'confirmed',
      claims: [],
      missing: [],
      sources: [],
      transmission_depth: { depth: 'mechanism', self_assessed: true, chain: ['a', 'b', 'c'] },
    }
    expect(depthDowngradeNote(downgraded)).toContain('模型自评与关键词校验不一致，已按规则降级')
    expect(
      depthDowngradeNote({
        ...downgraded,
        transmission_depth: { depth: 'fact', self_assessed: true, chain: ['a'] },
      }),
    ).toContain('模型自评与关键词校验不一致，已按规则降级')
    // 防御：自评 false 但深度是 flow（不应出现的数据）也给提示
    expect(
      depthDowngradeNote({
        ...downgraded,
        transmission_depth: { depth: 'flow', self_assessed: false, chain: ['a', 'b', 'c'] },
      }),
    ).not.toBe('')
    expect(
      depthDowngradeNote({
        ...downgraded,
        transmission_depth: { depth: 'mechanism', self_assessed: false, chain: ['a', 'b', 'c'] },
      }),
    ).toBe('')
    expect(
      depthDowngradeNote({
        ...downgraded,
        transmission_depth: { depth: 'flow', self_assessed: true, chain: ['a', 'b', 'c'] },
      }),
    ).toBe('')
    expect(depthDowngradeNote({ key: 'transmission', status: 'confirmed', claims: [], missing: [] })).toBe('')
  })
})

describe('FB-6 精确百分比检测与拦截', () => {
  it('命中精确占比表述', () => {
    expect(containsPrecisePricingPercentage('已反映 70%')).toBe(true)
    expect(containsPrecisePricingPercentage('反映了 65.5%')).toBe(true)
    expect(containsPrecisePricingPercentage('已定价 60%')).toBe(true)
    expect(containsPrecisePricingPercentage('定价 80%')).toBe(true)
    expect(containsPrecisePricingPercentage('priced in 70%')).toBe(true)
    expect(containsPrecisePricingPercentage('Priced in 70%')).toBe(true)
    // 与后端 V19 扩展关键词口径一致：已计入/计入/包含/已含
    expect(containsPrecisePricingPercentage('价格已计入 65% 的降息预期')).toBe(true)
    expect(containsPrecisePricingPercentage('包含 65%')).toBe(true)
    expect(containsPrecisePricingPercentage('已含 55%')).toBe(true)
  })

  it('未命中的正常表述/空值不误拦', () => {
    expect(containsPrecisePricingPercentage('降息 25bp 的基准情形')).toBe(false)
    expect(containsPrecisePricingPercentage('点阵图显示明年少于 2 次降息')).toBe(false)
    expect(containsPrecisePricingPercentage('短期不宜过度解读，涨幅 3% 属于正常波动')).toBe(false)
    // 不误伤 bp / 纯事实百分比
    expect(containsPrecisePricingPercentage('降息25bp')).toBe(false)
    expect(containsPrecisePricingPercentage('沪深300 -7.05%')).toBe(false)
    expect(containsPrecisePricingPercentage('')).toBe(false)
    expect(containsPrecisePricingPercentage(null)).toBe(false)
    expect(containsPrecisePricingPercentage(undefined)).toBe(false)
  })

  it('sanitizePricingText 命中替换为拦截提示并标记 blocked', () => {
    expect(sanitizePricingText('已反映 70%')).toEqual({
      text: '涉及精确占比的表述已被拦截',
      blocked: true,
    })
    expect(sanitizePricingText('  降息 25bp 的基准情形  ')).toEqual({
      text: '降息 25bp 的基准情形',
      blocked: false,
    })
    expect(sanitizePricingText(null)).toEqual({ text: '', blocked: false })
    expect(sanitizePricingText(undefined)).toEqual({ text: '', blocked: false })
  })
})

describe('FB-7 来源与血缘', () => {
  it('按 evidence_id 映射来源；缺失则空数组；空值不抛', () => {
    const payload = makeFiveQuestionsPayload()
    const world = itemOf(payload, 'world_change')
    const sources = sourcesForItem(world, payload)
    expect(sources.map((s) => s.evidence_id)).toEqual(['EVID_1'])
    expect(sources[0].title).toBe('央行开展 5000 亿元 MLF 操作')

    const none: FiveQuestionView = { key: 'expectation', status: 'insufficient', claims: [], missing: [], sources: [] }
    expect(sourcesForItem(none, payload)).toEqual([])
    expect(sourcesForItem({ key: 'world_change', status: 'confirmed', claims: [], missing: [], sources: ['EVID_X'] }, payload)).toEqual([])
    expect(sourcesForItem(world, { ...payload, sources: undefined })).toEqual([])
  })

  it('上游研判行文案', () => {
    expect(parentJudgmentText(makeFiveQuestionsPayload())).toBe('上游研判：morning:2026-12-17')
    expect(parentJudgmentText(makeFiveQuestionsPayload({ parent_judgment_ids: [] }))).toBe('')
    expect(parentJudgmentText(makeFiveQuestionsPayload({ parent_judgment_ids: undefined }))).toBe('')
    expect(
      parentJudgmentText(makeFiveQuestionsPayload({ parent_judgment_ids: ['morning:2026-12-17', 'midday:2026-12-17'] })),
    ).toBe('上游研判：morning:2026-12-17、midday:2026-12-17')
  })
})

describe('FB-8 分歧文案', () => {
  it('parties 翻译成五问中文简称并拼接 reason/resolution', () => {
    expect(conflictPartiesText(['transmission', 'pricing'])).toBe('传导 vs 定价')
    expect(conflictPartiesText(['world_change'])).toBe('世界变化')
    expect(conflictPartiesText(undefined)).toBe('')

    const text = conflictText({
      kind: 'transmission_vs_pricing',
      parties: ['transmission', 'pricing'],
      resolution: '保留分歧并降级',
      reason: 'Q2 指向资金回流成长股，但 Q4 认为已充分反映降息预期',
    })
    expect(text).toContain('传导')
    expect(text).toContain('定价')
    expect(text).toContain('Q2 指向资金回流成长股')
    expect(text).toContain('保留分歧并降级')
  })
})

describe('反对意见文案与覆盖范围', () => {
  it('整体四态标签与语义类', () => {
    expect(refutationVerdictLabel('overturned')).toBe('被推翻')
    expect(refutationVerdictLabel('weakened')).toBe('被削弱')
    expect(refutationVerdictLabel('upheld')).toBe('成立')
    expect(refutationVerdictLabel('inconclusive')).toBe('无法判断')
    expect(refutationVerdictLabel(undefined)).toBe('无法判断')

    expect(refutationVerdictTone('overturned')).toBe('overturned')
    expect(refutationVerdictTone('weakened')).toBe('weakened')
    expect(refutationVerdictTone('upheld')).toBe('upheld')
    expect(refutationVerdictTone('inconclusive')).toBe('inconclusive')
    expect(new Set([
      refutationVerdictTone('overturned'),
      refutationVerdictTone('weakened'),
      refutationVerdictTone('upheld'),
      refutationVerdictTone('inconclusive'),
    ]).size).toBe(4)
  })

  it('逐条判定标签与语义类', () => {
    expect(claimRefutationLabel('overturned')).toBe('被推翻')
    expect(claimRefutationLabel('weakened')).toBe('被削弱')
    expect(claimRefutationLabel('unknown')).toBe('无法判断')
    expect(claimRefutationTone('overturned')).toBe('overturned')
    expect(claimRefutationTone('weakened')).toBe('weakened')
    expect(claimRefutationTone('unknown')).toBe('inconclusive')
  })

  it('覆盖范围转人话', () => {
    const coverage: RefutationCoverage = {
      total: 12,
      admitted: 10,
      excluded: { unverified: 2 },
      start: '2026-12-17T01:00:00Z',
      end: '2026-12-17T07:00:00Z',
      cutoff: '2026-12-17T07:30:00Z',
    }
    expect(coverageText(coverage)).toBe('仅基于 10 条自有证据（共 12 条，排除 2 条未验证），未含搜索结果')
    expect(coverageText({ total: 12, admitted: 12, excluded: {} })).toBe('仅基于 12 条自有证据（共 12 条），未含搜索结果')
    expect(coverageText({ total: 12, admitted: 10, excluded: { published_at_precision_unverified: 2 } })).toContain(
      '排除 2 条发布时间未核实',
    )
    // engine.py 实际使用的 excluded 键：unverified / time（不能拼接成英文机器键）
    expect(coverageText({ total: 5, admitted: 3, excluded: { unverified: 1, time: 1 } })).toBe(
      '仅基于 3 条自有证据（共 5 条，排除 2 条未验证/时间不符），未含搜索结果',
    )
    expect(coverageText(null)).toBe('未提供覆盖范围')

    const windowText = coverageWindowText(coverage)
    expect(windowText).toContain('2026-12-17 09:00')
    expect(windowText).toContain('2026-12-17 15:30')
  })

  it('失效条件时间格式化：ISO 时间转上海时间，纯日期原样保留', () => {
    const isoText = invalidIfText({
      condition: '北向净流入连续 3 日为正',
      window: '3 个交易日',
      verify_at: '2026-12-22T01:00:00+08:00',
    })
    expect(isoText).toContain('条件：北向净流入连续 3 日为正')
    expect(isoText).toContain('观察窗口：3 个交易日')
    expect(isoText).toContain('验证日：2026-12-22 01:00')
    expect(isoText).not.toContain('T01:00:00')

    const dateOnly = invalidIfText({ condition: 'x', verify_at: '2026-12-22' })
    expect(dateOnly).toContain('验证日：2026-12-22')
  })
})
