import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

const reviewReportApiMock = vi.hoisted(() => ({ getByDate: vi.fn() }))
vi.mock('@/shared/api/modules/review', () => ({ reviewReportApi: reviewReportApiMock }))

const onLoadState = vi.hoisted(() => ({
  query: {} as Record<string, string>,
  handlers: [] as Array<(q?: Record<string, string>) => void>,
}))

vi.mock('@dcloudio/uni-app', () => ({
  onLoad: (cb: (q?: Record<string, string>) => void) => {
    onLoadState.handlers.push(cb)
    cb(onLoadState.query)
  },
}))

vi.mock('@/shared/components/SubPageCard2.vue', () => ({
  default: {
    name: 'SubPageCard2',
    props: ['title', 'subtitle', 'noChatBar'],
    template: '<view class="subpage-stub"><text class="subpage-title">{{ title }}</text><slot /></view>',
  },
}))

vi.mock('@/shared/components/SvgIcon.vue', () => ({
  default: { name: 'SvgIcon', props: ['name', 'size', 'color'], template: '<view class="svg-stub" />' },
}))

import judgment from './judgment.vue'
import { makeFiveQuestionsPayload } from './__fixtures__/five-questions.sample'

function rowWithFiveQuestions(overrides: Record<string, unknown> = {}) {
  return {
    report_type: 'review',
    report_date: '2026-12-17',
    content: { five_questions: makeFiveQuestionsPayload(), ...overrides },
  }
}

