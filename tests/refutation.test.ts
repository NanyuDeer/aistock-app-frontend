import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import RefutationPanel from '@/modules/favorites/components/RefutationPanel.vue'
import type { StockReview } from '@/shared/api/modules/stockTrace'

const t = '2026-12-16T01:00:00Z'
const run: StockReview = { run_id: '1', created_at: t, report: {
  overall_verdict: 'overturned', overall_reason: '直接矛盾', evidence_ids: ['s'],
  coverage: { admitted: 1, total: 3, cutoff: t, start: t, end: t },
  evidence: [{ source_id: 's', title: '公司公告', content: '合同已取消', occurred_at: t, captured_at: t }],
  claim_refutations: [{ claim_id: 'c', statement: '订单落地', reason: '公告否认', verdict: 'overturned',
    evidence_ids: ['s'], alternative: '板块联动' }],
} }
describe('独立反证', () => {
  it('定位原句、展开来源、切换历史并清除高亮', async () => {
    const prev: StockReview = { ...run, run_id: '2', report: { ...run.report!, overall_verdict: 'upheld', claim_refutations: [] } }
    const w = mount(RefutationPanel, { props: { runs: [run, prev] } })
    expect(w.text()).toContain('1/3')
    expect(w.text()).toContain('板块联动')
    await w.get('.locate').trigger('tap')
    expect(w.get('.original').text()).toBe('订单落地')
    expect(w.emitted('locate')).toEqual([['c']])
    await w.get('.issue > .link').trigger('tap')
    expect(w.text()).toContain('合同已取消')
    await w.findAll('.history .link')[1].trigger('tap')
    expect(w.text()).toContain('未发现明显反证')
    expect(w.find('.original').exists()).toBe(false)
    expect(w.emitted('locate')).toEqual([['c'], ['']])
  })
  it('区分未运行、失败与无法判断', () => {
    expect(mount(RefutationPanel, { props: { runs: [] } }).text()).toContain('暂无')
    expect(mount(RefutationPanel, { props: { runs: [{ ...run, report: null }] } }).text()).toContain('失败')
    for (const verdict of ['weakened', 'inconclusive'] as const) {
      const w = mount(RefutationPanel, { props: { runs: [{ ...run, report: { ...run.report!, overall_verdict: verdict } }] } })
      expect(w.get('.badge').classes()).toContain(verdict)
    }
  })
})
