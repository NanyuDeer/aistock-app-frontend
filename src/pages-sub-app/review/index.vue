<template>
  <SubPageCard2 title="交易复盘" no-chat-bar>
    <view class="rr-page">
      <view class="rr-intro">
        <text class="rr-intro__title">新旧链对照（只读回放）</text>
        <text class="rr-intro__desc">
          同一冻结快照下的旧链与新链判断差异。回放写入独立类型，不覆盖历史复盘报告。
        </text>
      </view>

      <view v-if="loading" class="rr-state">
        <LoadingState text="加载回放对照" />
      </view>

      <view v-else-if="error" class="rr-state">
        <EmptyState title="回放对照暂时不可用" :description="error" icon="cloud-off-line" />
        <Button type="ghost" @click="load">重新加载</Button>
      </view>

      <view v-else-if="!items.length" class="rr-state">
        <EmptyState
          title="暂无回放对照"
          description="尚未生成新旧链对照，生成后会出现在这里。"
        />
      </view>

      <view v-for="item in items" :key="item.date" class="rr-card">
        <view class="rr-card__head">
          <text class="rr-card__date">{{ item.date }}</text>
          <Tag type="neutral" size="sm">{{ discoveryText(item) }}</Tag>
        </view>

        <view class="rr-arm">
          <text class="rr-arm__label">旧链</text>
          <view class="rr-arm__body">
            <view class="rr-arm__line">
              <Tag type="neutral" size="sm">{{ statusText(item.baseline.status) }}</Tag>
              <text class="rr-arm__primary">{{ primaryText(item.baseline.primary) }}</text>
            </view>
            <text class="rr-arm__summary">{{ item.baseline.summary || '无摘要' }}</text>
            <text class="rr-arm__meta">
              候选 {{ item.baseline.candidates }} · 证据 {{ item.baseline.evidence }} ·
              回改 {{ item.baseline.revisions }}
            </text>
          </view>
        </view>

        <view class="rr-divider" />

        <view class="rr-arm">
          <text class="rr-arm__label rr-arm__label--new">新链</text>
          <view class="rr-arm__body">
            <view class="rr-arm__line">
              <Tag type="neutral" size="sm">{{ statusText(item.candidate.status) }}</Tag>
              <text class="rr-arm__primary">{{ primaryText(item.candidate.primary) }}</text>
            </view>
            <text class="rr-arm__summary">{{ item.candidate.summary || '无摘要' }}</text>
            <text class="rr-arm__meta">
              候选 {{ item.candidate.candidates }} · 证据 {{ item.candidate.evidence }} ·
              回改 {{ item.candidate.revisions }}
            </text>
          </view>
        </view>

        <text v-if="item.note" class="rr-note">{{ item.note }}</text>

        <view class="rr-card__foot">
          <view class="rr-detail-btn" @tap="goJudgment(item.date)">
            <text class="rr-detail-btn__text">查看研判详情</text>
          </view>
        </view>
      </view>
    </view>
  </SubPageCard2>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import SubPageCard2 from '@/shared/components/SubPageCard2.vue'
import { LoadingState, EmptyState, Tag, Button } from '@/shared/components'
import { reviewRerunApi, type ReviewRerunItem } from '@/shared/api/modules/review'
import { discoveryText, primaryText, statusText } from './display'

const loading = ref(true)
const error = ref('')
const items = ref<ReviewRerunItem[]>([])

async function load() {
  loading.value = true
  error.value = ''
  try {
    const data = await reviewRerunApi.list(30)
    items.value = Array.isArray(data?.items) ? data.items : []
  } catch (e: unknown) {
    const message = (e as { errMsg?: string; message?: string })?.errMsg
      || (e as { message?: string })?.message
      || '请稍后重试'
    error.value = message
  } finally {
    loading.value = false
  }
}

onMounted(load)

function goJudgment(date: string) {
  uni.navigateTo({ url: '/pages-sub-app/review/judgment?date=' + encodeURIComponent(date) })
}
</script>

<style lang="scss" scoped>
.rr-page {
  padding: 24rpx 24rpx 48rpx;
}

.rr-intro {
  padding: 24rpx 28rpx;
  background: $bg-card;
  border-radius: $radius-base;
  margin-bottom: 20rpx;
}

.rr-intro__title {
  display: block;
  font-size: $font-size-lg;
  font-weight: 600;
  color: $ink;
  margin-bottom: 12rpx;
}

.rr-intro__desc {
  display: block;
  font-size: $font-size-base;
  line-height: 1.6;
  color: $ink-soft;
}

.rr-state {
  padding: 80rpx 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24rpx;
}

.rr-card {
  background: $bg-card;
  border-radius: $radius-base;
  padding: 24rpx 28rpx;
  margin-bottom: 20rpx;
  border: 1rpx solid $line-soft;
}

.rr-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 20rpx;
}

.rr-card__date {
  font-size: $font-size-lg;
  font-weight: 700;
  color: $ink;
}

.rr-arm {
  display: flex;
  gap: 20rpx;
}

.rr-arm__label {
  flex: 0 0 64rpx;
  font-size: $font-size-base;
  font-weight: 600;
  color: $ink-mute;
  line-height: 44rpx;
}

.rr-arm__label--new {
  color: $primary;
}

.rr-arm__body {
  flex: 1;
  min-width: 0;
}

.rr-arm__line {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 10rpx;
  flex-wrap: wrap;
}

.rr-arm__primary {
  font-size: $font-size-base;
  font-weight: 600;
  color: $ink;
}

.rr-arm__summary {
  display: block;
  font-size: $font-size-base;
  line-height: 1.6;
  color: $ink-soft;
  margin-bottom: 10rpx;
}

.rr-arm__meta {
  display: block;
  font-size: $font-size-sm;
  color: $ink-mute;
}

.rr-divider {
  height: 1rpx;
  background: $line-soft;
  margin: 20rpx 0;
}

.rr-note {
  display: block;
  margin-top: 16rpx;
  font-size: $font-size-xs;
  color: $ink-faint;
}

.rr-card__foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 16rpx;
}

.rr-detail-btn {
  padding: 8rpx 20rpx;
  background: $primary-50;
  border: 1rpx solid $primary-200;
  border-radius: $r-xs;
}

.rr-detail-btn__text {
  font-size: $font-size-base;
  font-weight: 600;
  color: $primary;
  line-height: $lh-base;
}
</style>
