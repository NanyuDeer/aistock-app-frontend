import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import FiveQuestionsPanel from './FiveQuestionsPanel.vue'
import type { FiveQuestionsPayload } from '@/shared/api/modules/review'
import { makeFiveQuestionsPayload } from '../__fixtures__/five-questions.sample'

function withTransmissionDepth(
  depth: 'fact' | 'mechanism' | 'flow',
  selfAssessed: boolean,
  chain: string[],
): FiveQuestionsPayload {
  const payload = makeFiveQuestionsPayload()
  const q = payload.questions_view!.find((item) => item.key === 'transmission')!
  q.transmission_depth = { depth, self_assessed: selfAssessed, chain }
  return payload
}

describe('FiveQuestionsPanel · FB-1 五问固定占位', () => {
  it('按固定顺序渲染 5 个板块与中文问句标题', () => {
    const wrapper = mount(FiveQuestionsPanel, { props: { payload: makeFiveQuestionsPayload() } })
    const cards = wrapper.findAll('.fqp-card')
    expect(cards).toHaveLength(5)
    expect(wrapper.findAll('.fqp-card__title').map((n) => n.text())).toEqual([
      '世界在变什么',
      '怎么影响经济-产业-公司',
      '市场形成了什么预期',
      '价格里反映多少',
      '什么会打破平衡',
    ])
    expect(wrapper.text()).not.toContain('official_release_proof_unavailable')
  })

  it('服务端只给 3 项时仍然渲染 5 块并补占位', () => {
    const payload = makeFiveQuestionsPayload()
    payload.questions_view = payload.questions_view!.filter(
      (q) => q.key === 'world_change' || q.key === 'transmission' || q.key === 'pricing',
    )
    const wrapper = mount(FiveQuestionsPanel, { props: { payload } })
    expect(wrapper.findAll('.fqp-card')).toHaveLength(5)
    expect(wrapper.findAll('.fqp-card__title').map((n) => n.text())).toEqual([
      '世界在变什么',
      '怎么影响经济-产业-公司',
      '市场形成了什么预期',
      '价格里反映多少',
      '什么会打破平衡',
    ])
    // 补偿位（regime_break）显示缺口说明
    expect(wrapper.text()).toContain('数据缺失')
  })

  it('payload 为 null 时显示明确空态', () => {
    const wrapper = mount(FiveQuestionsPanel, { props: { payload: null } })
    expect(wrapper.text()).toContain('该日研判暂无五问数据')
    expect(wrapper.findAll('.fqp-card')).toHaveLength(0)
  })
})

describe('FiveQuestionsPanel · FB-2 Q3 主动诚实', () => {
  it('Q3 insufficient 灰色状态块 + 暂不可答 + 中文缺口说明（无机器码）', () => {
    const wrapper = mount(FiveQuestionsPanel, { props: { payload: makeFiveQuestionsPayload() } })
    const expectationCard = wrapper.findAll('.fqp-card')[2]
    expect(expectationCard.classes()).toContain('fqp-card--silent')
    const tag = expectationCard.find('.fqp-tag')
    expect(tag.text()).toBe('暂不可答')
    expect(expectationCard.find('.fqp-honest').exists()).toBe(true)
    expect(expectationCard.text()).toContain('系统选择不强行作答')
    expect(expectationCard.text()).toContain('主动不答')
    expect(expectationCard.text()).toContain('官方首发证据来源尚未接入，本批不投影预期证据')
    expect(wrapper.text()).not.toContain('official_release_proof_unavailable')
  })
})

