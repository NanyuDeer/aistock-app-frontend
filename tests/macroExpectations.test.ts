import { afterEach, describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import MacroExpectations from '@/modules/rhythm/components/MacroExpectations.vue'
import { getMacroExpectations, type MacroReading } from '@/shared/api/modules/macro'

vi.mock('@/shared/api/modules/macro', () => ({ getMacroExpectations: vi.fn() }))
vi.mock('@/shared/components/Card.vue', () => ({
  default: { template: '<section><slot name="extra"/><slot/></section>' },
}))

const row: MacroReading = {
  indicator: 'CN_CPI_YOY', name: '中国 CPI 同比', period: '2026-11', unit: '%',
  forecast: 0, actual: 0, gap: 0, revision: 'flat', delta: 0, slope: null,
  observedAt: '2026-12-13T00:30:00Z', isBackfill: false,
}
const data = (items: MacroReading[]) => ({ items, sampleSize: 3, cutoff: '2026-12-14T00:30:00Z' })
const render = () => mount(MacroExpectations, { props: { date: '', refresh: 0 } })
afterEach(() => { vi.useRealTimers(); vi.resetAllMocks() })

describe('宏观预期 FC-1 至 FC-5', () => {
  it('缺失和 0 分开，完整值才显示对比，上海时间严格超过 24 小时才标黄', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-14T00:30:00Z'))
    vi.mocked(getMacroExpectations).mockResolvedValue(data([
      row,
      { ...row, indicator: 'b', forecast: null, revision: 'insufficient', isBackfill: true, observedAt: '2026-12-13T00:29:59Z' },
      { ...row, indicator: 'c', revision: 'up', actual: null },
      { ...row, indicator: 'd', revision: 'down' },
    ]))
    const wrapper = render()
    await flushPromises()
    expect(wrapper.findAll('.reading')).toHaveLength(3)
    await wrapper.get('.toggle').trigger('tap')
    expect(wrapper.findAll('.reading')).toHaveLength(4)
    expect(wrapper.findAll('.comparison')).toHaveLength(2)
    for (const text of ['实际 0% vs 预期 0%', '差值 0', '↑上修', '↓下修', '持平', '样本不足', '无一致预期', '补跑', '最后更新：2026-12-13 08:30']) {
      expect(wrapper.text()).toContain(text)
    }
    expect(wrapper.findAll('.stale')).toHaveLength(1)
    expect(wrapper.get('.stale').text()).toContain('08:29')
    wrapper.unmount()
  })

  it('历史日带上海日末截止时刻，较慢的当前请求不能覆盖历史结果', async () => {
    let finish!: (value: ReturnType<typeof data>) => void
    vi.mocked(getMacroExpectations)
      .mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
      .mockResolvedValueOnce(data([]))
      .mockRejectedValueOnce(new Error('unavailable'))
    const wrapper = render()
    await wrapper.setProps({ date: '2025-01-01' })
    await flushPromises()
    expect(getMacroExpectations).toHaveBeenLastCalledWith('2025-01-01T23:59:59.999+08:00')
    finish(data([row]))
    await flushPromises()
    expect(wrapper.text()).toContain('暂无可用观测')
    await wrapper.get('.action').trigger('tap')
    await flushPromises()
    expect(wrapper.text()).toContain('暂不可用')
    wrapper.unmount()
  })
})
