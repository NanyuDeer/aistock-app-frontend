<template>
  <view class="market-insight-card">
    <InsightCard
      type="market"
      :title="brief.title"
      :trace="brief.trace"
      :forecast="brief.forecast"
      :time="brief.time"
      :confidence="brief.confidence"
      :show-meta="true"
      :lines="insightLines"
      line-placement="after-trace"
      @click="toggle"
    />

    <view v-if="canViewFullReport" class="detail-toggle" @tap="toggle">
      <text class="toggle-text">{{ expanded ? '收起详情' : '展开详情' }}</text>
      <text class="toggle-icon" :class="{ 'is-open': expanded }">▾</text>
    </view>

    <view v-if="expanded" class="detail-sections">
      <!-- 现象（title 强相关；组件自带「核心现象」标题） -->
      <MarketTracePhenomenon :presentation="presentation" />

      <!-- 溯源（trace 强相关） -->
      <view class="trace-section">
        <text class="section-title">溯源</text>
        <MarketTraceTimeline :presentation="presentation" />
      </view>

      <!-- 预判（forecast 强相关；组件自带「影响持续性预判」标题，prediction 为空时不渲染） -->
      <MarketTracePrediction v-if="presentation.prediction" :prediction="presentation.prediction" />

      <!-- 位置（研判层）：三行格子图 + 历史区间 + 失效条件；位置卡独立渲染，不依赖复盘 presentation -->
      <MarketInsightPosition v-if="insight" :insight="insight" />
      <EmptyState v-else-if="!presentation" text="位置数据暂不可用" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { InsightCard, EmptyState } from '@/shared/components'
import { toMarketInsightBrief } from '@/modules/analytics/utils/marketInsightBrief'
import type { MarketTracePresentation } from '@/modules/analytics/utils/marketTraceReview'
import MarketTracePhenomenon from './MarketTracePhenomenon.vue'
import MarketTraceTimeline from './MarketTraceTimeline.vue'
import MarketTracePrediction from './MarketTracePrediction.vue'
import MarketInsightPosition from './MarketInsightPosition.vue'
import { marketInsightApi, type MarketInsight } from '@/shared/api/modules/marketInsight'

const props = defineProps<{
  presentation: MarketTracePresentation
}>()

/** 付费墙预留：本期恒 true，后续升级为付费用户才可查看/导出完整报告 */
const canViewFullReport = ref(true)
const expanded = ref(false)

/**
 * 研判结果（局面/位置）。按报告日期取；取不到就整块不渲染——
 * 洞见卡的主叙事是溯源，位置是附加信息，不该因为附加信息缺失而报错或占位。
 */
const insight = ref<MarketInsight | null>(null)
watch(
  () => props.presentation.reportDate,
  async (date) => {
    if (!date) return
    try {
      insight.value = await marketInsightApi.get(date)
    } catch {
      insight.value = null
    }
  },
  { immediate: true },
)

/**
 * 局面作为共享卡的一条「要点行」（位置），矛盾另起一条（提醒，risk 底）。
 * 用 InsightCard 自带的 lines 机制而不是自定义块 —— 全站洞见卡的样式才会一致。
 */
const insightLines = computed(() => {
  const data = insight.value
  if (!data) return []
  const days = data.regime.days <= 1 ? '今天进入' : `第 ${data.regime.days} 天`
  const lines: Array<{ key: string; text: string; tone?: 'risk' }> = [
    { key: '位置', text: `${data.regime.label} · ${days}` },
  ]
  if (data.conflict) lines.push({ key: '提醒', text: data.conflict, tone: 'risk' })
  return lines
})

const brief = computed(
  () => toMarketInsightBrief(props.presentation)!, // props.presentation 为必填非空 prop，函数仅对 null/undefined 输入返回 null，此处恒非空
)

function toggle() {
  expanded.value = !expanded.value
}
</script>

<style lang="scss" scoped>
@use '@/shared/styles/variables.scss' as *;

.market-insight-card { display: flex; flex-direction: column; gap: $spacing-sm; padding: $spacing-base; }

.detail-toggle {
  display: inline-flex; align-items: center; align-self: flex-start;
  gap: 6rpx; padding: 8rpx 20rpx; border-radius: $r-full;
  background: $primary-50; border: 1rpx solid $primary-100;
}
.toggle-text { font-size: $font-size-sm; color: $primary; font-weight: 500; }
.toggle-icon { font-size: 24rpx; color: $primary; transition: transform 0.2s; }
.toggle-icon.is-open { transform: rotate(180deg); }

.detail-sections { display: flex; flex-direction: column; gap: $spacing-base; margin-top: $spacing-xs; }

/* 溯源分区：与现象/预判一致——标题在卡外，时间线子卡直接铺满，避免"白卡包白卡"且子卡变窄 */
.trace-section { display: flex; flex-direction: column; }
.section-title { display: block; font-size: 28rpx; font-weight: 600; color: $text-color-title; margin: $spacing-base 0 $spacing-sm; }

/* 卡片宽度统一：父容器 market-insight-card 已有水平 padding，子组件自带 `padding: 0 $spacing-base`
   会再次缩进导致现象/溯源/预判卡比洞见卡左右各窄 24rpx，这里覆盖为 0 使所有卡片外边界与洞见卡对齐 */
.detail-sections :deep(.phenomenon-section),
.detail-sections :deep(.timeline-section),
.detail-sections :deep(.prediction-section) {
  padding: 0;
}
</style>