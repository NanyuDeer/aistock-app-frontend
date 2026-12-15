import { describe, it, expect } from 'vitest'
import { mergeMainlineSnapshot } from './rhythmLedger'
import type { RhythmLedgerItem } from '@/shared/api/modules/agent'

const ITEMS: RhythmLedgerItem[] = [
  { key: 'trend', value_text: '收盘 3600 点', judgement: '多头排列', effect: '按三成打底', status: 'supporting' },
  { key: 'mainline', value_text: '板块数据不足', judgement: '数据不可用', effect: '仓位封顶轻仓，不能再加', status: 'missing' },
]

describe('mergeMainlineSnapshot', () => {
  it('快照与继承账本状态一致 → 原样返回（不制造无意义改写）', () => {
    const out = mergeMainlineSnapshot(ITEMS, 'unavailable', {
      state: 'unavailable', name: null, strength: null, excess: null,
    })
    expect(out).toBe(ITEMS)
  })

  it('继承 unavailable、盘中快照 established → 主线行改为成立，并注明仓位仍按定档结论', () => {
    const out = mergeMainlineSnapshot(ITEMS, 'unavailable', {
      state: 'established', name: '半导体', strength: 'strong', excess: 11.19,
    })
    const mainline = out.find((i) => i.key === 'mainline')!
    expect(mainline.status).toBe('neutral')
    expect(mainline.value_text).toBe('半导体（成立·强）')
    expect(mainline.judgement).toBe('成立·强')
    expect(mainline.effect).toContain('盘中已更新')
    expect(mainline.effect).toContain('仓位仍按收盘定档结论')
    // 其他行不得被改写
    expect(out.find((i) => i.key === 'trend')).toEqual(ITEMS[0])
  })

  it('继承 unavailable、盘中快照 none → 主线行改为无清晰主线（blocking）', () => {
    const out = mergeMainlineSnapshot(ITEMS, 'unavailable', { state: 'none' })
    const mainline = out.find((i) => i.key === 'mainline')!
    expect(mainline.status).toBe('blocking')
    expect(mainline.value_text).toBe('无清晰主线')
    expect(mainline.judgement).toBe('没有出现')
  })

  it('继承 established、盘中快照 none（反向）→ 同样按快照刷新', () => {
    const items: RhythmLedgerItem[] = [
      { key: 'mainline', value_text: '半导体（成立·弱）', judgement: '成立·弱', effect: '不影响仓位', status: 'neutral' },
    ]
    const out = mergeMainlineSnapshot(items, 'established', { state: 'none' })
    expect(out[0].status).toBe('blocking')
    expect(out[0].value_text).toBe('无清晰主线')
  })

  it('无快照 / 无继承状态 / 无主线行 → 原样返回（旧报告兼容）', () => {
    expect(mergeMainlineSnapshot(ITEMS, 'unavailable', null)).toBe(ITEMS)
    expect(mergeMainlineSnapshot(ITEMS, null, { state: 'established', name: 'A', strength: 'weak' })).toBe(ITEMS)
    expect(mergeMainlineSnapshot([ITEMS[0]], 'unavailable', { state: 'established', name: 'A', strength: 'weak' })).toEqual([ITEMS[0]])
  })
})
