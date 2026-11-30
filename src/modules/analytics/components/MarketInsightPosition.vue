<template>
  <view class="position-section">
    <text class="section-title">位置</text>

    <!-- 涨跌分布：20 格，按上涨占比点亮 -->
    <view class="row">
      <text class="row-label">涨跌分布</text>
      <view class="cells cells--wide">
        <view
          v-for="i in 20"
          :key="i"
          class="cell"
          :class="{ 'cell--on': i <= breadthLit }"
        />
      </view>
      <text class="row-text">{{ breadthText }}</text>
    </view>

    <!-- 波动大小：8 格阶梯 -->
    <view class="row">
      <text class="row-label">波动大小</text>
      <view class="cells">
        <view
          v-for="i in 8"
          :key="i"
          class="cell"
          :class="{ 'cell--on': i <= volLit }"
        />
      </view>
      <text class="row-text">{{ volText }}</text>
    </view>

    <!-- 借钱炒股：8 格，离高点越远点亮越少 -->
    <view class="row">
      <text class="row-label">借钱炒股</text>
      <view class="cells">
        <view
          v-for="i in 8"
          :key="i"
          class="cell"
          :class="{ 'cell--on': i <= marginLit }"
        />
      </view>
      <text class="row-text">{{ marginText }}</text>
    </view>

    <!-- 历史区间：只在有可用基线时出现 -->
    <view v-if="primaryBaseline" class="range-block">
      <text class="range-title">历史上这种日子，20 天后通常怎么走？</text>
      <view class="range-track">
        <view class="range-dot" :style="{ left: `${dotLeft}%` }" />
      </view>
      <view class="range-labels">
        <text class="range-label">最差四分之一 {{ fmtPct(primaryBaseline.p25) }}</text>
        <text class="range-label range-label--mid">典型 {{ fmtPct(primaryBaseline.p50) }}</text>
        <text class="range-label">最好四分之一 {{ fmtPct(primaryBaseline.p75) }}</text>
      </view>
      <text class="range-note">
        参考了 {{ primaryBaseline.n_eff }} 次类似情况，其中 {{ upCount }} 成是涨的
      </text>
    </view>
    <text v-else-if="hasBaselineDegraded" class="range-empty">今天没有可对照的历史区间</text>

    <!-- 失效条件 -->
    <view v-if="insight.invalidation.length" class="invalidation">
      <text class="invalidation-title">什么情况说明上面这些不成立了？</text>
      <view v-for="(item, i) in insight.invalidation" :key="i" class="invalidation-item">
        <text class="invalidation-index">{{ ['①', '②', '③'][i] || '·' }}</text>
        <text class="invalidation-text">{{ item }}</text>
      </view>
    </view>

    <text v-if="insight.degraded.length" class="degraded">部分数据暂缺</text>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { MarketInsight } from '@/shared/api/modules/marketInsight'

const props = defineProps<{ insight: MarketInsight }>()

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** 上涨占比 → 20 格里点亮几格 */
const breadthLit = computed(() => clamp(Math.round(props.insight.metrics.up_ratio * 20), 0, 20))

/** 波动档位 → 8 格里点亮几格（0 低 / 1 中 / 2 高） */
const volLit = computed(() => {
  const bucket = props.insight.metrics.buckets.vol
  if (bucket === null || bucket === undefined) return 0
  return [2, 5, 8][clamp(bucket, 0, 2)]
})

/** 离一年高点越远，点亮越少：0% → 8 格，−35% → 1 格 */
const marginLit = computed(() => {
  const dd = props.insight.metrics.purge_drawdown
  if (dd === null || dd === undefined) return 0
  return clamp(Math.round(8 * (1 - Math.abs(dd) / 0.35)), 1, 8)
})

const breadthText = computed(() => {
  const pct = Math.round(props.insight.metrics.up_ratio * 100)
  const tone = pct >= 90 ? '几乎所有股票都在涨'
    : pct >= 65 ? '多数股票在涨'
      : pct >= 45 ? '涨跌各半'
        : pct >= 15 ? '只有一小部分股票在涨'
          : '极少数股票在涨'
  return `${tone}（${pct}%）`
})

