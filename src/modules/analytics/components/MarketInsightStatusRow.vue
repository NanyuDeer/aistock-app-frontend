<template>
  <view class="status-row">
    <view class="status-main">
      <text class="regime">{{ insight.regime.label }}</text>
      <text class="days">{{ daysText }}</text>
      <text v-if="insight.shift" class="shift">{{ insight.shift }}</text>
    </view>
    <text v-if="insight.conflict" class="conflict">⚠ {{ insight.conflict }}</text>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { MarketInsight } from '@/shared/api/modules/marketInsight'

const props = defineProps<{ insight: MarketInsight }>()

/** 「今天进入」比「第 1 天」更像人话 */
const daysText = computed(() => (props.insight.regime.days <= 1
  ? '今天进入'
  : `第 ${props.insight.regime.days} 天`))
</script>

<style lang="scss" scoped>
@use '@/shared/styles/variables.scss' as *;

.status-row {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  padding: $spacing-sm $spacing-base;
  margin-top: $spacing-xs;
  border-radius: $r-lg;
  background: $primary-50;
  border: 1rpx solid $primary-100;
}

.status-main { display: flex; align-items: center; flex-wrap: wrap; gap: 12rpx; }

.regime {
  font-size: 28rpx;
  font-weight: 600;
  color: $primary-500;
  padding: 4rpx 16rpx;
  border-radius: $r-full;
  background: $bg-card;
  border: 1rpx solid $primary-100;
}

.days { font-size: $font-size-xs; color: $text-color-secondary; }
.shift { font-size: $font-size-xs; color: $text-color-tertiary; }

/* 矛盾时不折叠：这是最该被看到的一句，用警示色单独一行 */
.conflict {
  font-size: $font-size-sm;
  color: $warning;
  line-height: 1.5;
}
</style>