describe('judgment.vue 研判详情页', () => {
  beforeEach(() => {
    reviewReportApiMock.getByDate.mockReset()
    onLoadState.handlers.length = 0
    onLoadState.query = { date: '2026-12-17' }
  })

  it('缺少 date 参数时不请求，显示空态', async () => {
    onLoadState.query = {}
    const wrapper = mount(judgment)
    await flushPromises()
    expect(reviewReportApiMock.getByDate).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('该日研判暂无五问数据')
  })

  it('date 参数格式不合法时不发起请求，显示错误提示', async () => {
    onLoadState.query = { date: '2026/12/17' }
    const wrapper = mount(judgment)
    await flushPromises()
    expect(reviewReportApiMock.getByDate).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('日期参数无效')
  })

  it('接口返回 null 时显示空态', async () => {
    reviewReportApiMock.getByDate.mockResolvedValue(null)
    const wrapper = mount(judgment)
    await flushPromises()
    expect(reviewReportApiMock.getByDate).toHaveBeenCalledWith('2026-12-17')
    expect(wrapper.text()).toContain('该日研判暂无五问数据')
  })

  it('旧报告行没有 five_questions 字段时显示空态，不白屏不报错', async () => {
    reviewReportApiMock.getByDate.mockResolvedValue({
      report_type: 'review',
      report_date: '2026-12-17',
      content: { schema_version: 'market_trace.v1' },
    })
    const wrapper = mount(judgment)
    await flushPromises()
    expect(wrapper.text()).toContain('该日研判暂无五问数据')
  })

  it('有 five_questions 时按 五问 → 反对意见 → 来源/血缘 渲染，并显示免责声明', async () => {
    reviewReportApiMock.getByDate.mockResolvedValue(rowWithFiveQuestions())
    const wrapper = mount(judgment)
    await flushPromises()
    expect(wrapper.find('.subpage-title').text()).toBe('研判详情')
    expect(wrapper.text()).toContain('2026-12-17')
    expect(wrapper.findAll('.fqp-card')).toHaveLength(5)
    expect(wrapper.text()).toContain('反对意见')
    expect(wrapper.text()).toContain('被削弱')
    expect(wrapper.find('.jd-sources').exists()).toBe(true)
    // 旧 payload 无 attribution/judgment 结论字段：不渲染研判结论块
    expect(wrapper.find('.jd-conclusion').exists()).toBe(false)
    // 表头只显示日期，不裸露原始 judgment_id
    expect(wrapper.find('.jd-head').text()).toBe('2026-12-17')
    expect(wrapper.find('.jd-head__id').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('review:2026-12-17')
    // 来源默认折叠：标题/血缘/账本可见，来源明细不铺开
    const sourcesBlock = wrapper.find('.jd-sources')
    expect(sourcesBlock.text()).toContain('上游研判：morning:2026-12-17')
    expect(sourcesBlock.text()).toContain('证据账本：14 条')
    expect(sourcesBlock.text()).toContain('来源 2 条 · 展开 ▾')
    expect(sourcesBlock.text()).not.toContain('央行开展 5000 亿元 MLF 操作')
    // 点击展开后显示来源明细（admission/provider 已中文化），再点收起
    await wrapper.find('.jd-sources__toggle').trigger('tap')
    expect(wrapper.find('.jd-sources').text()).toContain('央行开展 5000 亿元 MLF 操作')
    expect(wrapper.find('.jd-sources').text()).toContain('来源 2 条 · 收起 ▴')
    expect(wrapper.find('.jd-source__meta').text()).toContain('准入 已通过')
    expect(wrapper.find('.jd-sources').text()).not.toContain('准入 ok')
    await wrapper.find('.jd-sources__toggle').trigger('tap')
    expect(wrapper.find('.jd-sources').text()).not.toContain('央行开展 5000 亿元 MLF 操作')
    expect(wrapper.text()).toContain('过去 5 个交易日 3 次同一主因类别，判定为持续')
    expect(wrapper.text()).toContain('【收盘溯源】2026-12-17')
    // 通知里的置信度档位中文化
    expect(wrapper.find('.jd-notify').text()).toContain('置信度：中')
    expect(wrapper.find('.jd-notify').text()).not.toContain('medium')
    expect(wrapper.text()).toContain('以上内容不构成投资建议')
    // 五问 → 反对意见 DOM 顺序
    const fqp = wrapper.find('.fqp')
    const jrb = wrapper.find('.jrb')
    expect(fqp.element.compareDocumentPosition(jrb.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // 请求日期与报告日期一致时不显示错配提示
    expect(wrapper.find('.jd-mismatch').exists()).toBe(false)
  })

  it('通知与来源里的检索工具码/置信度映射成中文，不裸露机器码', async () => {
    const payload = makeFiveQuestionsPayload({
      notification: '【收盘溯源】2026-12-10：政策落地，置信度：medium（tavily_domestic_policy）',
    })
    payload.sources = [
      { ...payload.sources![0], provider: 'tavily_domestic_policy', admission: 'partial' },
    ]
    reviewReportApiMock.getByDate.mockResolvedValue({
      report_type: 'review',
      report_date: '2026-12-17',
      content: { five_questions: payload },
    })
    const wrapper = mount(judgment)
    await flushPromises()
    const notify = wrapper.find('.jd-notify').text()
    expect(notify).toContain('置信度：中')
    expect(notify).toContain('境内政策检索')
    expect(notify).toContain('政策落地')
    expect(notify).not.toContain('medium')
    expect(notify).not.toContain('tavily_domestic_policy')
    await wrapper.find('.jd-sources__toggle').trigger('tap')
    const meta = wrapper.find('.jd-source__meta').text()
    expect(meta).toContain('来源 境内政策检索')
    expect(meta).toContain('准入 部分通过')
    expect(meta).not.toContain('tavily_domestic_policy')
    expect(meta).not.toContain('partial')
  })

  it('无来源时保留「来源：本日冻结快照」fallback，不显示展开 toggle', async () => {
    const payload = makeFiveQuestionsPayload({ sources: [] })
    reviewReportApiMock.getByDate.mockResolvedValue({
      report_type: 'review',
      report_date: '2026-12-17',
      content: { five_questions: payload },
    })
    const wrapper = mount(judgment)
    await flushPromises()
    const sourcesBlock = wrapper.find('.jd-sources')
    expect(sourcesBlock.text()).toContain('来源：本日冻结快照')
    expect(sourcesBlock.find('.jd-sources__toggle').exists()).toBe(false)
  })

  it('有 attribution 时顶部渲染「研判结论」：标题/状态/正文/主因中文/置信度/验证日，位于五问之前', async () => {
    const payload = makeFiveQuestionsPayload({
      attribution: {
        status: 'confirmed',
        confidence: 'high',
        primary_chain_id: 'market_positioning_liquidity',
        alternative_chain_id: null,
        primary_verdict: '资金面主导',
      },
      judgment: {
        judgment_id: 'review:2026-12-17',
        thesis: '资金面改善推动指数放量上行',
        attribution_status: 'confirmed',
        verify_at: '2026-12-22',
        market_move: { confidence: 'high' },
      },
    })
    reviewReportApiMock.getByDate.mockResolvedValue({
      report_type: 'review',
      report_date: '2026-12-17',
      content: { five_questions: payload },
    })
    const wrapper = mount(judgment)
    await flushPromises()
    const card = wrapper.find('.jd-conclusion')
    expect(card.exists()).toBe(true)
    expect(card.find('.jd-conclusion__title').text()).toBe('研判结论')
    expect(card.find('.jd-conclusion__tag').text()).toBe('已确认')
    expect(card.find('.jd-conclusion__tag').classes()).toContain('jd-conclusion__tag--confirmed')
    expect(card.find('.jd-conclusion__thesis').text()).toBe('资金面改善推动指数放量上行')
    const meta = card.find('.jd-conclusion__meta').text()
    expect(meta).toContain('主因：市场定位与资金面')
    expect(meta).toContain('置信度：高')
    expect(meta).toContain('验证日：2026-12-22')
    expect(card.find('.jd-conclusion__note').exists()).toBe(false)
    expect(card.text()).not.toContain('market_positioning_liquidity')
    expect(card.text()).not.toMatch(/[✓✔]/)
    // 顺序：表头（日期/错配）之后、五问之前
    const head = wrapper.find('.jd-head')
    const fqp = wrapper.find('.fqp')
    expect(head.element.compareDocumentPosition(card.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(card.element.compareDocumentPosition(fqp.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // 原有页面模块仍完整
    expect(wrapper.findAll('.fqp-card')).toHaveLength(5)
    expect(wrapper.find('.jd-sources').exists()).toBe(true)
  })

  it('假设级结论：备选主因 + 置信度回退 + ISO 验证日只显示日期 + 待验证提示', async () => {
    const payload = makeFiveQuestionsPayload({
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
    })
    reviewReportApiMock.getByDate.mockResolvedValue({
      report_type: 'review',
      report_date: '2026-12-17',
      content: { five_questions: payload },
    })
    const wrapper = mount(judgment)
    await flushPromises()
    const card = wrapper.find('.jd-conclusion')
    expect(card.exists()).toBe(true)
    expect(card.find('.jd-conclusion__tag').text()).toBe('假设（待确认）')
    expect(card.find('.jd-conclusion__tag').classes()).toContain('jd-conclusion__tag--hypothesis')
    expect(card.find('.jd-conclusion__thesis').text()).toBe('也可能是产业供给端驱动')
    const meta = card.find('.jd-conclusion__meta').text()
    expect(meta).toContain('备选主因：产业与技术供给（主因待确认）')
    expect(meta).toContain('置信度：中')
    expect(meta).toContain('验证日：2026-12-22')
    expect(meta).not.toContain('T01:00')
    expect(meta).not.toContain('+08:00')
    expect(card.find('.jd-conclusion__note').text()).toBe('当前为假设级结论，尚待验证')
    expect(card.text()).not.toContain('industry_technology_supply')
  })

  it('旧 payload 无 attribution 且 judgment 为空：不渲染结论块且页面正常', async () => {
    const payload = makeFiveQuestionsPayload({ attribution: undefined, judgment: {} })
    reviewReportApiMock.getByDate.mockResolvedValue({
      report_type: 'review',
      report_date: '2026-12-17',
      content: { five_questions: payload },
    })
    const wrapper = mount(judgment)
    await flushPromises()
    expect(wrapper.find('.jd-conclusion').exists()).toBe(false)
    expect(wrapper.findAll('.fqp-card')).toHaveLength(5)
    expect(wrapper.find('.jd-sources').exists()).toBe(true)
    expect(wrapper.text()).toContain('以上内容不构成投资建议')
  })

  it('payload.date 与请求日期不一致时显示提示条（后端降级返回最近一份）', async () => {
    onLoadState.query = { date: '2026-12-17' }
    reviewReportApiMock.getByDate.mockResolvedValue({
      report_type: 'review',
      report_date: '2026-12-16',
      content: { five_questions: makeFiveQuestionsPayload({ date: '2026-12-16' }) },
    })
    const wrapper = mount(judgment)
    await flushPromises()
    expect(wrapper.find('.jd-mismatch').exists()).toBe(true)
    expect(wrapper.find('.jd-mismatch').text()).toBe('当日暂无研判，当前展示最近一份：2026-12-16')
    // 仍正常渲染五问（不白屏）
    expect(wrapper.findAll('.fqp-card')).toHaveLength(5)
  })

  it('payload.date 缺失但报告行 report_date 与请求日期不一致时同样提示', async () => {
    onLoadState.query = { date: '2026-12-17' }
    reviewReportApiMock.getByDate.mockResolvedValue({
      report_type: 'review',
      report_date: '2026-12-16',
      content: { five_questions: makeFiveQuestionsPayload({ date: '' }) },
    })
    const wrapper = mount(judgment)
    await flushPromises()
    expect(wrapper.find('.jd-mismatch').exists()).toBe(true)
    expect(wrapper.find('.jd-mismatch').text()).toBe('当日暂无研判，当前展示最近一份：2026-12-16')
  })

  it('请求失败显示错误态，点击重新加载可恢复', async () => {
    reviewReportApiMock.getByDate
      .mockRejectedValueOnce(new Error('服务暂不可用'))
      .mockResolvedValueOnce(rowWithFiveQuestions())
    const wrapper = mount(judgment)
    await flushPromises()
    expect(wrapper.text()).toContain('服务暂不可用')
    const retry = wrapper.find('.as-btn')
    expect(retry.exists()).toBe(true)
    await retry.trigger('click')
    await flushPromises()
    expect(reviewReportApiMock.getByDate).toHaveBeenCalledTimes(2)
    expect(wrapper.findAll('.fqp-card')).toHaveLength(5)
  })
})