const volText = computed(() => {
  const bucket = props.insight.metrics.buckets.vol
  if (bucket === null || bucket === undefined) return '暂无数据'
  return ['比较平稳', '波动正常', '比平时晃得厉害'][clamp(bucket, 0, 2)]
})

const marginText = computed(() => {
  const dd = props.insight.metrics.purge_drawdown
  if (dd === null || dd === undefined) return '暂无数据'
  const days = props.insight.metrics.purge_days
  const head = `比高点少 ${Math.round(Math.abs(dd) * 100)}%`
  return days ? `${head}，撤了 ${days} 天` : head
})

const primaryBaseline = computed(() => props.insight.baseline[0] ?? null)

const hasBaselineDegraded = computed(() => props.insight.degraded.includes('baseline'))

/** 典型值在「最差四分之一 ~ 最好四分之一」之间的相对位置 */
const dotLeft = computed(() => {
  const b = primaryBaseline.value
  if (!b) return 50
  const span = b.p75 - b.p25
  if (span <= 0) return 50
  return clamp(((b.p50 - b.p25) / span) * 100, 2, 98)
})

/** 「6 成」而不是「60%」——避免被读成"这次有 60% 概率涨" */
const upCount = computed(() => Math.round((primaryBaseline.value?.prob_up ?? 0) * 10))

function fmtPct(v: number): string {
  const x = v * 100
  return `${x >= 0 ? '+' : ''}${x.toFixed(1)}%`
}
</script>

<style lang="scss" scoped>
@use '@/shared/styles/variables.scss' as *;

.position-section {
  display: flex;
  flex-direction: column;
  gap: $spacing-sm;
  padding: $spacing-base;
  background: $bg-card;
  border-radius: $r-lg;
  border: 1rpx solid $border-color-light;
}

.section-title { font-size: 28rpx; font-weight: 600; color: $text-color-title; }

.row { display: flex; flex-direction: column; gap: 10rpx; padding: 8rpx 0; }
.row-label { font-size: $font-size-sm; color: $text-color-secondary; }

.cells { display: flex; gap: 6rpx; }
.cell {
  width: 22rpx;
  height: 22rpx;
  border-radius: 4rpx;
  background: $border-color-light;
  transition: background 0.2s;
}
.cells--wide .cell { width: 18rpx; height: 18rpx; }
/* 只用一种主色表达程度：红绿在 A 股语境里是涨跌，会被误读 */
.cell--on { background: $primary-500; }

.row-text { font-size: $font-size-sm; color: $text-color; }

.range-block {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  margin-top: $spacing-xs;
  padding-top: $spacing-sm;
  border-top: 1rpx solid $border-color-light;
}
.range-title { font-size: $font-size-sm; color: $text-color-secondary; }
.range-track {
  position: relative;
  height: 8rpx;
  margin: 16rpx 6rpx 8rpx;
  border-radius: $r-full;
  background: linear-gradient(90deg, $border-color-light 0%, $primary-100 100%);
}
.range-dot {
  position: absolute;
  top: 50%;
  width: 20rpx;
  height: 20rpx;
  margin-left: -10rpx;
  border-radius: 50%;
  background: $primary-500;
  transform: translateY(-50%);
}
.range-labels { display: flex; justify-content: space-between; }
.range-label { font-size: 20rpx; color: $text-color-tertiary; }
.range-label--mid { color: $text-color; font-weight: 500; }
.range-note { font-size: $font-size-sm; color: $text-color; }
.range-empty { font-size: $font-size-sm; color: $text-color-tertiary; }

.invalidation {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  margin-top: $spacing-xs;
  padding-top: $spacing-sm;
  border-top: 1rpx solid $border-color-light;
}
.invalidation-title { font-size: $font-size-sm; color: $text-color-secondary; }
.invalidation-item { display: flex; gap: 8rpx; }
.invalidation-index { font-size: $font-size-sm; color: $text-color-tertiary; }
.invalidation-text { flex: 1; font-size: $font-size-sm; color: $text-color; line-height: 1.5; }

.degraded { font-size: 20rpx; color: $text-color-tertiary; }
</style>
