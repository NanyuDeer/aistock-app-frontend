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
    expect(wrapper.text()).toContain('上游研判：morning:2026-12-17')
    expect(wrapper.text()).toContain('央行开展 5000 亿元 MLF 操作')
    expect(wrapper.text()).toContain('证据账本：14 条')
    expect(wrapper.text()).toContain('过去 5 个交易日 3 次同一主因类别，判定为持续')
    expect(wrapper.text()).toContain('【收盘溯源】2026-12-17')
    expect(wrapper.text()).toContain('以上内容不构成投资建议')
    // 五问 → 反对意见 DOM 顺序
    const fqp = wrapper.find('.fqp')
    const jrb = wrapper.find('.jrb')
    expect(fqp.element.compareDocumentPosition(jrb.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // 请求日期与报告日期一致时不显示错配提示
    expect(wrapper.find('.jd-mismatch').exists()).toBe(false)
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
