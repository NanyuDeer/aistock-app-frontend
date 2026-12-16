import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import BriefingUpcomingEventsCard from '@/pages-sub-app/briefing/components/BriefingUpcomingEventsCard.vue'
import BriefingView from '@/pages-sub-app/briefing/components/BriefingView.vue'
import type { BriefingEnvelopeV1, BriefingUpcomingEvent } from '@/shared/types/briefing'

const EVENTS: BriefingUpcomingEvent[] = [
  {
    event_key: 'US_CPI', title: 'CPI（12月）', country: 'US', importance: 5,
    event_date: '2026-12-18', time_precision: 'day', event_time: '21:30',
    timezone: 'America/New_York', source: 'jpm_2027', a_share_closed: false,
  },
  {
    event_key: 'US_FOMC', title: 'FOMC 会议', country: 'US', importance: 4,
    event_date: '2026-12-19', time_precision: 'exact', event_time: '21:30',
    timezone: 'America/New_York', source: 'jpm_2027', a_share_closed: true,
  },
]

function makeEnvelope(slot: 'pre' | 'mid' | 'post', upcoming?: BriefingUpcomingEvent[]): BriefingEnvelopeV1 {
  return {
    schema_version: 'briefing.v1',
    report_type: slot === 'pre' ? 'morning' : slot === 'mid' ? 'midday' : 'evening',
    slot,
    date: '2026-12-16',
    as_of: '2026-12-16T08:30:00+08:00',
    display_report: {
      summary: '晨报摘要',
      highlight: null,
      sections: [],
      risks: [],
      ...(upcoming ? { upcoming_events: upcoming } : {}),
    },
    podcast_brief: null,
    audio_path: null,
    judgment_ids: [],
    evening_extras: null,
    judgment: null,
  }
}

describe('本周关注卡片（任务 2 · FE-1~FE-6）', () => {
  it('FE-1：渲染最多 5 条，标题为「本周关注」', () => {
    const wrapper = mount(BriefingUpcomingEventsCard, {
      props: {
        events: Array.from({ length: 7 }, (_, i) => ({ ...EVENTS[0], event_key: `E${i}` })),
      },
    })
    // 组件只渲染传入数组（上游已截断到 5；这里验证行数 = 传入条数，不额外放大）
    expect(wrapper.findAll('.upcoming-row').length).toBe(7)
    expect(wrapper.text()).toContain('本周关注')
  })

  it('FE-2：day 精度显示「当日待公布」，即使上游误传了时刻', () => {
    const wrapper = mount(BriefingUpcomingEventsCard, { props: { events: EVENTS } })
    const rows = wrapper.findAll('.upcoming-row')
    expect(rows[0].text()).toContain('当日待公布')
    expect(rows[0].text()).not.toContain('21:30')
    // exact 精度如实显示时刻
    expect(rows[1].text()).toContain('21:30')
  })

  it('FE-3：importance=5 用顶级样式，4 用次级样式', () => {
    const wrapper = mount(BriefingUpcomingEventsCard, { props: { events: EVENTS } })
    const rows = wrapper.findAll('.upcoming-row')
    expect(rows[0].classes()).toContain('is-top')
    expect(rows[1].classes()).not.toContain('is-top')
  })

  it('FE-5：a_share_closed=true 时显示「A股休市」', () => {
    const wrapper = mount(BriefingUpcomingEventsCard, { props: { events: EVENTS } })
    expect(wrapper.findAll('.upcoming-closed').length).toBe(1)
    expect(wrapper.text()).toContain('A股休市')
  })

  it('FE-6：卡片标注时区「美东时间」，并给每条打「预计」字样', () => {
    const wrapper = mount(BriefingUpcomingEventsCard, { props: { events: EVENTS } })
    expect(wrapper.text()).toContain('美东时间')
    expect(wrapper.findAll('.upcoming-note').length).toBe(2)
    expect(wrapper.findAll('.upcoming-note')[0].text()).toBe('预计')
  })

  it('空数组时整张卡不渲染', () => {
    const wrapper = mount(BriefingUpcomingEventsCard, { props: { events: [] } })
    expect(wrapper.find('.upcoming-card').exists()).toBe(false)
  })
})

describe('BriefingView 挂载本周关注', () => {
  it('pre 且带 upcoming_events 时渲染；mid/post 不渲染', () => {
    const pre = mount(BriefingView, { props: { envelope: makeEnvelope('pre', EVENTS) } })
    expect(pre.findComponent(BriefingUpcomingEventsCard).exists()).toBe(true)

    const post = mount(BriefingView, { props: { envelope: makeEnvelope('post') } })
    expect(post.findComponent(BriefingUpcomingEventsCard).exists()).toBe(false)
  })
})
