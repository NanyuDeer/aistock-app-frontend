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
  conclusionSummary,
  conflictPartiesText,
  conflictText,
  containsPrecisePricingPercentage,
  coverageText,
  crossPeriodText,
  coverageWindowText,
  depthDowngradeNote,
  depthHint,
  depthLabel,
  depthTone,
  displayClaims,
  expectationHonestyText,
  humanizeMachineText,
  humanizeMissing,
  humanizeNotification,
  humanizeProvider,
  invalidIfText,
  missingLines,
  normalizeFiveQuestions,
  parentJudgmentText,
  refutationVerdictLabel,
  refutationVerdictTone,
  sanitizePricingText,
  sourceAdmissionLabel,
  sourceDetailLines,
  sourceDetailText,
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
    expect(text).toContain('官方首发证据来源尚未接入')
    // 内部行话（本批/投影/影子/台账）不上屏
    expect(text).not.toMatch(/本批|投影|影子|台账/)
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

describe('裸字段/机器词中文化', () => {
  it('admission 映射：ok/partial/failed 转中文，未知值不展示', () => {
    expect(sourceAdmissionLabel('ok')).toBe('已通过')
    expect(sourceAdmissionLabel('partial')).toBe('部分通过')
    expect(sourceAdmissionLabel('failed')).toBe('未通过')
    expect(sourceAdmissionLabel('weird_status')).toBe('')
    expect(sourceAdmissionLabel(null)).toBe('')
    expect(sourceAdmissionLabel(undefined)).toBe('')
  })

  it('humanizeProvider 映射已知检索工具，tushare 可读化，未知去掉下划线机器码', () => {
    expect(humanizeProvider('tavily_domestic_policy')).toBe('境内政策检索')
    expect(humanizeProvider('tavily_finance_search')).toBe('财经检索')
    expect(humanizeProvider('anysearch')).toBe('公开检索')
    expect(humanizeProvider('jin10')).toBe('金十')
    expect(humanizeProvider('tushare:daily_basic')).toBe('Tushare daily basic')
    expect(humanizeProvider('some_vendor_api')).toBe('some vendor api')
    expect(humanizeProvider('warehouse')).toBe('warehouse')
    expect(humanizeProvider(null)).toBe('')
  })

  it('来源详情/摘要走 admission + provider 映射，不再出现「准入 ok」', () => {
    const source = {
      evidence_id: 'EVID_X',
      kind: 'news',
      provider: 'tavily_domestic_policy',
      title: '政策落地',
      url: null,
      occurred_at: null,
      published_at: null,
      fetched_at: null,
      admission: 'ok',
      quality: 'high',
    }
    const lines = sourceDetailLines(source)
    expect(lines).toContain('标题：政策落地')
    const meta = lines.find((line) => line.startsWith('来源')) ?? ''
    expect(meta).toContain('来源 境内政策检索')
    expect(meta).toContain('准入 已通过')
    expect(meta).not.toContain('准入 ok')
    expect(meta).not.toContain('tavily_domestic_policy')
    const text = sourceDetailText(source)
    expect(text).toContain('准入 已通过')
    expect(text).not.toContain('准入 ok')
    // 未知 admission 不展示（不裸露英文）
    const unknownMeta = sourceDetailLines({ ...source, admission: 'mystery' }).find((line) =>
      line.startsWith('来源'),
    ) ?? ''
    expect(unknownMeta).not.toContain('准入')
  })

  it('humanizeNotification：置信度高中低 + 括号内检索工具码中文化', () => {
    expect(
      humanizeNotification('【收盘溯源】2026-12-10：指数震荡，置信度：medium'),
    ).toBe('【收盘溯源】2026-12-10：指数震荡，置信度：中')
    expect(humanizeNotification('置信度：high')).toBe('置信度：高')
    expect(humanizeNotification('置信度: low')).toBe('置信度：低')
    const withTool = humanizeNotification(
      '【收盘溯源】2026-12-10：政策落地，置信度：medium（tavily_domestic_policy），资金面改善(anysearch)',
    )
    expect(withTool).toContain('置信度：中')
    expect(withTool).toContain('境内政策检索')
    expect(withTool).toContain('公开检索')
    expect(withTool).toContain('政策落地')
    expect(withTool).toContain('资金面改善')
    expect(withTool).not.toContain('tavily_domestic_policy')
    expect(withTool).not.toContain('anysearch')
    expect(withTool).not.toContain('medium')
    expect(humanizeNotification('预警：tavily_finance_search 发现异常')).toContain('财经检索')
    expect(humanizeNotification('')).toBe('')
    expect(humanizeNotification(null)).toBe('')
  })

  it('humanizeMachineText：候选类别 id 与结论词中文化（兼容中文紧邻）', () => {
    expect(
      humanizeMachineText('主因 industry_technology_supply 与备选 market_positioning_liquidity 因果链分歧'),
    ).toBe('主因 产业与技术供给 与备选 市场定位与资金面 因果链分歧')
    expect(humanizeMachineText('domestic_macro_policy 对 global_risk_liquidity')).toBe(
      '国内宏观与政策 对 全球风险与流动性',
    )
    expect(humanizeMachineText('结论 upheld')).toBe('结论 成立')
    expect(humanizeMachineText('整体维持upheld')).toBe('整体维持成立')
    expect(humanizeMachineText('INCONCLUSIVE')).toBe('无法判断')
    expect(humanizeMachineText('overturned；weakened')).toBe('被推翻；被削弱')
    expect(humanizeMachineText('无机器词的中文')).toBe('无机器词的中文')
    expect(humanizeMachineText(null)).toBe('')
  })

  it('Q3/Q5 内部行话（影子/本批/台账/投影）映射成用户可读', () => {
    expect(
      humanizeMissing([
        '本批不接入宏观预期台账（影子只做日链投影）',
        '官方首发证据来源尚未接入，本批不投影预期证据',
      ]),
    ).toEqual(['暂未接入宏观预期数据源', '官方首发证据来源尚未接入'])
    expect(
      humanizeMissing(['official_release_proof_unavailable', '中文缺口说明', 'future_code_x']),
    ).toEqual(['缺官方首发证明', '中文缺口说明'])
    const internalOnly: FiveQuestionView = {
      key: 'expectation',
      status: 'insufficient',
      claims: [],
      missing: ['official_release_proof_unavailable', '官方首发证据来源尚未接入，本批不投影预期证据'],
      sources: [],
    }
    expect(expectationHonestyText(internalOnly)).toBe('主动不答 · 官方首发证据来源尚未接入，暂不可答')
    const ledgerOnly: FiveQuestionView = {
      key: 'expectation',
      status: 'insufficient',
      claims: [],
      missing: ['本批不接入宏观预期台账（影子只做日链投影）'],
      sources: [],
    }
    const ledgerText = expectationHonestyText(ledgerOnly)
    expect(ledgerText).toContain('暂未接入宏观预期数据源')
    expect(ledgerText).not.toMatch(/影子|本批|台账|投影/)
  })

  it('conflictText 对 reason/resolution 做机器词中文化，parties 逻辑不变', () => {
    const text = conflictText({
      kind: 'transmission_vs_pricing',
      parties: ['transmission', 'pricing'],
      reason: '主因 industry_technology_supply 与备选 market_positioning_liquidity 冲突，整体维持upheld',
      resolution: '保留分歧 inconclusive',
    })
    expect(text).toContain('传导 vs 定价')
    expect(text).toContain('产业与技术供给')
    expect(text).toContain('市场定位与资金面')
    expect(text).toContain('成立')
    expect(text).not.toContain('industry_technology_supply')
    expect(text).not.toContain('market_positioning_liquidity')
    expect(text).not.toContain('upheld')
    expect(text).not.toContain('inconclusive')
  })
})

