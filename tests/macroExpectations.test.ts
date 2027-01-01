import { afterEach, describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import MacroExpectations from '@/modules/rhythm/components/MacroExpectations.vue'
import { getMacroExpectations, type MacroReading } from '@/shared/api/modules/macro'

vi.mock('@/shared/api/modules/macro', () => ({ getMacroExpectations: vi.fn() }))
vi.mock('@/shared/components/Card.vue', () => ({
  default: { props: ['subtitle'], template: '<section><p v-if="subtitle" class="subtitle">{{ subtitle }}</p><slot name="extra"/><slot/></section>' },
}))

const row: MacroReading = {
  indicator: 'CN_CPI_YOY', name: '中国 CPI 同比', period: '2026-11', unit: '%',
  forecast: 0, actual: 0, gap: 0, revision: 'flat', delta: 0, slope: null,
  publicDate: '2026-12-09T01:30:00Z', observedAt: '2026-12-13T00:30:00Z', isBackfill: false,
}
const data = (items: MacroReading[]) => ({ items, sampleSize: 3, cutoff: '2026-12-14T00:30:00Z' })
const render = () => mount(MacroExpectations, { props: { date: '', refresh: 0 } })
afterEach(() => { vi.useRealTimers(); vi.resetAllMocks() })

describe('宏观预期 FC-1 至 FC-5', () => {
  it('保留零值和已公布实际值，只有数据齐全才显示差值，超过 24 小时才标黄', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-14T00:30:00Z'))
    vi.mocked(getMacroExpectations).mockResolvedValue(data([
      row,
      { ...row, indicator: 'b', forecast: null, revision: 'insufficient', isBackfill: true, publicDate: null, observedAt: '2026-12-13T00:29:59Z' },
      { ...row, indicator: 'c', revision: 'up', actual: null },
      { ...row, indicator: 'd', revision: 'down', forecast: 5.2, actual: 5.3, gap: 0.1 },
    ]))
    const wrapper = render()
    await flushPromises()
    expect(wrapper.findAll('.reading')).toHaveLength(3)
    expect(wrapper.find('.subtitle').exists()).toBe(false)
    expect(wrapper.get('.labels').findAll('text').map(cell => cell.text())).toEqual(['公布时间', '指标', '预期', '实际', '预期差'])
    await wrapper.get('.toggle').trigger('tap')
    expect(wrapper.findAll('.reading')).toHaveLength(4)
    expect(wrapper.findAll('.actual').map(cell => cell.text())).toEqual(['0%', '—', '5.3%', '0%'])
    expect(wrapper.findAll('.gap').map(cell => cell.text())).toEqual(['0.0', '—', '+0.1', '—'])
    expect(wrapper.findAll('.date').map(cell => cell.text())).toEqual(['12/09', '12/09', '12/09', '—'])
    for (const text of ['09:30', '↑上修', '↓下修', '持平', '样本不足', '暂无', '补跑']) {
      expect(wrapper.text()).toContain(text)
    }
    expect(wrapper.findAll('.stale')).toHaveLength(1)
    expect(wrapper.get('.stale').text()).toBe('超24小时')
    const selected = wrapper.findAll('.reading-row')[2]
    await selected.trigger('tap')
    expect(wrapper.get('.details').text()).toContain('预期差 +0.1 个百分点')
    expect(wrapper.get('.details').text()).toContain('公布 2026-12-09 09:30')
    expect(wrapper.get('.details').text()).toContain('最后更新 2026-12-13 08:30')
    await selected.trigger('tap')
    expect(wrapper.find('.details').exists()).toBe(false)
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
    expect(wrapper.get('.subtitle').text()).toBe('2025-01-01 日末回看 · 不含补跑')
    expect(getMacroExpectations).toHaveBeenLastCalledWith('2025-01-01T23:59:59.999+08:00')
    finish(data([row]))
    await flushPromises()
    expect(wrapper.text()).toContain('暂无已采集的宏观预期')
    await wrapper.get('.action').trigger('tap')
    await flushPromises()
    expect(wrapper.text()).toContain('暂不可用')
    expect(wrapper.get('.action').text()).toBe('重试')
    wrapper.unmount()
  })
})
