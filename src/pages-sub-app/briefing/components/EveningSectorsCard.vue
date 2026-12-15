<template>
  <view class="insight-row">
    <view class="insight-icon sector">
      <text class="insight-icon-text">块</text>
    </view>
    <view class="insight-body">
      <view class="insight-top">
        <text class="insight-source">板块行情</text>
      </view>

      <!-- 领涨板块：两列胶囊 -->
      <view v-if="topGainers.length" class="block">
        <view class="chip-list">
          <BriefingChip
            v-for="s in topGainers"
            :key="`g-${s.name}`"
            :label="s.name"
            :value="formatPct(s.pctChange)"
            :tone="pctChangeTone(s.pctChange)"
            span="half"
          />
        </view>
      </view>

      <!-- 领跌板块：两列胶囊 -->
      <view v-if="topLosers.length" class="block">
        <view class="chip-list">
          <BriefingChip
            v-for="s in topLosers"
            :key="`l-${s.name}`"
            :label="s.name"
            :value="formatPct(s.pctChange)"
            :tone="pctChangeTone(s.pctChange)"
            span="half"
          />
        </view>
      </view>

      <!-- 空态 -->
      <view v-if="!topGainers.length && !topLosers.length" class="empty">
        <text class="empty-text">本日板块数据暂无</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { MarketTracePresentation } from '@/modules/analytics/utils/marketTraceReview'
import { pctChangeTone } from '@/shared/utils/eveningBriefCards'
import BriefingChip from './BriefingChip.vue'

const props = defineProps<{
  /** 只依赖板块排行，避免调用方为一张卡构造完整 MarketTracePresentation */
  presentation: Pick<MarketTracePresentation, 'sectorRanking'>
}>()

const topGainers = computed(() => props.presentation.sectorRanking.topGainers)
const topLosers = computed(() => props.presentation.sectorRanking.topLosers)

function formatPct(v: number | null): string {
  if (v === null) return '--'
  return `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`
}
</script>

<style lang="scss" scoped>
/* 样式对齐早报 Agent 洞见行 */
.insight-row {
  display: flex;
  gap: 24rpx;
  align-items: flex-start;
  background: #ffffff;
  border-radius: 20rpx;
  padding: 24rpx 28rpx;
  margin-bottom: 16rpx;
  border: 1rpx solid $line;
  box-shadow: 0 1rpx 4rpx rgba(0, 0, 0, 0.03);
}

.insight-icon {
  width: 64rpx;
  height: 64rpx;
  border-radius: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: $primary;

  &.sector {
    background: #7c3aed;
  }
}

.insight-icon-text {
  font-size: 28rpx;
  font-weight: 700;
  color: #ffffff;
}

.insight-body {
  flex: 1;
  min-width: 0;
}

.insight-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12rpx;
}

.insight-source {
  font-size: 28rpx;
  font-weight: 600;
  color: $ink;
  line-height: 1.4;
}

.block {
  margin-bottom: 12rpx;

  &:last-child {
    margin-bottom: 0;
  }
}

.chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}

.empty {
  padding: 16rpx 0;
  text-align: center;
}

.empty-text {
  font-size: 24rpx;
  color: #9ca3af;
}
</style>