describe('FiveQuestionsPanel · FB-3 传导链可视化', () => {
  it('chain 4 环渲染 4 个节点与 3 个箭头', () => {
    const wrapper = mount(FiveQuestionsPanel, { props: { payload: makeFiveQuestionsPayload() } })
    const card = wrapper.findAll('.fqp-card')[1]
    const nodes = card.findAll('.fqp-chain__node')
    expect(nodes).toHaveLength(4)
    expect(nodes.map((n) => n.text())).toEqual([
      '美联储降息预期升温',
      '美债收益率下行',
      '北向资金回流',
      '成长股估值修复',
    ])
    const arrows = card.findAll('.fqp-chain__arrow')
    expect(arrows).toHaveLength(3)
    expect(arrows.every((a) => a.text() === '→')).toBe(true)
  })

  it('chain 不足 3 环时按数据展示并提示传导链不足 3 环', () => {
    const payload = withTransmissionDepth('fact', false, ['单环线索'])
    const wrapper = mount(FiveQuestionsPanel, { props: { payload } })
    const card = wrapper.findAll('.fqp-card')[1]
    expect(card.findAll('.fqp-chain__node')).toHaveLength(1)
    expect(card.findAll('.fqp-chain__arrow')).toHaveLength(0)
    expect(card.text()).toContain('传导链不足 3 环')
  })

  it('chain 缺失时不把 claims 画成箭头链，也不误报「不足 3 环」', () => {
    const payload = withTransmissionDepth('fact', false, [])
    const wrapper = mount(FiveQuestionsPanel, { props: { payload } })
    const card = wrapper.findAll('.fqp-card')[1]
    // 只有确定性 chain 才能画成节点+箭头；claims 仅作为普通结论展示
    expect(card.findAll('.fqp-chain__node')).toHaveLength(0)
    expect(card.findAll('.fqp-chain__arrow')).toHaveLength(0)
    expect(card.text()).not.toContain('传导链不足 3 环')
    expect(card.text()).not.toContain('→')
    expect(card.find('.fqp-chain__empty').exists()).toBe(true)
    expect(card.find('.fqp-chain__empty').text()).toBe('未提供传导链')
    // claims 仍以结论列表出现
    expect(card.findAll('.fqp-claim')).toHaveLength(1)
    expect(card.text()).toContain('资金回流成长股，成长股估值修复')
  })

  it('完全没有 transmission_depth 时也不编造链条，claims 原样列出', () => {
    const payload = makeFiveQuestionsPayload()
    const q = payload.questions_view!.find((item) => item.key === 'transmission')!
    delete q.transmission_depth
    const wrapper = mount(FiveQuestionsPanel, { props: { payload } })
    const card = wrapper.findAll('.fqp-card')[1]
    expect(card.findAll('.fqp-chain__node')).toHaveLength(0)
    expect(card.findAll('.fqp-chain__arrow')).toHaveLength(0)
    expect(card.text()).not.toContain('传导链不足 3 环')
    expect(card.find('.fqp-chain__empty').exists()).toBe(true)
    expect(card.text()).toContain('资金回流成长股，成长股估值修复')
  })
})

describe('FiveQuestionsPanel · FB-4 传导深度三档', () => {
  it('flow：已到资金层，不同语义类，提示已传导到资金层面', () => {
    const wrapper = mount(FiveQuestionsPanel, {
      props: { payload: withTransmissionDepth('flow', true, ['a', 'b', 'c']) },
    })
    const card = wrapper.findAll('.fqp-card')[1]
    expect(card.find('.fqp-depth__tag--flow').exists()).toBe(true)
    expect(card.find('.fqp-depth__tag').text()).toBe('已到资金层')
    expect(card.text()).toContain('已传导到资金层面')
    expect(card.find('.fqp-depth__note').exists()).toBe(false)
  })

  it('mechanism：仅机制，非 fact，不提示分析较浅', () => {
    const wrapper = mount(FiveQuestionsPanel, {
      props: { payload: withTransmissionDepth('mechanism', false, ['a', 'b', 'c']) },
    })
    const card = wrapper.findAll('.fqp-card')[1]
    expect(card.find('.fqp-depth__tag--mechanism').exists()).toBe(true)
    expect(card.find('.fqp-depth__tag').text()).toBe('仅机制')
    expect(card.text()).not.toContain('分析较浅')
  })

  it('fact：仅事实，醒目标注分析较浅', () => {
    const wrapper = mount(FiveQuestionsPanel, {
      props: { payload: withTransmissionDepth('fact', false, ['a']) },
    })
    const card = wrapper.findAll('.fqp-card')[1]
    expect(card.find('.fqp-depth__tag--fact').exists()).toBe(true)
    expect(card.find('.fqp-depth__tag').text()).toBe('仅事实')
    const hint = card.find('.fqp-depth__hint')
    expect(hint.text()).toContain('分析较浅')
    expect(hint.classes()).toContain('is-warn')
  })

  it('自评 true 却被降级为 mechanism：显示降级说明', () => {
    const wrapper = mount(FiveQuestionsPanel, {
      props: { payload: withTransmissionDepth('mechanism', true, ['a', 'b', 'c']) },
    })
    const card = wrapper.findAll('.fqp-card')[1]
    expect(card.find('.fqp-depth__note').exists()).toBe(true)
    expect(card.find('.fqp-depth__note').text()).toContain('模型自评与关键词校验不一致，已按规则降级')
  })
})

