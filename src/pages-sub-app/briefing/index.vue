<template>
  <SubPageCard2 :title="'早点听'" :subtitle="subtitleText">
    <view class="briefing-content">
      <!-- 加载中 -->
      <view v-if="loading" class="loading-state">
        <text class="loading-text">报告加载中...</text>
      </view>

      <template v-else>
        <!-- 非交易日回退提示：当日无报告时展示最近可用报告 -->
        <view v-if="isFallback" class="fallback-notice">
          <text class="fallback-notice-text">
            当日（{{ requestedDate }}）播报尚未生成，当前显示最近可用报告（{{ currentDate }}）
          </text>
        </view>

        <!-- 三时段统一渲染：数据来自 briefing.v1 信封（含晚报 evening_extras） -->
        <BriefingView
          v-if="envelope"
          :envelope="envelope"
          :playing="isPlaying"
          :audio-status-text="audioStatusText"
          :audio-meta-text="audioMetaText"
          @toggle-play="togglePlay"
          @detail="onDetail"
        />

        <!-- 无报告 -->
        <view v-else class="empty-state">
          <SvgIcon name="file-line" size="80rpx" color="#9ca3af" />
          <text class="empty-text">{{ emptyText }}</text>
          <text class="empty-hint">{{ emptyHint }}</text>
        </view>

        <!-- 日期切换 -->
        <view class="briefing-toolbar">
          <view class="type-switch">
            <view
              :class="['type-btn', broadcastType === 'morning' ? 'active' : '']"
              @tap="switchType('morning')"
            >
              <text class="type-btn-text">晨报</text>
            </view>
            <view
              :class="['type-btn', broadcastType === 'midday' ? 'active' : '']"
              @tap="switchType('midday')"
            >
              <text class="type-btn-text">午间报</text>
            </view>
            <view
              :class="['type-btn', broadcastType === 'evening' ? 'active' : '']"
              @tap="switchType('evening')"
            >
              <text class="type-btn-text">晚报</text>
            </view>
          </view>
          <view class="date-nav">
            <view class="date-btn" @tap="changeDate(-1)">
              <SvgIcon name="arrow-left-line" size="32rpx" color="#0b5fff" />
              <text class="date-btn-text">前一天</text>
            </view>
            <view class="date-btn" @tap="changeDate(1)">
              <text class="date-btn-text">后一天</text>
              <SvgIcon name="arrow-right-line" size="32rpx" color="#0b5fff" />
            </view>
          </view>
        </view>
      </template>
    </view>
  </SubPageCard2>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { agentApi } from '@/shared/api/modules/agent'
import type { BriefingEnvelopeV1, BriefingSlot } from '@/shared/types/briefing'
import { buildBriefingDetailUrl, normalizeBriefingType, type BriefingTabType } from '@/shared/utils/briefingDetail'
import { shanghaiDateString, addCalendarDays } from '@/shared/utils/tradingTime'
import SubPageCard2 from '@/shared/components/SubPageCard2.vue'
import SvgIcon from '@/shared/components/SvgIcon.vue'
import { usePodcastStore } from '@/shared/store/modules/podcast'
import BriefingView from './components/BriefingView.vue'

/** Tab（前端语义）→ 信封 slot（后端契约） */
const SLOT_BY_TYPE: Record<BriefingTabType, BriefingSlot> = {
  morning: 'pre',
  midday: 'mid',
  evening: 'post',
}

const currentDate = ref('')
const broadcastType = ref<BriefingTabType>('morning')
const loading = ref(true)
/** 统一信封：三时段唯一数据源（含晚报 evening_extras） */
const envelope = ref<BriefingEnvelopeV1 | null>(null)

/** 悬浮播报 store：音频统一由全局悬浮窗承载，跨页切换状态不丢 */
const podcastStore = usePodcastStore()
/** 播放状态来自悬浮窗 store（FloatingPodcast AudioPlayer 事件同步），页面内按钮与悬浮球状态一致 */
const isPlaying = computed(() => podcastStore.playing)

/** 无当日报告时最多向前回退的自然日数（覆盖周末与长假缺口）。 */
const MAX_FALLBACK_DAYS = 7
/** 是否正在展示回退得到的最近可用报告（非交易日场景）。 */
const isFallback = ref(false)
/** 用户请求的原始日期，当日无报告时用于回退提示。 */
const requestedDate = ref('')
/** 加载序号：类型/日期切换时递增，用于丢弃过期请求的迟到结果（防竞态覆盖） */
let loadSeq = 0

