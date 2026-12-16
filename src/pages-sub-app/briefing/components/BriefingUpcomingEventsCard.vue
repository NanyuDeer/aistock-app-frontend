<template>
  <view v-if="events.length" class="upcoming-card">
    <view class="upcoming-head">
      <text class="upcoming-star">◆</text>
      <text class="upcoming-title">本周关注</text>
      <text class="upcoming-tz">美东时间</text>
    </view>

    <view
      v-for="event in normalized"
      :key="`${event.event_key}:${event.dateText}`"
      class="upcoming-row"
      :class="event.importance >= 5 ? 'is-top' : ''"
    >
      <view class="upcoming-date-col">
        <text class="upcoming-date">{{ event.dateText }}</text>
        <text v-if="event.aShareClosed" class="upcoming-closed">A股休市</text>
      </view>

      <view class="upcoming-body">
        <view class="upcoming-line">
          <view :class="['upcoming-dot', event.importance >= 5 ? 'dot-top' : 'dot-high']" />
          <text class="upcoming-name">{{ event.title }}</text>
        </view>
        <text class="upcoming-time">{{ event.timeText }}</text>
      </view>

      <text class="upcoming-note">预计</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { BriefingUpcomingEvent } from '@/shared/types/briefing'

const props = defineProps<{
  events: BriefingUpcomingEvent[]
}>()

interface NormalizedEvent {
  event_key: string
  title: string
  dateText: string
  timeText: string
  importance: number
  aShareClosed: boolean
}

const normalized = computed<NormalizedEvent[]>(() => props.events.map((e) => ({
  event_key: e.event_key,
  title: e.title,
  dateText: formatDate(e.event_date),
  // FE-2 红线：day 精度只知道日期，绝不显示具体时刻
  timeText: e.time_precision === 'exact' && e.event_time
    ? e.event_time
    : '当日待公布',
  importance: e.importance,
  aShareClosed: e.a_share_closed === true,
})))

function formatDate(isoDate: string): string {
  const parts = isoDate.split('-')
  if (parts.length !== 3) return isoDate
  return `${Number(parts[1])}月${Number(parts[2])}日`
}
</script>

<style lang="scss" scoped>
.upcoming-card {
  background: #ffffff;
  border-radius: 20rpx;
  padding: 28rpx;
  margin-bottom: 24rpx;
  border: 1rpx solid $line;
  box-shadow: 0 1rpx 4rpx rgba(0, 0, 0, 0.03);
}

.upcoming-head {
  display: flex;
  align-items: center;
  gap: 10rpx;
  margin-bottom: 20rpx;
}

.upcoming-star {
  font-size: 22rpx;
  color: $primary;
}

.upcoming-title {
  font-size: 28rpx;
  font-weight: 700;
  color: $ink;
}

.upcoming-tz {
  margin-left: auto;
  font-size: 20rpx;
  color: #9ca3af;
  border: 1rpx solid $line;
  border-radius: 999rpx;
  padding: 4rpx 16rpx;
}

.upcoming-row {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
  padding: 16rpx 0;
  border-top: 1rpx solid $line;
}

.upcoming-row:first-of-type {
  border-top: none;
  padding-top: 4rpx;
}

.upcoming-row.is-top .upcoming-name {
  font-weight: 700;
  color: $ink;
}

.upcoming-date-col {
  width: 150rpx;
  flex-shrink: 0;
}

.upcoming-date {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
  color: #1f2937;
}

.upcoming-closed {
  display: inline-block;
  margin-top: 4rpx;
  font-size: 18rpx;
  color: #b45309;
  background: #fef3c7;
  border-radius: 6rpx;
  padding: 2rpx 8rpx;
}

.upcoming-body {
  flex: 1;
  min-width: 0;
}

.upcoming-line {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.upcoming-dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  flex-shrink: 0;
}

.upcoming-dot.dot-top {
  background: #ef4444;
}

.upcoming-dot.dot-high {
  background: #f59e0b;
}

.upcoming-name {
  font-size: 26rpx;
  color: #374151;
  line-height: 1.4;
}

.upcoming-time {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: #9ca3af;
}

.upcoming-note {
  font-size: 20rpx;
  color: #9ca3af;
  flex-shrink: 0;
  padding-top: 4rpx;
}
</style>
