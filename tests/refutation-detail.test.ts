import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import fixture from './fixtures/refutation-detail.json'
import live from './fixtures/refutation-live.json'
import Detail from '@/modules/favorites/pages/insight-detail-move.vue'

const api = vi.hoisted(() => ({ get: vi.fn(), getAnalysis: vi.fn() }))
vi.mock('@/shared/api/modules/stockTrace', () => ({ stockTraceApi: api }))
vi.mock('@dcloudio/uni-app', () => ({
  onLoad: (fn: (q: object) => void) => fn({ event_id: encodeURIComponent(currentEvent) }),
  onUnload: vi.fn(),
}))
vi.mock('@/shared/components/SubPageCard2.vue', () => ({
  default: { template: '<main><slot /></main>' },
}))
vi.mock('@/modules/favorites/components/InsightReportBody.vue', () => ({ default: {} }))
vi.mock('@/modules/favorites/utils/useInsightReportSSE', () => ({
  useInsightReportSSE: () => ({ sections: ref([]), loading: ref(false), done: ref(false), stop: vi.fn() }),
}))

let currentEvent = ''
async function render(analysis: object, detail: typeof fixture.detail | typeof live.detail = fixture.detail) {
  currentEvent = detail.event_id
  api.get.mockResolvedValueOnce(detail)
  api.getAnalysis.mockResolvedValueOnce(analysis)
  const w = mount(Detail)
  await flushPromises()
  expect(api.getAnalysis).toHaveBeenLastCalledWith(currentEvent)
  return w
}

describe('洞察详情 · 反证接入', () => {
  it('真实模型的模拟事件响应可逐项查看已发布原句及来源', async () => {
    const w = await render(live.analysis, live.detail)
    const report = live.analysis.refutations[0].report
    expect(w.get('.badge.inconclusive').text()).toBe('无法判断')
    expect(w.text()).toContain(report.overall_reason)
    const issues = w.findAll('.issue')
    expect(issues).toHaveLength(3)
    for (const [i, issue] of issues.entries()) {
      const item = report.claim_refutations[i]
      const original = live.analysis.artifact.artifactJson.candidates.find(c => c.candidateId === item.claim_id)
      await issue.get('.locate').trigger('tap')
      expect(issue.get('.original').text()).toBe(original?.verdict)
      await issue.get('.issue > .link').trigger('tap')
      const source = report.evidence.find(e => e.source_id === item.evidence_ids[0])
      expect(issue.get('.details').text()).toContain(source!.content)
    }
    w.unmount()
  })

  it('使用隔离联调接口响应定位已发布原句、展示证据并切换历史', async () => {
    const w = await render(fixture.analysis)
    expect(w.get('.badge.overturned').text()).toBe('被推翻')
    expect(w.findAll('.history .link')).toHaveLength(2)
    await w.get('.locate').trigger('tap')
    expect(w.get('.one-line-text.review-highlight').text()).toBe(w.get('.original').text())
    await w.get('.issue > .link').trigger('tap')
    expect(w.get('.details').text()).toContain('未签署正式合同')
    expect(w.find('.report-btn.is-busy').exists()).toBe(false)
    await w.findAll('.history .link')[1].trigger('tap')
    expect(w.find('.review-highlight').exists()).toBe(false)
    expect(w.find('.details').exists()).toBe(false)
    w.unmount()
  })

  it('旧接口或开关关闭时保留原有洞察', async () => {
    const w = await render({ ...fixture.analysis, refutations: undefined })
    expect(w.find('.review').exists()).toBe(false)
    expect(w.get('.one-line-text').text()).toContain('订单落地')
    w.unmount()
  })

  it('反证历史读取失败不遮挡原文', async () => {
    const w = await render({ ...fixture.analysis, refutations: null })
    expect(w.text()).toContain('反证记录暂时无法读取')
    expect(w.get('.one-line-text').text()).toContain('订单落地')
    w.unmount()
  })
})
