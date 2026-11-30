<template>
  <view class="highlight-card">
    <view class="highlight-label">
      <text class="highlight-star">★</text>
      <text class="highlight-label-text">{{ label }}</text>
    </view>

    <!-- 头条型：结论即大标题（晨报今日头条 / 午报盘中研判） -->
    <template v-if="variant === 'headline'">
      <text class="highlight-lead">{{ conclusion }}</text>
      <view v-if="tags.length" class="highlight-tags">
        <text v-for="tag in tags" :key="tag.text" class="highlight-tag">{{ tag.text }}</text>
      </view>
    </template>

    <!-- 解析型：小标题 + 正文（晚报大盘洞见） -->
    <template v-else>
      <text v-if="title" class="highlight-title">{{ title }}</text>
      <text class="highlight-conclusion">{{ conclusion }}</text>
    </template>

    <view v-if="detailText" class="highlight-entry" @tap="$emit('detail')">
      <text class="highlight-entry-text">{{ detailText }}</text>
      <SvgIcon name="arrow-right-s-line" size="30rpx" color="#0b5fff" />
    </view>
  </view>
</template>

<script setup lang="ts">
import type { BriefingTag } from '@/shared/types/briefing'
import SvgIcon from '@/shared/components/SvgIcon.vue'

withDefaults(defineProps<{
  label: string
  title?: string
  conclusion: string
  tags?: BriefingTag[]
  /** headline=结论占大标题位；explain=小标题 + 正文 */
  variant?: 'headline' | 'explain'
  /** 底部胶囊入口文案，如「查看完整报告」；为空不渲染 */
  detailText?: string
}>(), {
  title: '',
  tags: () => [],
  variant: 'headline',
  detailText: '',
})

defineEmits<{
  (event: 'detail'): void
}>()
</script>

<style lang="scss" scoped>
/* 与正式页「今日头条 / 大盘洞见」卡片同款：白底圆角 + 左侧主题色竖条 + 顶部 ★ 标签 */
.highlight-card {
  background: #ffffff;
  border-radius: 20rpx;
  padding: 32rpx;
  margin-bottom: 24rpx;
  border: 1rpx solid rgba(77, 124, 254, 0.20);
  border-left: 8rpx solid $primary;
}

.highlight-label {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-bottom: 16rpx;
}

.highlight-star {
  font-size: 24rpx;
  color: $primary;
}

.highlight-label-text {
  font-size: 22rpx;
  font-weight: 700;
  color: $primary;
  letter-spacing: 2rpx;
}

.highlight-lead {
  font-size: 34rpx;
  font-weight: 700;
  color: $ink;
  line-height: 1.4;
  display: block;
}

.highlight-title {
  font-size: 34rpx;
  font-weight: 700;
  color: $ink;
  line-height: 1.4;
  display: block;
  margin-bottom: 16rpx;
}

.highlight-conclusion {
  font-size: 26rpx;
  color: #4b5563;
  line-height: 1.6;
  display: block;
}

.highlight-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 16rpx;
}

.highlight-tag {
  font-size: 22rpx;
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  background: #ffffff;
  color: $primary;
  border: 1rpx solid rgba(77, 124, 254, 0.20);
  font-weight: 500;
}

.highlight-entry {
  display: inline-flex;
  align-items: center;
  gap: 6rpx;
  margin-top: 20rpx;
  background: rgba(11, 95, 255, 0.06);
  border-radius: 999rpx;
  padding: 12rpx 24rpx;
}

.highlight-entry-text {
  font-size: 24rpx;
  font-weight: 600;
  color: $primary;
}
</style>
