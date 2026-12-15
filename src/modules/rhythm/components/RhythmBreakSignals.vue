<template>
  <view v-if="visible" class="rbs">
    <text class="rbs__title">什么会打破这个平衡</text>
    <view v-if="shown.length" class="rbs__list">
      <view
        v-for="(s, i) in shown"
        :key="`${s.direction}-${i}`"
        class="rbs__item"
        :class="[`rbs__item--${s.direction}`, { 'rbs__item--calendar': !!s.expected_at }]"
      >
        <text class="rbs__arrow">{{ s.direction === 'up' ? '↑' : '↓' }}</text>
        <text class="rbs__watch">{{ s.watch }}</text>
        <text class="rbs__threshold">{{ s.threshold }}</text>
        <text v-if="s.expected_at" class="rbs__cal-icon">📅</text>
        <text class="rbs__when" :class="{ 'rbs__when--tbd': !s.expected_at }">{{ dateText(s.expected_at) }}</text>
      </view>
    </view>
    <view v-else class="rbs__gap">
      <text>{{ gapText }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { RhythmBreakSignal, RhythmMarketState } from '@/shared/api/modules/agent'

const props = withDefaults(
  defineProps<{
    state?: RhythmMarketState | null
    signals?: RhythmBreakSignal[] | null
    gap?: string | null
  }>(),
  { state: null, signals: null, gap: '' },
)

/** FA-4：仅横盘/转换态展示破局条件块；其他状态可隐藏 */
const visible = computed(() => props.state === 'range' || props.state === 'transition')
/** FA-5：最多显示三条，超过折叠（后端契约也会拒绝 >3） */
const shown = computed(() => (props.signals ?? []).slice(0, 3))
const gapText = computed(() => props.gap || '行情证据不足，暂无合格破局条件（缺口）')

/** FA-6：有 expected_at 显示日期（MM月DD日，带日历图标）；缺失/非法显示「待定」 */
function dateText(value?: string | null): string {
  const raw = String(value ?? '').trim()
  if (!raw) return '待定'
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return '待定'
  return `${Number(m[2])}月${Number(m[3])}日`
}
</script>

<style lang="scss" scoped>
@import '@/shared/styles/variables.scss';

.rbs {
  margin-top: 16rpx;
  padding: 18rpx 20rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  border: 1rpx solid $line;
}
.rbs__title {
  display: block;
  font-size: 24rpx;
  font-weight: 700;
  color: $ink;
  margin-bottom: 10rpx;
}
.rbs__list { display: flex; flex-direction: column; gap: 10rpx; }
.rbs__item {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8rpx;
  font-size: 22rpx;
  color: $ink;
  line-height: 1.4;
}
.rbs__arrow { font-weight: 700; font-size: 24rpx; }
.rbs__item--up .rbs__arrow { color: $up; }
.rbs__item--down .rbs__arrow { color: $down; }
.rbs__watch { font-weight: 600; min-width: 0; word-break: break-word; }
.rbs__threshold { color: $ink-soft; min-width: 0; word-break: break-word; }
.rbs__cal-icon { font-size: 20rpx; }
.rbs__when { color: $primary; font-weight: 600; }
.rbs__when--tbd { color: $ink-mute; font-weight: 400; }
.rbs__gap { font-size: 22rpx; color: $ink-mute; line-height: 1.5; }
</style>
