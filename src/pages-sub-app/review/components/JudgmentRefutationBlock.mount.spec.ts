import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import JudgmentRefutationBlock from './JudgmentRefutationBlock.vue'
import type { RefutationResultView } from '@/shared/api/modules/review'
import { makeFiveQuestionsPayload } from '../__fixtures__/five-questions.sample'

function payloadWithRefutation(refutation: RefutationResultView | null) {
  return makeFiveQuestionsPayload({ refutation })
}

describe('JudgmentRefutationBlock · 有反证', () => {
  it('标题 + 四态标签 + 整体说明 + 覆盖范围人话', () => {
    const wrapper = mount(JudgmentRefutationBlock, { props: { payload: makeFiveQuestionsPayload() } })
    expect(wrapper.text()).toContain('反对意见')
    const tag = wrapper.find('.jrb-tag')
    expect(tag.text()).toBe('被削弱')
    expect(tag.classes()).toContain('jrb-tag--weakened')
    expect(wrapper.text()).toContain('资金回流证据不足，成长股上涨也可能来自季末调仓')
    const coverage = wrapper.find('.jrb__coverage')
    expect(coverage.text()).toContain('仅基于 10 条自有证据（共 12 条，排除 2 条未验证），未含搜索结果')
    // 覆盖时间窗（上海时区人话）
    expect(coverage.text()).toContain('2026-12-17 09:00')
    expect(coverage.text()).toContain('2026-12-17 15:30')
  })

  it('逐条反证：claim_id + 判定标签 + reason + invalid_if + 替代解释单独块', () => {
    const wrapper = mount(JudgmentRefutationBlock, { props: { payload: makeFiveQuestionsPayload() } })
    const items = wrapper.findAll('.jrb-item')
    expect(items).toHaveLength(1)
    const item = items[0]
    expect(item.text()).toContain('claim_trans_1')
    expect(item.find('.jrb-tag').text()).toBe('被削弱')
    expect(item.text()).toContain('同期两融余额连续 5 日下降，资金未实际进场')
    const alt = item.find('.jrb-item__alt')
    expect(alt.exists()).toBe(true)
    expect(alt.text()).toContain('也可能是：也可能只是季末考核前的被动调仓')
    const invalid = item.find('.jrb-item__invalid')
    expect(invalid.exists()).toBe(true)
    expect(invalid.text()).toContain('北向净流入连续 3 日为正')
    expect(invalid.text()).toContain('3 个交易日')
    expect(invalid.text()).toContain('2026-12-22')
  })

  it('点击证据展开详情（标题/provider/时间/质量），再点收起', async () => {
    const wrapper = mount(JudgmentRefutationBlock, { props: { payload: makeFiveQuestionsPayload() } })
    expect(wrapper.find('.jrb-ev__detail').exists()).toBe(false)
    const row = wrapper.find('.jrb-ev__row')
    expect(row.text()).toContain('主板成交额与两融余额快照')
    await row.trigger('tap')
    const detail = wrapper.find('.jrb-ev__detail')
    expect(detail.exists()).toBe(true)
    expect(detail.text()).toContain('主板成交额与两融余额快照')
    expect(detail.text()).toContain('warehouse')
    expect(detail.text()).toContain('2026-12-17 15:05')
    expect(detail.text()).toContain('质量中')
    await row.trigger('tap')
    expect(wrapper.find('.jrb-ev__detail').exists()).toBe(false)
  })

  it('全文不含绿勾字符', () => {
    const wrapper = mount(JudgmentRefutationBlock, { props: { payload: makeFiveQuestionsPayload() } })
    expect(wrapper.text()).not.toMatch(/[✓✔]/)
  })

  it('整体四态标签可区分', () => {
    const cases: Array<[RefutationResultView['overall_verdict'], string, string]> = [
      ['overturned', '被推翻', 'jrb-tag--overturned'],
      ['weakened', '被削弱', 'jrb-tag--weakened'],
      ['upheld', '成立', 'jrb-tag--upheld'],
      ['inconclusive', '无法判断', 'jrb-tag--inconclusive'],
    ]
    for (const [verdict, label, cls] of cases) {
      const wrapper = mount(JudgmentRefutationBlock, {
        props: {
          payload: payloadWithRefutation({
            overall_verdict: verdict,
            overall_reason: '整体说明',
            evidence_ids: [],
            claim_refutations: [],
            coverage: { total: 12, admitted: 10, excluded: { unverified: 2 } },
          }),
        },
      })
      const tag = wrapper.find('.jrb-tag')
      expect(tag.text()).toBe(label)
      expect(tag.classes()).toContain(cls)
    }
  })

  it('整体说明/逐条原因/替代解释里的候选 id 与结论词中文化', () => {
    const payload = payloadWithRefutation({
      overall_verdict: 'upheld',
      overall_reason: '整体维持upheld，候选 industry_technology_supply 与 market_positioning_liquidity 存在分歧',
      evidence_ids: [],
      claim_refutations: [
        {
          claim_id: 'claim_x',
          verdict: 'weakened',
          reason: '反驳 inconclusive，原判 industry_technology_supply 被削弱',
          evidence_ids: [],
          alternative: '也可能是 market_positioning_liquidity 主导 overturned',
          invalid_if: null,
        },
      ],
      coverage: { total: 2, admitted: 2, excluded: {} },
    })
    const wrapper = mount(JudgmentRefutationBlock, { props: { payload } })
    expect(wrapper.text()).toContain('产业与技术供给')
    expect(wrapper.text()).toContain('市场定位与资金面')
    expect(wrapper.text()).toContain('成立')
    expect(wrapper.text()).not.toContain('industry_technology_supply')
    expect(wrapper.text()).not.toContain('market_positioning_liquidity')
    expect(wrapper.text()).not.toContain('upheld')
    expect(wrapper.text()).not.toContain('inconclusive')
    expect(wrapper.text()).not.toContain('overturned')
    const item = wrapper.find('.jrb-item')
    expect(item.text()).toContain('反驳 无法判断')
    expect(item.find('.jrb-item__alt').text()).toContain('被推翻')
  })

  it('证据详情 admission 中文化为「准入 已通过」，不出现「准入 ok」', async () => {
    const wrapper = mount(JudgmentRefutationBlock, { props: { payload: makeFiveQuestionsPayload() } })
    await wrapper.find('.jrb-ev__row').trigger('tap')
    const detail = wrapper.find('.jrb-ev__detail')
    expect(detail.text()).toContain('准入 已通过')
    expect(detail.text()).not.toContain('准入 ok')
    // 未知但无下划线的 provider 保留原样（warehouse），下划线机器码不出现
    expect(detail.text()).toContain('warehouse')
    expect(detail.text()).not.toMatch(/tavily_[a-z_]+/)
  })

  it('无逐条问题时显示「未发现明显反证」，不用绿勾', () => {
    const wrapper = mount(JudgmentRefutationBlock, {
      props: {
        payload: payloadWithRefutation({
          overall_verdict: 'upheld',
          overall_reason: '现有证据未构成明显反驳',
          evidence_ids: [],
          claim_refutations: [],
          coverage: { total: 12, admitted: 12, excluded: {} },
        }),
      },
    })
    expect(wrapper.text()).toContain('未发现明显反证')
    expect(wrapper.text()).not.toMatch(/[✓✔]/)
    expect(wrapper.findAll('.jrb-item')).toHaveLength(0)
  })
})

describe('JudgmentRefutationBlock · 无独立反证', () => {
  it('refutation=null 时显示 refutation_note', () => {
    const wrapper = mount(JudgmentRefutationBlock, {
      props: { payload: payloadWithRefutation(null) },
    })
    expect(wrapper.text()).toContain('反对意见')
    expect(wrapper.text()).toContain('仅基于 10 条自有证据，未含搜索结果')
    expect(wrapper.find('.jrb-tag').exists()).toBe(false)
    expect(wrapper.find('.jrb-item').exists()).toBe(false)
    expect(wrapper.text()).not.toMatch(/[✓✔]/)
  })

  it('refutation=null 且无 note 时显示本日未生成独立反证', () => {
    const payload = makeFiveQuestionsPayload({ refutation: null, refutation_note: '' })
    const wrapper = mount(JudgmentRefutationBlock, { props: { payload } })
    expect(wrapper.text()).toContain('本日未生成独立反证')
  })
})