describe('FiveQuestionsPanel · FB-5 Q4 固定三小块', () => {
  it('固定渲染 已含/未含/何时重定价 三块', () => {
    const wrapper = mount(FiveQuestionsPanel, { props: { payload: makeFiveQuestionsPayload() } })
    const card = wrapper.findAll('.fqp-card')[3]
    const cells = card.findAll('.fqp-pricing__cell')
    expect(cells).toHaveLength(3)
    expect(cells.map((c) => c.find('.fqp-pricing__label').text())).toEqual(['已含', '未含', '何时重定价'])
    expect(cells.map((c) => c.find('.fqp-pricing__value').text())).toEqual([
      '降息 25bp 的基准情形',
      '若降息 50bp 的超预期部分',
      '点阵图显示明年少于 2 次降息',
    ])
  })

  it('pricing 缺字段时三块仍在，值显示待补充', () => {
    const payload = makeFiveQuestionsPayload()
    const q = payload.questions_view!.find((item) => item.key === 'pricing')!
    delete q.pricing
    const wrapper = mount(FiveQuestionsPanel, { props: { payload } })
    const card = wrapper.findAll('.fqp-card')[3]
    const cells = card.findAll('.fqp-pricing__cell')
    expect(cells).toHaveLength(3)
    expect(cells.map((c) => c.find('.fqp-pricing__label').text())).toEqual(['已含', '未含', '何时重定价'])
    expect(cells.map((c) => c.find('.fqp-pricing__value').text())).toEqual(['待补充', '待补充', '待补充'])
  })
})

describe('FiveQuestionsPanel · FB-6 拦截精确百分比', () => {
  it('命中精确占比时替换为拦截提示，渲染文本不含原始表述', () => {
    const payload = makeFiveQuestionsPayload()
    const q = payload.questions_view!.find((item) => item.key === 'pricing')!
    q.pricing!.priced_in = '已反映 70%'
    const wrapper = mount(FiveQuestionsPanel, { props: { payload } })
    const card = wrapper.findAll('.fqp-card')[3]
    expect(card.text()).toContain('涉及精确占比的表述已被拦截')
    expect(card.text()).not.toContain('已反映 70%')
    expect(card.find('.fqp-pricing__value').classes()).toContain('is-blocked')
  })

  it('Q4 的 claims statement 命中精确占比同样拦截，不原样输出', () => {
    const payload = makeFiveQuestionsPayload()
    const q = payload.questions_view!.find((item) => item.key === 'pricing')!
    q.claims = [
      { claim_id: 'claim_pricing_pct', statement: '降息预期已反映 70%，后续空间有限', status: 'hypothesis' },
    ]
    const wrapper = mount(FiveQuestionsPanel, { props: { payload } })
    const card = wrapper.findAll('.fqp-card')[3]
    expect(card.text()).toContain('涉及精确占比的表述已被拦截')
    expect(card.text()).not.toContain('已反映 70%')
    expect(card.find('.fqp-claim__text').text()).toBe('涉及精确占比的表述已被拦截')
    expect(card.find('.fqp-claim__text').classes()).toContain('is-blocked')
  })

  it('非 Q4 的 claims 含百分比不被误拦', () => {
    const payload = makeFiveQuestionsPayload()
    const world = payload.questions_view!.find((item) => item.key === 'world_change')!
    world.claims = [{ claim_id: 'c_pct', statement: '指数已反映 2% 波动属正常', status: 'confirmed' }]
    const wrapper = mount(FiveQuestionsPanel, { props: { payload } })
    const card = wrapper.findAll('.fqp-card')[0]
    expect(card.find('.fqp-claim__text').text()).toBe('指数已反映 2% 波动属正常')
  })
})