const subtitleText = computed(() => {
  const typeLabel = broadcastType.value === 'morning'
    ? '晨报'
    : broadcastType.value === 'midday' ? '午间报' : '晚报'
  if (currentDate.value) {
    return `${currentDate.value} · ${typeLabel} · AI 生成内容，仅供参考`
  }
  return 'AI 生成内容，仅供参考'
})

const audioPath = computed(() => envelope.value?.audio_path || null)

/** 音频入口文案：根据播报类型动态展示"AI 早报音频"/"AI 午间报音频"/"AI 晚报音频" */
const audioLabelText = computed(() => {
  if (broadcastType.value === 'morning') return 'AI 早报音频'
  if (broadcastType.value === 'midday') return 'AI 午间报音频'
  return 'AI 晚报音频'
})

/** 音频条副文案：午间报无独立播报详情页，仅标注类型，不引导跳转详情 */
const audioMetaText = computed(() => {
  return broadcastType.value === 'midday'
    ? audioLabelText.value
    : `${audioLabelText.value} · 播报详情 ›`
})

const audioStatusText = computed(() => (isPlaying.value ? '播放中' : '点击播放'))

const emptyText = computed(() => {
  return broadcastType.value === 'midday' ? '今日午间报尚未生成' : '今日播报尚未生成'
})

const emptyHint = computed(() => {
  // 与生成时刻对齐（见 useBriefingCard.briefingTypeAtShanghaiTime）：
  // 晨报 9:10 / 午间报 12:05 / 晚报 15:30 后生成。
  if (broadcastType.value === 'midday') return '请在 12:05 后查看'
  if (broadcastType.value === 'evening') return '请在 15:30 后查看'
  return '请在 9:10 后查看'
})

/** 点击音频卡片/完整报告入口：午间报跳完整报告，晨/晚报进播报详情页 */
function onDetail() {
  if (broadcastType.value === 'midday') {
    openMiddayFullReport()
    return
  }
  goDetail()
}

/** 点击音频卡片进入双人播报详情页，查看主持人/分析师对话。 */
function goDetail() {
  // 午间报无独立播报详情页（方案 A 只回填 audio_path，不产独立广播报告）
  if (broadcastType.value === 'midday') return
  uni.navigateTo({
    url: buildBriefingDetailUrl(currentDate.value, broadcastType.value),
  })
}

/** 午间报完整报告跳转 agent-report（intent=midday）展示 details 全文；页面本身只保留精简结论。 */
function openMiddayFullReport() {
  uni.navigateTo({
    url: `/modules/chat/pages/agent-report?intent=midday&date=${currentDate.value}`,
  })
}

/**
 * 播放/暂停：音频统一由全局悬浮窗（FloatingPodcast）承载。
 * 播放状态、进度、暂停/继续都在悬浮窗内，页面切到详情/返回后状态不丢。
 */
function togglePlay() {
  if (!audioPath.value) {
    uni.showToast({ title: '语音生成中', icon: 'none' })
    return
  }
  const filename = audioPath.value.split('/').pop() || ''
  const key = `briefing-${broadcastType.value}-${currentDate.value}`
  if (podcastStore.playing) {
    podcastStore.pause()
    return
  }
  // 已就绪同源音频 → 续播（不重置 src）；否则重新开始播放
  if (podcastStore.status === 'ready' && podcastStore.cacheKey === key) {
    podcastStore.resume()
    return
  }
  const label = broadcastType.value === 'morning'
    ? 'AI 早报'
    : broadcastType.value === 'midday' ? 'AI 午间报' : 'AI 晚报'
  // 传相对路径：FloatingPodcast 按 API 前缀（/api）拼接完整地址，与 generatePodcast 返回格式一致
  podcastStore.playDirect(`/api/agent/audio/${filename}`, key, label, 0)
}

/** 前一天/后一天：按交易日历跳档，自动跳过非交易日；接口异常时退回自然日加减 */
async function changeDate(delta: number) {
  try {
    currentDate.value = delta > 0
      ? await agentApi.getNextTradingDay(currentDate.value)
      : await agentApi.getPreviousTradingDay(currentDate.value)
  } catch (err) {
    console.error('切换交易日失败，退回自然日加减:', err)
    currentDate.value = addCalendarDays(currentDate.value, delta)
  }
  // 手动切换后退出"回退最近可用报告"状态
  isFallback.value = false
  requestedDate.value = ''
  loadReport()
}

