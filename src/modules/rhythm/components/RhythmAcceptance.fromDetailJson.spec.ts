import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import RhythmInsightSummary from './RhythmInsightSummary.vue'
import RhythmCard from './RhythmCard.vue'
import { toRhythmInsight } from '../utils/rhythmInsight'
import type { RhythmCard as RhythmCardData } from '@/shared/api/modules/agent'

const FIXTURE_DIR = resolve(__dirname, '../../../../tests/fixtures/rhythm_market_state')

interface DetailFixture {
  _fixture?: { mode?: string; source?: string }
  data: {
    date: string
    versions: Array<{
      refresh_slot: string
      created_at?: string
      content: { target_date?: string; basis_date?: string; rhythm_card: RhythmCardData }
    }>
  }
}

function loadFixture(name: string): { json: DetailFixture; card: RhythmCardData; date: string; slot: string; createdAt?: string } {
  const json = JSON.parse(readFileSync(resolve(FIXTURE_DIR, name), 'utf8')) as DetailFixture
  const version =
    json.data.versions.find((v) => v.refresh_slot === 'after_close') ?? json.data.versions[0]
  return {
    json,
    card: version.content.rhythm_card,
    date: json.data.date,
    slot: version.refresh_slot,
    createdAt: version.created_at,
  }
}

function mountSummary(name: string) {
  const f = loadFixture(name)
  const insight = toRhythmInsight(f.card, f.slot, f.date, f.createdAt)
  if (!insight) throw new Error(`mapper returned null for ${name}`)
  return { wrapper: mount(RhythmInsightSummary, { props: { insight } }), insight, card: f.card }
}