describe('展示层去重（原始 claims 不改）', () => {
  it('Q4 合并模板重复 claim 被过滤，其他 claim 保留且原始数据不动', () => {
    const item: FiveQuestionView = {
      key: 'pricing',
      status: 'hypothesis',
      pricing: { priced_in: 'a', not_priced_in: 'b', repricing_trigger: 'c' },
      claims: [
        {
          claim_id: 'dup_pricing',
          statement: '价格已含：降息 25bp；尚未计入：降息 50bp；重定价触发：点阵图',
          status: 'hypothesis',
        },
        { claim_id: 'keep_pricing', statement: '降息预期已计入 65% 的空间', status: 'hypothesis' },
      ],
      missing: [],
      sources: [],
    }
    const visible = displayClaims(item)
    expect(visible.map((c) => c.claim_id)).toEqual(['keep_pricing'])
    expect(item.claims).toHaveLength(2)

    // 没有 pricing 三小块时不过滤（不误伤）
    const noPricing: FiveQuestionView = { ...item, pricing: undefined }
    expect(displayClaims(noPricing).map((c) => c.claim_id)).toEqual(['dup_pricing', 'keep_pricing'])
  })

  it('Q2 与 chain 拼接重复的 claim 被过滤，其他保留且无 chain 不过滤', () => {
    const chain = ['美联储降息预期升温', '美债收益率下行', '北向资金回流', '成长股估值修复']
    const item: FiveQuestionView = {
      key: 'transmission',
      status: 'confirmed',
      transmission_depth: { depth: 'flow', self_assessed: true, chain },
      claims: [
        { claim_id: 'dup_equal', statement: chain.join('→'), status: 'confirmed' },
        { claim_id: 'dup_contains', statement: `传导链：${chain.join(' → ')}`, status: 'confirmed' },
        { claim_id: 'keep_trans', statement: '资金回流成长股，成长股估值修复', status: 'confirmed' },
      ],
      missing: [],
      sources: [],
    }
    const visible = displayClaims(item)
    expect(visible.map((c) => c.claim_id)).toEqual(['keep_trans'])
    expect(item.claims).toHaveLength(3)

    const noChain: FiveQuestionView = {
      ...item,
      transmission_depth: { depth: 'fact', self_assessed: false, chain: [] },
    }
    expect(displayClaims(noChain).map((c) => c.claim_id)).toEqual(['dup_equal', 'dup_contains', 'keep_trans'])
  })

  it('Q2 箭头拼接 claim 与 chain 节点文字不完全一致时同样过滤，非箭头 claim 保留', () => {
    const chain = ['美联储降息预期升温', '美债收益率下行', '北向资金回流', '成长股估值修复']
    const item: FiveQuestionView = {
      key: 'transmission',
      status: 'confirmed',
      transmission_depth: { depth: 'flow', self_assessed: true, chain },
      claims: [
        {
          claim_id: 'dup_projection_cn',
          statement: '美联储降息预期升温 → 美债收益率回落 → 北向资金净流入 → 成长股反弹',
          status: 'confirmed',
        },
        {
          claim_id: 'dup_projection_ascii',
          statement: '美联储降息预期升温 -> 美债收益率下行 -> 北向资金回流',
          status: 'confirmed',
        },
        { claim_id: 'keep_trans', statement: '资金回流成长股，成长股估值修复', status: 'confirmed' },
      ],
      missing: [],
      sources: [],
    }
    expect(displayClaims(item).map((c) => c.claim_id)).toEqual(['keep_trans'])
    expect(item.claims).toHaveLength(3)

    // 只有 1 个 chain 节点（有真实 chain 但无箭头）时，含箭头的投影 claim 仍应隐藏
    const singleChain: FiveQuestionView = {
      ...item,
      transmission_depth: { depth: 'fact', self_assessed: false, chain: ['单环线索'] },
    }
    expect(displayClaims(singleChain).map((c) => c.claim_id)).toEqual(['keep_trans'])
  })
})

