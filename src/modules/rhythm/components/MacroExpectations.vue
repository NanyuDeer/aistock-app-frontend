<template>
  <view class="macro">
    <Card title="宏观预期" :subtitle="cutoff ? date + ' 日末回看 · 不含补跑' : ''">
      <template #extra>
        <text v-if="!loading" class="action" @tap="load">{{ failed ? '重试' : '刷新' }}</text>
        <text v-else-if="items.length" class="state">刷新中</text>
      </template>
      <text v-if="failed" class="state">宏观预期暂不可用</text>
      <text v-else-if="!items.length" class="state">{{ loading ? '正在加载宏观预期' : '暂无已采集的宏观预期' }}</text>
      <view v-else>
        <view class="line labels">
          <text>公布时间</text><text>指标</text><text>预期</text><text>实际</text><text>预期差</text>
        </view>
        <view v-for="(row, index) in visible" :key="row.indicator" class="reading">
          <view
            class="line reading-row"
            :class="{ striped: index % 2 === 1 }"
            role="button"
            tabindex="0"
            :aria-expanded="openIndicator === row.indicator"
            @tap="toggleDetails(row.indicator)"
            @keydown.enter="toggleDetails(row.indicator)"
            @keydown.space.prevent="toggleDetails(row.indicator)"
          >
            <view class="cell">
              <text class="date">{{ row.publicDate ? shanghaiTime(row.publicDate).slice(5, 10).replace('-', '/') : '—' }}</text>
              <text v-if="row.publicDate" class="muted">{{ shanghaiTime(row.publicDate).slice(11) }}</text>
            </view>
            <view class="cell indicator">
              <text class="name">{{ row.name }}</text>
              <text class="muted">{{ periodLabel(row.period) }}</text>
              <text v-if="row.isBackfill" class="badge">补跑</text>
              <text v-if="stale(row)" class="stale">超24小时</text>
            </view>
            <view class="cell">
              <text class="value" :class="{ missing: row.forecast == null }" :aria-label="row.forecast == null ? '无一致预期' : undefined">
                {{ row.forecast == null ? '暂无' : formatValue(row.forecast, row.unit) }}
              </text>
              <text class="muted" :class="row.revision">{{ changes[row.revision] }}</text>
            </view>
            <text class="actual" :class="{ missing: row.actual == null }">{{ formatValue(row.actual, row.unit) }}</text>
            <text class="gap" :class="gapTone(row)">{{ formatGap(row) }}</text>
          </view>
          <view v-if="openIndicator === row.indicator" class="details">
            <view class="detail-line">
              <text>{{ periodLabel(row.period) }}</text>
              <text v-if="hasGap(row)" class="detail-gap">预期差 {{ formatGap(row, true) }}</text>
            </view>
            <view class="detail-times">
              <text v-if="row.publicDate" class="muted">公布 {{ shanghaiTime(row.publicDate) }}</text>
              <text class="muted">最后更新 {{ shanghaiTime(row.observedAt) }}</text>
            </view>
          </view>
        </view>
        <view v-if="items.length > 3" class="toggle" @tap="expanded = !expanded">
          {{ expanded ? '收起' : '查看全部 ' + items.length + ' 项指标' }}
        </view>
      </view>
    </Card>
    <view v-if="items.length && !failed" class="footnote">北京时间 · 百分比指标的预期差以百分点计</view>
  </view>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import Card from '@/shared/components/Card.vue'
import { getMacroExpectations, type MacroReading } from '@/shared/api/modules/macro'
import { shanghaiDateString } from '@/shared/utils/tradingTime'

const props = defineProps<{ date: string; refresh: number }>()
const changes = { up: '↑上修', down: '↓下修', flat: '持平', insufficient: '样本不足' }
const items = ref<MacroReading[]>([])
const expanded = ref(false)
const openIndicator = ref<string | null>(null)
const failed = ref(false)
const loading = ref(false)
const now = ref(Date.now())
const timer = setInterval(() => { now.value = Date.now() }, 60_000)
onUnmounted(() => clearInterval(timer))

const cutoff = computed(() => props.date && props.date < shanghaiDateString(new Date(now.value))
  ? props.date + 'T23:59:59.999+08:00' : undefined)