describe('任务 5 · 实际详情 JSON 验收（FA-1～FA-7）', () => {
  it('四态覆盖：range / trend_up / trend_down / transition 各自展示状态标签', () => {
    const expectByFile: Record<string, { state: string; label: string }> = {
      'range_capped.json': { state: 'range', label: '横盘整理' },
      'trend_up.json': { state: 'trend_up', label: '上升趋势' },
      'trend_down.json': { state: 'trend_down', label: '下降趋势' },
      'transition_replay.json': { state: 'transition', label: '转换中' },
    }
    for (const [file, exp] of Object.entries(expectByFile)) {
      const { wrapper } = mountSummary(file)
      expect(wrapper.find(`.rsb--${exp.state}`).exists()).toBe(true)
      expect(wrapper.find('.ris__state-row').text()).toContain(exp.label)
      // FA-2：状态在仓位之前
      const rel = wrapper
        .find('.ris__state-row')
        .element.compareDocumentPosition(wrapper.find('.ris__position').element)
      expect(rel & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
  })

  it('FA-1/FA-7：转换中带脉冲强调且文案「平衡正在被打破」，横盘为静态「相持未破」', () => {
    const trans = mountSummary('transition_replay.json').wrapper
    expect(trans.find('.rsb--pulse').exists()).toBe(true)
    expect(trans.text()).toContain('平衡正在被打破')
    expect(trans.find('.rbs').exists()).toBe(true)
    const range = mountSummary('range_capped.json').wrapper
    expect(range.find('.rsb--pulse').exists()).toBe(false)
    expect(range.text()).toContain('相持未破')
  })

  it('FA-2：摘要先状态与当前焦点，再仓位', () => {
    const { wrapper, insight } = mountSummary('range_capped.json')
    expect(insight.focus).toBeTruthy()
    const text = wrapper.text()
    expect(text.indexOf('横盘整理')).toBeLessThan(text.indexOf('当前焦点'))
    expect(text.indexOf('当前焦点')).toBeLessThan(text.indexOf('当前仓位'))
    expect(wrapper.find('.ris__pos-text').text()).toBe('五成~六成')
  })

  it('FA-3：range_capped 展示压档原因（3→2 档）；range_uncapped 不展示', () => {
    const capped = mountSummary('range_capped.json')
    expect(capped.card.capped_by_state).toBe(true)
    expect(capped.card.raw_position_index).toBe(3)
    expect(capped.card.final_position_index).toBe(2)
    expect(capped.wrapper.find('.ris__cap-note').exists()).toBe(true)
    expect(capped.wrapper.find('.ris__cap-note').text()).toContain('原有判断可到「七成~八成」')
    expect(capped.wrapper.find('.ris__cap-note').text()).toContain('当前横盘整理最高「五成~六成」')
    // 详情卡同样有说明
    const detail = mount(RhythmCard, { props: { card: capped.card } })
    expect(detail.find('.rc-cap-note').text()).toContain('当前横盘整理最高「五成~六成」')

    const uncapped = mountSummary('range_uncapped.json')
    expect(uncapped.card.capped_by_state).toBe(false)
    expect(uncapped.card.raw_position_index).toBe(2)
    expect(uncapped.wrapper.find('.ris__cap-note').exists()).toBe(false)
  })

  it('FA-4/FA-5：横盘/转换显示破局块，trend 态隐藏，每条带方向与阈值', () => {
    const range = mountSummary('range_capped.json').wrapper
    expect(range.find('.rbs__title').text()).toBe('什么会打破这个平衡')
    const items = range.findAll('.rbs__item')
    expect(items.length).toBeGreaterThanOrEqual(1)
    expect(items.length).toBeLessThanOrEqual(3)
    expect(range.text()).toMatch(/[↑↓]/)
    expect(range.text()).toContain('收盘')
    // 恢复原有事件预判：range_capped 实际详情 JSON 自带 branches → 新摘要应渲染预判块
    expect(range.find('.ris__forecast').exists()).toBe(true)
    expect(range.text()).toContain('预判')
    expect(range.text()).toContain('放量突破压力位')
    const up = mountSummary('trend_up.json').wrapper
    expect(up.find('.rbs').exists()).toBe(false)
    const down = mountSummary('trend_down.json').wrapper
    expect(down.find('.rbs').exists()).toBe(false)
  })

  it('FA-6：任务2日期夹具显示日历图标+日期；实际 indicator 信号缺失日期显示待定', () => {
    const actual = mountSummary('range_capped.json').wrapper
    const actualItems = actual.findAll('.rbs__item')
    expect(actualItems.length).toBe(2)
    for (const item of actualItems) {
      expect(item.text()).toContain('待定')
      expect(item.find('.rbs__cal-icon').exists()).toBe(false)
    }
    const cal = mountSummary('calendar_date_fixture.json').wrapper
    const calItems = cal.findAll('.rbs__item')
    expect(calItems[0].text()).toContain('12月18日')
    expect(calItems[0].find('.rbs__cal-icon').exists()).toBe(true)
    expect(calItems[1].text()).toContain('待定')
  })

  it('旧报告兼容：old_report 无新字段 → 映射不产 marketState；详情卡无状态/破局空壳', () => {
    const f = loadFixture('old_report.json')
    const insight = toRhythmInsight(f.card, f.slot, f.date, f.createdAt)
    expect(insight).not.toBeNull()
    expect(insight?.marketState).toBeUndefined()
    expect(insight?.marketStateStatus).toBeUndefined()
    const detail = mount(RhythmCard, { props: { card: f.card } })
    expect(detail.find('.rc-state').exists()).toBe(false)
    expect(detail.find('.rbs').exists()).toBe(false)
    expect(detail.find('.rc-pos-main').exists()).toBe(true)
  })

  it('详情卡实际 JSON：四态显示状态在仓位之前；横盘/转换显示破局块', () => {
    for (const file of ['range_capped.json', 'transition_replay.json', 'trend_up.json', 'trend_down.json']) {
      const f = loadFixture(file)
      const wrapper = mount(RhythmCard, { props: { card: f.card } })
      const state = wrapper.find('.rc-state')
      const band = wrapper.find('.rc-bandline')
      expect(state.exists()).toBe(true)
      expect(state.element.compareDocumentPosition(band.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      if (f.card.market_state === 'range' || f.card.market_state === 'transition') {
        expect(wrapper.find('.rbs').exists()).toBe(true)
      } else {
        expect(wrapper.find('.rbs').exists()).toBe(false)
      }
    }
  })
})
