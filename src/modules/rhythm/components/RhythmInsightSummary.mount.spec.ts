import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import RhythmInsightSummary from './RhythmInsightSummary.vue'
import RhythmCard from './RhythmCard.vue'
import type { RhythmInsightCard } from '../utils/rhythmInsight'
import type { RhythmCard as RhythmCardData, RhythmMarketState } from '@/shared/api/modules/agent'

function makeInsight(p: Partial<RhythmInsightCard> = {}): RhythmInsightCard {
  return {
    title: '五成~六成',
    time: '12-15 · 收盘后',
    timeNote: '17:30 生成',
    marketState: 'range',
    marketStateStatus: 'ok',
    focus: '美联储议息（2026-12-18）',
    positionText: '五成~六成',
    positionIndex: 2,
    ...p,
  }
}

function makeCard(p: Partial<RhythmCardData> = {}): RhythmCardData {
  return {
    position_index: 2,
    position_band: { text: '建议仓位：五成~六成' },
    temperature_series: [],
    event_window: [],
    conflict: false,
    branches: [],
    ...p,
  }
}

describe('FA-1～FA-7 顶部摘要', () => {
  it('FA-1/FA-2：状态在最上面且先于仓位；四态有各自标签/样式', () => {
    const states: Array<[RhythmMarketState, string]> = [
      ['trend_up', '上升趋势'],
      ['range', '横盘整理'],
      ['trend_down', '下降趋势'],
      ['transition', '转换中'],
    ]
    for (const [state, label] of states) {
      const wrapper = mount(RhythmInsightSummary, { props: { insight: makeInsight({ marketState: state }) } })
      const stateRow = wrapper.find('.ris__state-row')
      const positionRow = wrapper.find('.ris__position')
      expect(stateRow.exists()).toBe(true)
      expect(stateRow.text()).toContain(label)
      expect(wrapper.find(`.rsb--${state}`).exists()).toBe(true)
      // 状态节点在仓位节点之前（DOM 顺序）
      const rel = stateRow.element.compareDocumentPosition(positionRow.element)
      expect(rel & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(wrapper.text()).toContain('当前焦点')
      expect(wrapper.text()).toContain('美联储议息（2026-12-18）')
    }
  })

  it('FA-1：横盘与转换中视觉可区分（不同 class；转换中有脉冲强调类）', () => {
    const range = mount(RhythmInsightSummary, { props: { insight: makeInsight({ marketState: 'range' }) } })
    const trans = mount(RhythmInsightSummary, { props: { insight: makeInsight({ marketState: 'transition' }) } })
    expect(range.find('.rsb--range').exists()).toBe(true)
    expect(trans.find('.rsb--transition').exists()).toBe(true)
    expect(range.find('.rsb--pulse').exists()).toBe(false)
    expect(trans.find('.rsb--pulse').exists()).toBe(true)
    expect(range.text()).toContain('相持未破')
    expect(trans.text()).toContain('平衡正在被打破')
    expect(trans.text()).toContain('方向待确认')
  })

  it('FA-3：压档时必须有文字说明；未压档不显示压档说明', () => {
    const capped = mount(RhythmInsightSummary, {
      props: {
        insight: makeInsight({
          cappedByState: true,
          capNote: '原有判断可到「七成~八成」，当前横盘整理最高「五成~六成」',
        }),
      },
    })
    expect(capped.find('.ris__cap-note').exists()).toBe(true)
    expect(capped.find('.ris__cap-note').text()).toContain('原有判断可到「七成~八成」')
    expect(capped.find('.ris__cap-note').text()).toContain('当前横盘整理最高「五成~六成」')

    const uncapped = mount(RhythmInsightSummary, { props: { insight: makeInsight({ cappedByState: false }) } })
    expect(uncapped.find('.ris__cap-note').exists()).toBe(false)
  })

  it('FA-4/FA-5：仅横盘/转换显示破局块，最多三条，每条带方向', () => {
    const signals = [
      { direction: 'up' as const, watch: '站上压力位', threshold: '收盘 ≥ 3700 点', source: 'indicator' as const, expected_at: null },
      { direction: 'down' as const, watch: '跌破支撑位', threshold: '收盘 ≤ 3600 点', source: 'indicator' as const, expected_at: null },
      { direction: 'up' as const, watch: '补充条件一', threshold: '收盘 ≥ 3710 点', source: 'indicator' as const, expected_at: null },
      { direction: 'down' as const, watch: '第四条应截断', threshold: '收盘 ≤ 3590 点', source: 'indicator' as const, expected_at: null },
    ]
    const range = mount(RhythmInsightSummary, { props: { insight: makeInsight({ marketState: 'range', breakSignals: signals }) } })
    expect(range.find('.rbs').exists()).toBe(true)
    expect(range.find('.rbs__title').text()).toBe('什么会打破这个平衡')
    expect(range.findAll('.rbs__item')).toHaveLength(3)
    expect(range.text()).toContain('↑')
    expect(range.text()).toContain('↓')
    expect(range.text()).not.toContain('第四条应截断')

    const transition = mount(RhythmInsightSummary, { props: { insight: makeInsight({ marketState: 'transition', breakSignals: signals.slice(0, 2) }) } })
    expect(transition.find('.rbs').exists()).toBe(true)

    const up = mount(RhythmInsightSummary, { props: { insight: makeInsight({ marketState: 'trend_up', breakSignals: signals }) } })
    expect(up.find('.rbs').exists()).toBe(false)
  })

  it('FA-6：有 expected_at 显示日期 + 日历图标；缺失显示「待定」无图标', () => {
    const wrapper = mount(RhythmInsightSummary, {
      props: {
        insight: makeInsight({
          marketState: 'transition',
          breakSignals: [
            { direction: 'down', watch: '美联储降息', threshold: '降息 25bp', source: 'calendar', expected_at: '2026-12-18' },
            { direction: 'up', watch: '站上压力位', threshold: '收盘 ≥ 3700 点', source: 'indicator', expected_at: null },
          ],
        }),
      },
    })
    const items = wrapper.findAll('.rbs__item')
    expect(items[0].text()).toContain('12月18日')
    expect(items[0].find('.rbs__cal-icon').exists()).toBe(true)
    expect(items[1].text()).toContain('待定')
    expect(items[1].find('.rbs__cal-icon').exists()).toBe(false)
  })

  it('FA-7：转换中/横盘文案与强调区分；证据不足待判', () => {
    const trans = mount(RhythmInsightSummary, { props: { insight: makeInsight({ marketState: 'transition' }) } })
    expect(trans.text()).toContain('转换中')
    expect(trans.text()).toContain('平衡正在被打破')
    const pending = mount(RhythmInsightSummary, { props: { insight: makeInsight({ marketState: null, marketStateStatus: 'pending' }) } })
    expect(pending.find('.rsb--pending').exists()).toBe(true)
    expect(pending.text()).toContain('状态待判')
    expect(pending.find('.rbs').exists()).toBe(false)
  })

  it('恢复原有事件预判：structured 传入时新摘要渲染 ConditionalForecastBlock', () => {
    const wrapper = mount(RhythmInsightSummary, {
      props: {
        insight: makeInsight({
          structured: {
            conditions: [{
              horizon: 'short',
              condition: '成交额放量（>9268亿）',
              scenario: '放量突破压力位 3701.59-3803.06',
              direction: 'bullish',
              positionAction: { direction: 'hold', change: '维持', band: { text: '五成~六成' } },
            }],
          },
        }),
      },
    })
    expect(wrapper.find('.ris__forecast').exists()).toBe(true)
    expect(wrapper.text()).toContain('预判')
    expect(wrapper.text()).toContain('放量突破压力位')
    expect(wrapper.text()).toContain('维持')
    expect(wrapper.text()).not.toContain('观望 维持')
  })

  it('旧报告兼容：旧摘要字段/旧详情卡无状态字段时不崩、不出现状态/破局空壳', () => {
    const wrapper = mount(RhythmCard, { props: { card: makeCard() } })
    expect(wrapper.find('.rc-state').exists()).toBe(false)
    expect(wrapper.find('.rbs').exists()).toBe(false)
    expect(wrapper.find('.rc-pos-main').text()).toBe('建议仓位：五成~六成')
  })

  it('详情卡：状态在仓位之前，压档说明与破局块按状态渲染', () => {
    const card = makeCard({
      market_state: 'range',
      market_state_evidence: { status: 'ok', state: 'range' },
      raw_position_index: 3,
      final_position_index: 2,
      capped_by_state: true,
      cap_note: '原有判断可到「七成~八成」，当前横盘整理最高「五成~六成」',
      break_signals: [
        { direction: 'down', watch: '上证指数收盘跌破短期支撑位', threshold: '收盘 ≤ 3620.50 点', source: 'indicator', expected_at: null, evidence_date: '2026-12-14' },
      ],
    })
    const wrapper = mount(RhythmCard, { props: { card } })
    const state = wrapper.find('.rc-state')
    const band = wrapper.find('.rc-bandline')
    expect(state.exists()).toBe(true)
    expect(band.exists()).toBe(true)
    expect(state.element.compareDocumentPosition(band.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(wrapper.find('.rc-cap-note').text()).toContain('当前横盘整理最高「五成~六成」')
    expect(wrapper.find('.rbs').exists()).toBe(true)
    expect(wrapper.find('.rbs').text()).toContain('待定')
  })
})