describe('attribution 归一化与研判结论 conclusionSummary', () => {
  it('normalizeFiveQuestions 容错解析 attribution：缺失/非对象→undefined，字段类型校验 string/null', () => {
    expect(normalizeFiveQuestions({ schema_version: 'five_questions.v1', questions_view: [] })!.attribution).toBeUndefined()
    for (const bad of ['oops', 42, [], null, true]) {
      const normalized = normalizeFiveQuestions({
        schema_version: 'five_questions.v1',
        attribution: bad,
        questions_view: [],
      })
      expect(normalized!.attribution).toBeUndefined()
    }
    const normalized = normalizeFiveQuestions({
      schema_version: 'five_questions.v1',
      attribution: {
        status: ' hypothesis ',
        confidence: 42,
        primary_chain_id: 'market_positioning_liquidity',
        alternative_chain_id: null,
        primary_verdict: '  资金面主导  ',
        junk_field: 'ignored',
      },
      questions_view: [],
    })
    expect(normalized!.attribution).toEqual({
      status: 'hypothesis',
      primary_chain_id: 'market_positioning_liquidity',
      alternative_chain_id: null,
      primary_verdict: '资金面主导',
    })
    // 字段类型全非法时不产出空壳 attribution
    expect(
      normalizeFiveQuestions({
        schema_version: 'five_questions.v1',
        attribution: { status: 1, confidence: null, primary_chain_id: 2, primary_verdict: [] },
        questions_view: [],
      })!.attribution,
    ).toBeUndefined()
  })

  it('confirmed + primary：状态/主因/置信度/验证日/结论正文齐全且无裸 id', () => {
    const normalized = normalizeFiveQuestions(
      makeFiveQuestionsPayload({
        attribution: {
          status: 'confirmed',
          confidence: 'high',
          primary_chain_id: 'market_positioning_liquidity',
          alternative_chain_id: null,
          primary_verdict: '资金面主导',
        },
        judgment: {
          judgment_id: 'review:2026-12-17',
          thesis: '  资金面改善推动指数放量上行  ',
          attribution_status: 'confirmed',
          verify_at: '2026-12-22',
          market_move: { confidence: 'high' },
        },
      }),
    )!
    const summary = conclusionSummary(normalized)
    expect(summary.visible).toBe(true)
    expect(summary.thesis).toBe('资金面改善推动指数放量上行')
    expect(summary.statusLabel).toBe('已确认')
    expect(summary.statusTone).toBe('confirmed')
    expect(summary.primaryLine).toBe('主因：市场定位与资金面')
    expect(summary.confidenceLabel).toBe('高')
    expect(summary.verifyAtLabel).toBe('2026-12-22')
    expect(summary.hypothesisNote).toBe('')
    const rendered = `${summary.thesis}${summary.statusLabel}${summary.primaryLine}${summary.confidenceLabel}`
    expect(rendered).not.toContain('market_positioning_liquidity')
  })

  it('hypothesis + alternative：主因待确认、置信度回退 market_move、ISO 验证日只留日期、thesis 回退 primary_verdict', () => {
    const normalized = normalizeFiveQuestions(
      makeFiveQuestionsPayload({
        attribution: {
          status: 'hypothesis',
          primary_chain_id: null,
          alternative_chain_id: 'industry_technology_supply',
          primary_verdict: '也可能是产业供给端驱动',
        },
        judgment: {
          judgment_id: 'review:2026-12-17',
          verify_at: '2026-12-22T01:00:00+08:00',
          market_move: { confidence: 'medium' },
        },
      }),
    )!
    const summary = conclusionSummary(normalized)
    expect(summary.visible).toBe(true)
    expect(summary.thesis).toBe('也可能是产业供给端驱动')
    expect(summary.statusLabel).toBe('假设（待确认）')
    expect(summary.statusTone).toBe('hypothesis')
    expect(summary.primaryLine).toBe('备选主因：产业与技术供给（主因待确认）')
    expect(summary.confidenceLabel).toBe('中')
    expect(summary.verifyAtLabel).toBe('2026-12-22')
    expect(summary.verifyAtLabel).not.toContain('T')
    expect(summary.hypothesisNote).toBe('当前为假设级结论，尚待验证')
    const rendered = `${summary.thesis}${summary.primaryLine}`
    expect(rendered).not.toContain('industry_technology_supply')
  })

  it('hypothesis 无 primary/alternative：显示主因未确认，仍可展示状态与置信度', () => {
    const normalized = normalizeFiveQuestions(
      makeFiveQuestionsPayload({
        attribution: { status: 'hypothesis', confidence: 'low' },
        judgment: { judgment_id: 'review:2026-12-17' },
      }),
    )!
    const summary = conclusionSummary(normalized)
    expect(summary.visible).toBe(true)
    expect(summary.statusLabel).toBe('假设（待确认）')
    expect(summary.statusTone).toBe('hypothesis')
    expect(summary.primaryLine).toBe('主因：未确认')
    expect(summary.confidenceLabel).toBe('低')
    expect(summary.verifyAtLabel).toBe('')
    expect(summary.thesis).toBe('')
    expect(summary.hypothesisNote).toBe('当前为假设级结论，尚待验证')
  })

  it('not_applicable / insufficient 状态文案与语义色', () => {
    const notApplicable = conclusionSummary(
      normalizeFiveQuestions(
        makeFiveQuestionsPayload({
          attribution: { status: 'not_applicable', primary_chain_id: 'domestic_macro_policy' },
          judgment: {},
        }),
      ),
    )
    expect(notApplicable.statusLabel).toBe('不适用')
    expect(notApplicable.statusTone).toBe('neutral')
    expect(notApplicable.primaryLine).toBe('未检测到显著市场现象')

    const insufficient = conclusionSummary(
      normalizeFiveQuestions(
        makeFiveQuestionsPayload({ attribution: { status: 'insufficient' }, judgment: {} }),
      ),
    )
    expect(insufficient.statusLabel).toBe('证据不足')
    expect(insufficient.statusTone).toBe('insufficient')
    expect(insufficient.primaryLine).toBe('主因：未确认')
  })

  it('旧 payload 无 attribution 且 judgment 为空：结论块不可见；仅 judgment_id 的旧数据也不可见', () => {
    const trulyEmpty = conclusionSummary(
      normalizeFiveQuestions({ schema_version: 'five_questions.v1', date: '2026-12-17', judgment: {}, questions_view: [] }),
    )
    expect(trulyEmpty.visible).toBe(false)
    expect(trulyEmpty.statusLabel).toBe('未知')
    expect(trulyEmpty.statusTone).toBe('neutral')
    expect(trulyEmpty.primaryLine).toBe('主因：未确认')
    expect(trulyEmpty.confidenceLabel).toBe('')
    expect(trulyEmpty.verifyAtLabel).toBe('')

    const onlyId = conclusionSummary(
      normalizeFiveQuestions(
        makeFiveQuestionsPayload({ attribution: undefined, judgment: { judgment_id: 'review:2026-12-17' } }),
      ),
    )
    expect(onlyId.visible).toBe(false)
    expect(conclusionSummary(null).visible).toBe(false)
  })

  it('attribution 缺失但 judgment 有结论字段时仍展示（回退 judgment.attribution_status / market_move / verify_at）', () => {
    const normalized = normalizeFiveQuestions(
      makeFiveQuestionsPayload({
        attribution: undefined,
        judgment: {
          thesis: '旧报告正文结论',
          attribution_status: 'confirmed',
          verify_at: '2026-12-22',
          market_move: { confidence: 'high' },
        },
      }),
    )!
    expect(normalized.attribution).toBeUndefined()
    const summary = conclusionSummary(normalized)
    expect(summary.visible).toBe(true)
    expect(summary.thesis).toBe('旧报告正文结论')
    expect(summary.statusLabel).toBe('已确认')
    expect(summary.statusTone).toBe('confirmed')
    expect(summary.primaryLine).toBe('主因：未确认')
    expect(summary.confidenceLabel).toBe('高')
    expect(summary.verifyAtLabel).toBe('2026-12-22')
  })

  it('未知状态/主因 id/置信度不裸露机器码', () => {
    const summary = conclusionSummary(
      normalizeFiveQuestions(
        makeFiveQuestionsPayload({
          attribution: {
            status: 'mystery_status',
            primary_chain_id: 'custom_flow_chain',
            confidence: 'extreme',
          },
          judgment: {},
        }),
      ),
    )
    expect(summary.visible).toBe(true)
    expect(summary.statusLabel).toBe('未知')
    expect(summary.statusTone).toBe('neutral')
    expect(summary.primaryLine).toBe('主因：custom flow chain')
    expect(summary.primaryLine).not.toContain('_')
    expect(summary.confidenceLabel).toBe('')
  })
})

describe('跨期观察 driver_type 中文化', () => {
  it('reason 里的 transient_market/sector_rotation 不裸露英文枚举', () => {
    const text = crossPeriodText({
      label: 'temporary',
      window: 5,
      dates: ['2026-12-07'],
      missing_dates: [],
      reason:
        '历史上主导主因类别（transient_market）近 5 日出现 3 次，当前主因类别（sector_rotation）未延续',
    })
    expect(text).toContain('暂时扰动')
    expect(text).toContain('市场短期波动/情绪')
    expect(text).toContain('资金主线/风格轮动')
    expect(text).not.toContain('transient_market')
    expect(text).not.toContain('sector_rotation')
  })
})