/** 切换晨报/午间报/晚报：状态切换 + 重载当前类型报告。
 *  不重建页面（uni.redirectTo 同路由重建/复用在 H5 下不确定，会导致加载竞态、内容丢失）；
 *  类型间数据残留由 fetchReportFor 各分支清空兜底。H5 端用 replaceState 同步地址栏类型参数。 */
function switchType(type: BriefingTabType) {
  if (broadcastType.value === type) return
  broadcastType.value = type
  loadReport()
  // #ifdef H5
  syncUrlType(type)
  // #endif
}

// #ifdef H5
/** H5 端同步 URL 类型参数：仅更新地址栏（replaceState 不触发路由导航，页面不重建） */
function syncUrlType(type: BriefingTabType) {
  try {
    const url = new URL(window.location.href)
    url.searchParams.set('type', type)
    url.searchParams.set('date', currentDate.value)
    history.replaceState(null, '', url.toString())
  } catch {
    /* 忽略：地址栏同步失败不影响功能 */
  }
}
// #endif

/**
 * 拉取指定日期的 briefing.v1 信封并写入展示状态，返回是否找到可用内容。
 * seq 为发起时的加载序号：await 期间类型/日期可能被再次切换（loadSeq 递增），
 * 迟到结果必须丢弃，否则旧请求会覆盖新状态。
 */
async function fetchReportFor(date: string, seq: number): Promise<boolean> {
  const slot = SLOT_BY_TYPE[broadcastType.value]
  try {
    const result = await agentApi.getBriefing(slot, date)
    if (seq !== loadSeq) return false
    envelope.value = result
    return result !== null
  } catch {
    // 过期请求的异常不落状态（新请求会自行初始化）
    if (seq !== loadSeq) return false
    envelope.value = null
    return false
  }
}

async function loadReport() {
  if (!currentDate.value) return
  // 每次加载递增序号：使仍在进行中的旧请求过期，丢弃其迟到结果（防竞态覆盖）
  const seq = ++loadSeq
  loading.value = true
  envelope.value = null
  // 切换日期/类型：暂停悬浮窗播放（避免旧报告音频继续，用户可手动续播）
  podcastStore.pause()

  const requested = currentDate.value
  isFallback.value = false
  requestedDate.value = ''

  try {
    // 非交易日/当日未生成时，向前回退到最近一个存在报告的日期并明确标注。
    let found = false
    for (let offset = 0; offset <= MAX_FALLBACK_DAYS; offset++) {
      const date = offset === 0 ? requested : addCalendarDays(requested, -offset)
      if (await fetchReportFor(date, seq)) {
        if (seq !== loadSeq) return // 已切换到新加载，丢弃本轮回退结果
        if (offset > 0) {
          currentDate.value = date
          isFallback.value = true
          requestedDate.value = requested
        }
        found = true
        break
      }
    }
    if (seq !== loadSeq) return
    if (!found) {
      // 回退窗口内无任何报告：保持请求日期，展示空状态。
      currentDate.value = requested
    }
  } finally {
    if (seq === loadSeq) loading.value = false
  }
}

onLoad((options) => {
  const opts = options as Record<string, string> || {}
  broadcastType.value = normalizeBriefingType(opts.type)
  // 未传日期时用上海交易日：toISOString 返回 UTC 日期，凌晨 0:00-8:00
  // （上海时间）期间 UTC 仍是前一天，会取到错误的播报。
  currentDate.value = opts.date || shanghaiDateString()
  loadReport()
})
</script>

<style lang="scss" scoped>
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

/* 非交易日回退提示 */
.fallback-notice {
  background: rgba(217, 119, 6, 0.08);
  border: 1rpx solid rgba(217, 119, 6, 0.20);
  border-radius: 16rpx;
  padding: 16rpx 24rpx;
  margin-bottom: 24rpx;
}

.fallback-notice-text {
  font-size: 22rpx;
  color: #92400e;
  line-height: 1.5;
}

/* 空状态 */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 120rpx 0;
}

.empty-text {
  font-size: 28rpx;
  color: $ink-soft;
  margin-top: 24rpx;
  margin-bottom: 12rpx;
}

.empty-hint {
  font-size: 22rpx;
  color: #9ca3af;
}

/* 晨报/晚报切换 + 日期切换组合工具栏 */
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

/* 日期切换 */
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