describe('FiveQuestionsPanel · FB-7 来源与血缘', () => {
  it('显示来源 chip 与上游研判血缘行', () => {
    const wrapper = mount(FiveQuestionsPanel, { props: { payload: makeFiveQuestionsPayload() } })
    const world = wrapper.findAll('.fqp-card')[0]
    expect(world.find('.fqp-chip').exists()).toBe(true)
    expect(world.find('.fqp-chip').text()).toContain('央行开展 5000 亿元 MLF 操作')
    expect(wrapper.find('.fqp-lineage').text()).toBe('上游研判：morning:2026-12-17')
  })

  it('无来源映射的板块显示「来源：本日冻结快照」', () => {
    const payload = makeFiveQuestionsPayload()
    const world = payload.questions_view!.find((q) => q.key === 'world_change')!
    world.sources = []
    const wrapper = mount(FiveQuestionsPanel, { props: { payload } })
    const card = wrapper.findAll('.fqp-card')[0]
    expect(card.text()).toContain('来源：本日冻结快照')
    expect(card.find('.fqp-chip').exists()).toBe(false)
  })
})

describe('FiveQuestionsPanel · FB-8 分歧提示', () => {
  it('conflicts 非空渲染提示块（parties/reason/resolution）', () => {
    const wrapper = mount(FiveQuestionsPanel, { props: { payload: makeFiveQuestionsPayload() } })
    const block = wrapper.find('.fqp-conflicts')
    expect(block.exists()).toBe(true)
    expect(block.text()).toContain('五问分歧')
    expect(block.text()).toContain('传导')
    expect(block.text()).toContain('定价')
    expect(block.text()).toContain('Q2 指向资金回流成长股，但 Q4 认为已充分反映降息预期')
    expect(block.text()).toContain('保留分歧并降级')
  })

  it('conflicts 空数组时不渲染', () => {
    const payload = makeFiveQuestionsPayload({ conflicts: [] })
    const wrapper = mount(FiveQuestionsPanel, { props: { payload } })
    expect(wrapper.find('.fqp-conflicts').exists()).toBe(false)
  })
})

describe('FiveQuestionsPanel · 空态', () => {
  it('claims 与 missing 都为空时显示暂无结论', () => {
    const payload = makeFiveQuestionsPayload()
    const world = payload.questions_view!.find((q) => q.key === 'world_change')!
    world.claims = []
    world.missing = []
    const wrapper = mount(FiveQuestionsPanel, { props: { payload } })
    const card = wrapper.findAll('.fqp-card')[0]
    expect(card.text()).toContain('暂无结论')
  })

  it('claims 为空但 missing 非空时显示人话缺口', () => {
    const payload = makeFiveQuestionsPayload()
    const world = payload.questions_view!.find((q) => q.key === 'world_change')!
    world.claims = []
    world.missing = ['缺少当日市场成交快照']
    const wrapper = mount(FiveQuestionsPanel, { props: { payload } })
    const card = wrapper.findAll('.fqp-card')[0]
    expect(card.text()).toContain('缺少当日市场成交快照')
  })
})
