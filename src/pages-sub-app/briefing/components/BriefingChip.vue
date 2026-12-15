<template>
  <view class="chip" :class="[`tone-${tone}`, `span-${span}`]">
    <view class="chip-line">
      <text class="chip-label">{{ label }}</text>
      <text v-if="value" class="chip-value">{{ value }}</text>
    </view>
    <text v-if="sub" class="chip-sub">{{ sub }}</text>
  </view>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  label: string
  value?: string
  sub?: string
  tone?: 'up' | 'down' | 'neutral' | 'primary' | 'danger'
  /** half=两列网格；auto=按内容流式（短词） */
  span?: 'half' | 'auto'
}>(), {
  value: '',
  sub: '',
  tone: 'neutral',
  span: 'auto',
})
</script>

<style lang="scss" scoped>
/* 统一数据胶囊：大盘指数 / 板块涨跌 / 午后前瞻共用同一套尺寸与圆角 */
.chip {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 2rpx;
  padding: 10rpx 16rpx;
  border-radius: 12rpx;
  background: rgba(148, 163, 184, 0.08);
  min-width: 0;
}

.chip.span-half {
  flex: 0 0 calc(50% - 4rpx);
  width: calc(50% - 4rpx);
}

.chip.span-auto {
  flex: 0 0 auto;
}

.chip-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8rpx;
  min-width: 0;
}

.chip-label {
  font-size: 22rpx;
  font-weight: 500;
  color: #4b5563;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chip-value {
  font-size: 22rpx;
  font-weight: 700;
  flex-shrink: 0;
}

.chip-sub {
  font-size: 20rpx;
  color: #9ca3af;
  line-height: 1.2;
}

.tone-up {
  background: rgba(224, 69, 69, 0.07);

  .chip-value { color: #e04545; }
}

.tone-down {
  background: rgba(43, 168, 74, 0.07);

  .chip-value { color: #2ba84a; }
}

.tone-neutral {
  background: rgba(148, 163, 184, 0.10);

  .chip-value { color: #64748b; }
}

.tone-primary {
  background: rgba(11, 95, 255, 0.06);

  .chip-label { color: #0b5fff; }
}

.tone-danger {
  background: rgba(224, 69, 69, 0.07);

  .chip-label { color: #e04545; }
}
</style>
