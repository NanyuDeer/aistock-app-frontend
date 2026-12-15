<template>
  <SubPageCard2 :title="'早点听'" :subtitle="subtitleText" back-url="/modules/home/pages/index">
    <view class="briefing-content">
      <view v-if="loading" class="loading-state">
        <text class="loading-text">报告加载中...</text>
      </view>

      <template v-else>
        <view v-if="error" class="state-card">
          <text class="state-text">{{ error }}</text>
          <view class="state-btn" @tap="load">
            <text class="state-btn-text">重试</text>
          </view>
        </view>

        <view v-else-if="!envelope" class="empty-state">
          <SvgIcon name="file-line" size="80rpx" color="#9ca3af" />
          <text class="empty-text">{{ date }} 暂无{{ currentTab.label }}数据</text>
          <text class="empty-hint">请确认后端 /api/agent/briefing 已部署</text>
        </view>

        <BriefingView
          v-else
          :envelope="envelope"
          :playing="playing"
          @toggle-play="playing = !playing"
          @detail="onDetail"
        />

        <!-- 日期 / 报告类型切换：与正式页 briefing/index.vue 同款工具栏 -->
        <view class="briefing-toolbar">
          <view class="type-switch">
            <view
              v-for="tab in TABS"
              :key="tab.slot"
              :class="['type-btn', slot === tab.slot ? 'active' : '']"
              @tap="switchSlot(tab.slot)"
            >
              <text class="type-btn-text">{{ tab.label }}</text>
            </view>
          </view>
          <view class="date-nav">
            <view class="date-btn" @tap="shiftDate(-1)">
              <SvgIcon name="arrow-left-line" size="32rpx" color="#0b5fff" />
              <text class="date-btn-text">前一天</text>
            </view>
            <view class="date-btn" @tap="shiftDate(1)">
              <text class="date-btn-text">后一天</text>
              <SvgIcon name="arrow-right-line" size="32rpx" color="#0b5fff" />
            </view>
          </view>
        </view>
      </template>
    </view>

    <template #header-right>
      <text class="mode-badge">API</text>
    </template>
  </SubPageCard2>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import dayjs from 'dayjs'
import { agentApi } from '@/shared/api/modules/agent'
import type { BriefingEnvelopeV1, BriefingSlot } from '@/shared/types/briefing'
import SubPageCard2 from '@/shared/components/SubPageCard2.vue'
import SvgIcon from '@/shared/components/SvgIcon.vue'
import BriefingView from './components/BriefingView.vue'

const TABS: Array<{ slot: BriefingSlot; label: string }> = [
  { slot: 'pre', label: '晨报' },
  { slot: 'mid', label: '午间报' },
  { slot: 'post', label: '晚报' },
]

/** 晚报专属区块：随 briefing.v1 信封的 evening_extras 下发 */
const slot = ref<BriefingSlot>('pre')
const date = ref(dayjs().format('YYYY-MM-DD'))
const envelope = ref<BriefingEnvelopeV1 | null>(null)
const loading = ref(false)
const error = ref('')
const playing = ref(false)

const currentTab = computed(() => TABS.find((tab) => tab.slot === slot.value) ?? TABS[0])
const subtitleText = computed(() => `${date.value} · ${currentTab.value.label} · 本地打样`)

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  playing.value = false
  try {
    envelope.value = await agentApi.getBriefing(slot.value, date.value)
  } catch (e) {
    envelope.value = null
    error.value = e instanceof Error ? e.message : '加载失败，请确认后端 /api/agent/briefing 已部署'
  } finally {
    loading.value = false
  }
}

function switchSlot(next: BriefingSlot): void {
  if (slot.value === next) return
  slot.value = next
  void load()
}

function shiftDate(delta: number): void {
  date.value = dayjs(date.value).add(delta, 'day').format('YYYY-MM-DD')
  void load()
}

function onDetail(): void {
  uni.showToast({ title: '打样页：详情跳转待接', icon: 'none' })
}

onLoad((query) => {
  const slotParam = query?.slot
  if (slotParam === 'pre' || slotParam === 'mid' || slotParam === 'post') {
    slot.value = slotParam
  }
  const dateParam = query?.date
  if (typeof dateParam === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
    date.value = dateParam
  }
  void load()
})
</script>

<style lang="scss" scoped>
/* 与正式页 briefing/index.vue 的内容区留白一致 */
.briefing-content {
  padding: 32rpx;
}

.loading-state {
  display: flex;
  justify-content: center;
  padding: 120rpx 0;
}

.loading-text {
  font-size: 28rpx;
  color: $ink-soft;
}

.state-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20rpx;
  padding: 80rpx 32rpx;
  background: #ffffff;
  border-radius: 20rpx;
  border: 1rpx solid $line;
}

.state-text {
  font-size: 26rpx;
  color: #6b7a99;
  text-align: center;
}

.state-btn {
  padding: 12rpx 36rpx;
  border-radius: 999rpx;
  background: $primary;
}

.state-btn-text {
  font-size: 24rpx;
  color: #ffffff;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  padding: 120rpx 0;
}

.empty-text {
  font-size: 28rpx;
  color: $ink-soft;
}

.empty-hint {
  font-size: 22rpx;
  color: #9ca3af;
  text-align: center;
  padding: 0 40rpx;
}

.mode-badge {
  padding: 6rpx 16rpx;
  border-radius: 8rpx;
  background: rgba(11, 95, 255, 0.08);
  color: $primary;
  font-size: 20rpx;
  font-weight: 600;
}

/* 与正式页同款：晨报/午间报/晚报切换 + 日期切换 */
.briefing-toolbar {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  margin-top: 36rpx;
}

.type-switch {
  display: flex;
  gap: 16rpx;
}

.type-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16rpx 0;
  border-radius: 12rpx;
  background: #ffffff;
  border: 2rpx solid $line;
}

.type-btn.active {
  background: $primary;
  border-color: $primary;
}

.type-btn-text {
  font-size: 28rpx;
  font-weight: 600;
  color: $ink-soft;
}

.type-btn.active .type-btn-text {
  color: #ffffff;
}

.date-nav {
  display: flex;
  justify-content: space-between;
}

.date-btn {
  display: flex;
  align-items: center;
  gap: 6rpx;
  padding: 14rpx 22rpx;
  background: #ffffff;
  border-radius: 999rpx;
  box-shadow: 0 2rpx 8rpx rgba(11, 95, 255, 0.08);
}

.date-btn-text {
  font-size: 24rpx;
  color: $primary;
}
</style>
