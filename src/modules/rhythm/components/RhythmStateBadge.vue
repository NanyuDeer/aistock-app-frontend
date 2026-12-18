<template>
  <view class="rsb" :class="[`rsb--${visualKey}`, { 'rsb--pulse': isTransition }]">
    <text class="rsb__icon">{{ icon }}</text>
    <view class="rsb__main">
      <text class="rsb__label">{{ label }}</text>
      <text v-if="subLabel" class="rsb__sub">{{ subLabel }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { RhythmMarketState, RhythmMarketStateStatus } from '@/shared/api/modules/agent'

const props = withDefaults(
  defineProps<{
    state?: RhythmMarketState | null
    status?: RhythmMarketStateStatus | null
  }>(),
  { state: null, status: null },
)

const META: Record<RhythmMarketState, { label: string; sub: string; icon: string }> = {
  trend_up: { label: '上升趋势', sub: '趋势确立', icon: '↑' },
  range: { label: '横盘整理', sub: '相持未破', icon: '⇄' },
  trend_down: { label: '下降趋势', sub: '趋势向下', icon: '↓' },
  transition: { label: '转换中', sub: '平衡正在被打破 · 方向待确认', icon: '✦' },
}

const visualKey = computed(() => props.state ?? 'pending')
const isTransition = computed(() => props.state === 'transition')
const label = computed(() => (props.state ? META[props.state].label : '状态待判'))
const subLabel = computed(() => {
  if (props.state) return META[props.state].sub
  return props.status === 'pending' ? '行情证据不足' : ''
})
const icon = computed(() => (props.state ? META[props.state].icon : '…'))
</script>

<style lang="scss" scoped>
@import '@/shared/styles/variables.scss';

.rsb {
  display: inline-flex;
  align-items: center;
  gap: 12rpx;
  padding: 10rpx 18rpx;
  border-radius: 16rpx;
  border: 2rpx solid transparent;
  line-height: 1.2;
}
.rsb__icon {
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  font-weight: 700;
  color: #fff;
}
.rsb__main { display: flex; flex-direction: column; }
.rsb__label { font-size: 28rpx; font-weight: 700; }
.rsb__sub { font-size: 20rpx; margin-top: 2rpx; opacity: 0.85; }

/* 四态各自颜色/底色；横盘（灰蓝静态）与转换中（橙色脉冲）视觉必须可区分 */
.rsb--trend_up {
  color: #b42318;
  background: #fef3f2;
  border-color: #fecdca;
  .rsb__icon { background: #d92d20; }
}
.rsb--trend_down {
  color: #067647;
  background: #ecfdf3;
  border-color: #abefc6;
  .rsb__icon { background: #12b76a; }
}
.rsb--range {
  color: #334155;
  background: #f1f5f9;
  border-color: #cbd5e1;
  .rsb__icon { background: #64748b; }
}
.rsb--transition {
  color: #b54708;
  background: #fffaeb;
  border-color: #f79009;
  box-shadow: 0 0 0 4rpx rgba(247, 144, 9, 0.14);
  .rsb__icon { background: #f79009; }
}
.rsb--pending {
  color: #667085;
  background: #f2f4f7;
  border-color: #d0d5dd;
  .rsb__icon { background: #98a2b3; }
}

/* FA-7：转换中要有动效/强调，突出「正在破」；减弱动态偏好下保持静态强调 */
.rsb--pulse {
  animation: rsb-breath 1.8s ease-in-out infinite;
}
@keyframes rsb-breath {
  0%, 100% { box-shadow: 0 0 0 4rpx rgba(247, 144, 9, 0.14); }
  50% { box-shadow: 0 0 0 12rpx rgba(247, 144, 9, 0.28); }
}
@media (prefers-reduced-motion: reduce) {
  .rsb--pulse { animation: none; }
}
</style>
