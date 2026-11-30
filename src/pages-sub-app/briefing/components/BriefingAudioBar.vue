<template>
  <view class="audio-bar" @tap="detailable ? $emit('detail') : $emit('toggle')">
    <view class="play-btn" @tap.stop="$emit('toggle')">
      <SvgIcon :name="playing ? 'pause-fill' : 'play-fill'" size="40rpx" color="#ffffff" />
    </view>
    <view class="audio-info">
      <text class="audio-status">{{ statusText }}</text>
      <text class="audio-meta">{{ metaText }}</text>
    </view>
    <text v-if="detailable" class="audio-arrow">›</text>
  </view>
</template>

<script setup lang="ts">
import SvgIcon from '@/shared/components/SvgIcon.vue'

withDefaults(defineProps<{
  statusText?: string
  metaText?: string
  playing?: boolean
  /** 是否展示「›」并允许点击条体进入详情；详情页自身传 false，点击条体即播放/暂停。 */
  detailable?: boolean
}>(), {
  statusText: '播报已生成',
  metaText: '点击查看完整播报',
  playing: false,
  detailable: true,
})

defineEmits<{
  (event: 'toggle'): void
  (event: 'detail'): void
}>()
</script>

<style lang="scss" scoped>
/* 与正式页音频入口条同款尺寸与留白 */
.audio-bar {
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 28rpx 32rpx;
  background: #ffffff;
  margin-bottom: 24rpx;
  border-radius: 20rpx;
  border: 1rpx solid $line;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.04);
}

.play-btn {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  background: $primary;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.audio-info {
  flex: 1;
  min-width: 0;
}

.audio-status {
  font-size: 28rpx;
  color: $ink;
  font-weight: 600;
  display: block;
}

.audio-meta {
  font-size: 22rpx;
  color: #9ca3af;
  margin-top: 4rpx;
  display: block;
}

.audio-arrow {
  font-size: 36rpx;
  color: #9ca3af;
  flex-shrink: 0;
}
</style>
