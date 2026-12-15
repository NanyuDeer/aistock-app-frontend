import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const source = readFileSync(new URL('./index.vue', import.meta.url), 'utf8')

test('播报页三时段统一消费 briefing.v1 信封', () => {
  assert.match(source, /agentApi\.getBriefing\(slot, date\)/)
  assert.match(source, /const SLOT_BY_TYPE: Record<BriefingTabType, BriefingSlot>/)
  assert.match(source, /morning: 'pre'/)
  assert.match(source, /midday: 'mid'/)
  assert.match(source, /evening: 'post'/)
  assert.match(source, /<BriefingView/)
  // 旧的三路数据源不再被页面直接消费
  assert.doesNotMatch(source, /agentApi\.getBrief\(/)
  assert.doesNotMatch(source, /agentApi\.getBroadcast\(/)
  assert.doesNotMatch(source, /agentApi\.getReport\(/)
  assert.doesNotMatch(source, /parseMiddayReport|parseBriefingReport|buildEveningCardViewModel/)
})

test('播报页通过共享纯日历工具切换日期', () => {
  assert.match(source, /from '@\/shared\/utils\/tradingTime'/)
  assert.match(source, /addCalendarDays/)
  assert.match(source, /shanghaiDateString/)
  assert.match(source, /currentDate\.value = addCalendarDays\(currentDate\.value, delta\)/)
})

test('非交易日无当日报告时自动回退最近可用报告并标注日期', () => {
  assert.match(source, /MAX_FALLBACK_DAYS/)
  assert.match(source, /addCalendarDays\(requested, -offset\)/)
  assert.match(source, /当前显示最近可用报告/)
  assert.match(source, /isFallback\.value = true/)
})

test('音频统一交给悬浮窗：仅用信封 audio_path，播放 key 与页面类型/日期绑定', () => {
  assert.match(source, /envelope\.value\?\.audio_path/)
  assert.match(source, /playDirect\(`\/api\/agent\/audio\/\$\{filename\}`/)
  assert.match(source, /briefing-\$\{broadcastType\.value\}-\$\{currentDate\.value\}/)
  assert.match(source, /podcastStore\.pause\(\)/)
})

test('详情跳转：晨/晚报进播报详情页，午间报进完整报告', () => {
  assert.match(source, /buildBriefingDetailUrl\(currentDate\.value, broadcastType\.value\)/)
  assert.match(source, /openMiddayFullReport/)
  assert.match(source, /intent=midday&date=\$\{currentDate\.value\}/)
})

test('保留 Tab 切换与 H5 地址栏同步', () => {
  assert.match(source, /switchType\('morning'\)/)
  assert.match(source, /switchType\('midday'\)/)
  assert.match(source, /switchType\('evening'\)/)
  assert.match(source, /normalizeBriefingType\(opts\.type\)/)
  assert.match(source, /history\.replaceState/)
})

test('无报告时展示空态与生成时间提示', () => {
  assert.match(source, /v-if="envelope"/)
  assert.match(source, /empty-state/)
  assert.match(source, /今日播报尚未生成/)
  assert.match(source, /请在 9:10 后查看/)
  assert.match(source, /请在 12:05 后查看/)
  assert.match(source, /请在 15:30 后查看/)
})