const visible = computed(() => expanded.value ? items.value : items.value.slice(0, 3))
function shanghaiTime(iso: string): string {
  return new Date(Date.parse(iso) + 8 * 3600_000).toISOString().slice(0, 16).replace('T', ' ')
}
function periodLabel(period: string): string {
  const [year, month, day] = period.split('-')
  return day ? `${month} 月 ${day} 日当周` : `${year} 年 ${Number(month)} 月`
}
function formatValue(value: number | null, unit: string | null): string {
  return value == null ? '—' : `${value}${unit || ''}`
}
function hasGap(row: MacroReading): row is MacroReading & { gap: number } {
  return row.forecast != null && row.actual != null && row.gap != null
}
function gapTone(row: MacroReading): string {
  return !hasGap(row) || row.gap === 0 ? 'missing' : row.gap > 0 ? 'up' : 'down'
}
function formatGap(row: MacroReading, detail = false): string {
  if (!hasGap(row)) return '—'
  const unit = row.unit === '%' ? (detail ? ' 个百分点' : '') : (row.unit || '')
  const value = row.unit === '%' && Number.isInteger(row.gap) ? row.gap.toFixed(1) : String(row.gap)
  return `${row.gap > 0 ? '+' : ''}${value}${unit}`
}
function toggleDetails(indicator: string) {
  openIndicator.value = openIndicator.value === indicator ? null : indicator
}
function stale(row: MacroReading): boolean {
  const at = cutoff.value ? Date.parse(cutoff.value) : now.value
  return at - Date.parse(row.observedAt) > 86_400_000
}

let sequence = 0
async function load() {
  const requestId = ++sequence
  failed.value = false
  loading.value = true
  try {
    const data = await getMacroExpectations(cutoff.value)
    if (sequence === requestId) {
      items.value = data.items.slice().sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt))
      if (!items.value.some(row => row.indicator === openIndicator.value)) openIndicator.value = null
    }
  } catch {
    if (sequence === requestId) failed.value = true
  } finally {
    if (sequence === requestId) loading.value = false
  }
}
watch([cutoff, () => props.refresh], () => {
  items.value = []
  expanded.value = false
  openIndicator.value = null
  void load()
}, { immediate: true })
</script>

<style lang="scss" scoped>
@import '@/shared/styles/variables.scss';
.macro { margin-bottom: 20rpx; font-size: $font-size-sm; color: $ink; font-variant-numeric: tabular-nums; }
.action, .toggle { color: $primary-600; padding: 12rpx 0; }
.toggle { text-align: center; border-top: 2rpx solid $line-soft; padding-bottom: 0; }
.line { display: grid; grid-template-columns: 17% 34% 17% 16% 16%; align-items: center; text-align: center; }
.line > * { min-width: 0; }
.labels { padding: 16rpx 0; background: $primary-50; border-radius: $r-sm; color: $ink-soft; font-size: 20rpx; }
.reading-row { min-height: 118rpx; padding: 16rpx 0; box-sizing: border-box; cursor: pointer; }
.striped { background: $bg-soft; }
.cell { display: flex; flex-direction: column; align-items: center; gap: 4rpx; }
.indicator { align-items: flex-start; padding: 0 8rpx; text-align: left; }
.date { color: $primary; font-weight: 700; font-size: $font-size-base; }
.name { font-weight: 700; font-size: $font-size-sm; line-height: 1.35; }
.value, .actual, .gap { font-size: $font-size-base; overflow-wrap: anywhere; }
.value { font-weight: 700; }
.muted, .missing, .footnote { color: $ink-soft; }
.muted { font-size: 20rpx; }
.state { color: $ink-soft; font-size: $font-size-sm; }
.badge, .stale { font-size: 18rpx; padding: 0 6rpx; border-radius: $r-xs; }
.badge { background: $primary-50; color: $primary-600; }
.stale { background: $warning-soft; color: $ink-soft; }
.up { color: $up; }
.down { color: $down; }
.details { background: $primary-50; border-radius: $r-sm; padding: 8rpx 16rpx; color: $ink-soft; font-size: $font-size-xs; }
.detail-line { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4rpx 12rpx; }
.detail-gap { color: $primary-600; font-weight: 600; }
.detail-times { display: flex; flex-wrap: wrap; gap: 2rpx 12rpx; }
.footnote { margin-top: 12rpx; font-size: 20rpx; }
</style>
