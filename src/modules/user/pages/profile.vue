<template>
  <SubPageCard title="我的">
    <view class="profile-content">
      <!-- 用户信息卡片 -->
      <view class="user-card">
        <view class="user-info">
          <view class="avatar-wrap">
            <image
              v-if="userInfo?.avatar"
              :src="userInfo.avatar"
              class="avatar-img"
              mode="aspectFill"
            />
            <SvgIcon v-else name="user-smile-line" size="56rpx" color="#ffffff" />
          </view>
          <view class="user-detail">
            <view class="nickname-row">
              <input
                v-if="editingNickname"
                v-model="nicknameDraft"
                class="nickname-input"
                type="text"
                maxlength="12"
                placeholder="请输入昵称"
                placeholder-class="nickname-placeholder"
                confirm-type="done"
                @confirm="saveNickname"
              />
              <text v-else-if="isLoggedIn" class="user-name">{{ nicknameDisplay }}</text>
              <text v-else class="user-name login-prompt" @tap="goLogin">点击登录</text>
              <!-- 更改昵称入口：登录后展示，编辑态下变「保存」 -->
              <text
                v-if="isLoggedIn"
                class="nickname-edit"
                @tap.stop="editingNickname ? saveNickname() : startEditNickname()"
              >{{ editingNickname ? '保存' : '更改昵称' }}</text>
            </view>
            <text v-if="isLoggedIn && userInfo?.createdAt" class="user-since">
              加入于 {{ formatJoinDate(userInfo.createdAt) }}
            </text>
          </view>
        </view>
      </view>

      <!-- 推送设置 -->
      <view v-if="isLoggedIn" class="section">
        <text class="section-title">推送设置</text>
        <Card flush>
          <ListCell title="自选股异动" description="重大利好/利空实时推送" :border="true">
            <template #value>
              <Switch v-model="settings.stock_push" @change="(val) => onSettingChange('stock_push', val)" />
            </template>
          </ListCell>
          <ListCell title="机构调研推荐" description="每日 9:00 和 17:00 推送" :border="true">
            <template #value>
              <Switch v-model="settings.outbreak_push" @change="(val) => onSettingChange('outbreak_push', val)" />
            </template>
          </ListCell>
          <ListCell title="风口龙头" description="每日 8:30 推送" :border="true">
            <template #value>
              <Switch v-model="settings.leader_push" @change="(val) => onSettingChange('leader_push', val)" />
            </template>
          </ListCell>
          <ListCell title="自选股洞察推送" description="自选股触发涨停雷达时推送洞察" :border="true">
            <template #value>
              <Switch v-model="settings.watchlist_insight_push" @change="(val) => onSettingChange('watchlist_insight_push', val)" />
            </template>
          </ListCell>
        </Card>
      </view>

      <!-- 我的自选股 -->
      <view v-if="isLoggedIn && favoriteStocks.length" class="section">
        <view class="section-header">
          <text class="section-title">我的自选股</text>
          <text class="section-count">{{ favoriteStocks.length }} 只</text>
        </view>
        <Card flush>
          <ListCell
            v-for="(stock, idx) in favoriteStocks"
            :key="idx"
            :title="stock.name"
            :description="stock.symbol"
            :border="true"
            clickable
            @click="goStockDetail(stock.symbol)"
          >
            <template #value>
              <Tag size="sm">{{ stock.market || 'SH' }}</Tag>
              <text class="fav-date">{{ formatDate(stock.addedAt || '') }}</text>
            </template>
          </ListCell>
        </Card>
      </view>

      <!-- B8：AI 个性化服务说明 + 删除权（2026-08-12 验收裁决） -->
      <view v-if="isLoggedIn" class="section">
        <text class="section-title">AI 个性化服务</text>
        <Card>
          <view class="ai-personal-section">
            <text class="as-desc">AI 对话可能参考您的投资偏好与风险偏好进行个性化回答（昵称/投资偏好/风险偏好）。您可随时删除上述个性化信息，删除后 AI 将按通用方式回答。</text>

            <!-- opt-in 开关：默认关闭；关闭只停采，不删已生成结果（spec §3.4/§3.9） -->
            <view class="pref-block">
              <view class="pref-head">
                <text class="pref-label">AI 个性化分析</text>
                <Switch
                  v-model="profileMiningEnabled"
                  class="profile-mining-switch"
                  @change="onProfileMiningChange"
                />
              </view>
              <text class="as-desc">开启后，系统会根据你的自选股、提问与洞察事件分析画像特征，仅用于个性化回答。可随时关闭；关闭只停止分析，不会自动删除已生成结果，如需删除请点击「清除 AI 推断结果」。</text>
            </view>

            <!-- 推断计数 + 清除（只展示计数，不展示推断内容） -->
            <view class="pref-block">
              <view class="pref-head">
                <text class="pref-label">AI 已了解你的 {{ inferenceMeta.count }} 个特征</text>
                <text class="pref-clear" @tap="handleClearInferences">清除 AI 推断结果</text>
              </view>
            </view>

            <!-- 投资偏好：标签输入（画像自动挖掘一期，激活 Phase 4-3 空转链路） -->
            <view class="pref-block">
              <view class="pref-head">
                <text class="pref-label">投资偏好</text>
                <text class="pref-count">{{ investmentPreferences.length }}/{{ MAX_PREFERENCE_COUNT }}</text>
              </view>
              <view v-if="investmentPreferences.length" class="pref-tags">
                <view v-for="item in investmentPreferences" :key="item" class="pref-tag">
                  <text class="pref-tag__text">{{ item }}</text>
                  <view class="pref-tag__remove" @tap="removeInvestmentPreference(item)">
                    <SvgIcon name="close-line" size="22rpx" color="#0b5fff" />
                  </view>
                </view>
              </view>
              <view class="pref-input-row">
                <Input
                  v-model="preferenceDraft"
                  class="pref-input"
                  placeholder="如：白酒、半导体（单个不超过 20 字）"
                  :maxlength="MAX_PREFERENCE_LENGTH"
                />
                <Button
                  class="pref-add"
                  size="sm"
                  :disabled="investmentPreferences.length >= MAX_PREFERENCE_COUNT"
                  @click="addInvestmentPreference"
                >添加</Button>
              </view>
            </view>

            <!-- 风险偏好：三档选择器（提交值必须在 conservative/balanced/aggressive 内） -->
            <view class="pref-block">
              <text class="pref-label">风险偏好</text>
              <Segmented
                :items="RISK_TOLERANCE_ITEMS"
                :model-value="riskTolerance"
                full-width
                @change="onRiskToleranceChange"
              />
            </view>

            <Button type="danger" block @click="handleDeleteProfile">删除我的个性化信息</Button>
          </view>
        </Card>
      </view>

      <!-- 菜单项 -->
      <view class="section">
        <Card flush>
          <ListCell title="自选股" clickable showArrow :border="true" @click="goFavorites">
            <template #prefix>
              <SvgIcon name="bar-chart-line" size="36rpx" color="#4b5a7a" />
            </template>
          </ListCell>
          <ListCell title="事件关注" clickable showArrow :border="true" @click="goFollowedEvents">
            <template #prefix>
              <SvgIcon name="bookmark-3-line" size="36rpx" color="#4b5a7a" />
            </template>
          </ListCell>
          <ListCell
            title="交易复盘"
            description="旧链 / 新链回放对照"
            clickable
            showArrow
            :border="true"
            @click="goReviewRerun"
          >
            <template #prefix>
              <SvgIcon name="article-line" size="36rpx" color="#4b5a7a" />
            </template>
          </ListCell>
          <ListCell title="账号与安全" description="绑定邮箱 / 微信" clickable showArrow :border="true" @click="goAccountSecurity">
            <template #prefix>
              <SvgIcon name="shield-check-line" size="36rpx" color="#4b5a7a" />
            </template>
          </ListCell>
          <ListCell title="对话引导" description="重置后，新会话将重新显示引导" clickable showArrow :border="true" @click="resetChatGuide">
            <template #prefix>
              <SvgIcon name="chat-history-line" size="36rpx" color="#4b5a7a" />
            </template>
          </ListCell>
          <ListCell title="版本更新" clickable showArrow :border="true" @click="checkUpdate">
            <template #prefix>
              <SvgIcon name="refresh-line" size="36rpx" color="#4b5a7a" />
            </template>
          </ListCell>
          <ListCell title="关于" clickable showArrow :border="true" @click="goAbout">
            <template #prefix>
              <SvgIcon name="information-line" size="36rpx" color="#4b5a7a" />
            </template>
          </ListCell>
        </Card>
      </view>

      <!-- 退出登录 -->
      <view v-if="isLoggedIn" class="section">
        <Button type="danger" block @click="handleLogout">退出登录</Button>
      </view>
    </view>

    <!-- 应用内版本更新弹窗（手动「版本更新」检查后在本页展示；仅前台页面可见） -->
    <UpdateModal />
    <!-- 统一确认/信息弹窗（样式对齐版本更新弹窗） -->
    <ConfirmModal
      v-model:visible="modalVisible"
      :title="modal?.title || ''"
      :content="modal?.content || ''"
      :confirm-text="modal?.confirmText"
      :cancel-text="modal?.cancelText"
      :show-cancel="modal?.showCancel ?? true"
      :danger="modal?.danger ?? false"
      @confirm="handleModalConfirm"
    />
  </SubPageCard>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useUserStore } from '@/shared/store/modules/user'
import { useFavoritesStore } from '@/shared/store/modules/favorites'
import { authApi, type UserSettings } from '@/shared/api/modules/auth'
import {
  clearInferences,
  deleteUserProfile,
  getInferenceMeta,
  getUserProfile,
  isRiskTolerance,
  updateUserProfile,
  type InferenceMeta,
  type RiskTolerance,
  type UserProfile,
} from '@/shared/api/modules/profile'
import { checkAppUpdate } from '@/shared/utils/useAppUpdate'
import SubPageCard from '@/shared/components/SubPageCard.vue'
import SvgIcon from '@/shared/components/SvgIcon.vue'
import { Switch, ListCell, Card, Tag, Button, UpdateModal, ConfirmModal, Input, Segmented } from '@/shared/components'
import { storage, STORAGE_KEYS } from '@/shared/utils/storage'

const userStore = useUserStore()
const favoritesStore = useFavoritesStore()
const isLoggedIn = computed(() => userStore.isLoggedIn())
const userInfo = computed(() => userStore.userInfo)
// 自选股洞察推送默认开启，其余默认关闭（区分策略）；由 API 返回值覆盖
const DEFAULT_SETTINGS: UserSettings = {
  stock_push: false,
  outbreak_push: false,
  leader_push: false,
  watchlist_insight_push: true,
}
const settings = ref<UserSettings>({ ...DEFAULT_SETTINGS })
const favoriteStocks = computed(() => favoritesStore.stocks)

/** 投资偏好：最多 10 项，每项不超过 20 字（与后端校验对齐，前端同步拦截） */
const MAX_PREFERENCE_COUNT = 10
const MAX_PREFERENCE_LENGTH = 20

/** 风险偏好三档：value 必须落在 API 层 RiskTolerance 枚举内，禁止在页面自定义值域 */
const RISK_TOLERANCE_ITEMS: Array<{ label: string; value: RiskTolerance }> = [
  { label: '保守型', value: 'conservative' },
  { label: '平衡型', value: 'balanced' },
  { label: '积极型', value: 'aggressive' },
]

/** 显式画像编辑态（Phase 4-3 注入链路的数据源） */
const investmentPreferences = ref<string[]>([])
const preferenceDraft = ref('')
const riskTolerance = ref<RiskTolerance | ''>('')

/** 画像挖掘 opt-in：默认关闭（user_settings 无 profile_mining 行即关闭） */
const profileMiningEnabled = ref(false)
/** AI 推断元信息：只用于展示计数，绝不展示推断内容（spec §1.2 边界） */
const inferenceMeta = ref<InferenceMeta>({ count: 0, dimensions: [], updated_at: null })

/** 统一确认/信息弹窗状态（替换原生 uni.showModal，样式对齐版本更新弹窗） */
interface ModalOptions {
  title: string
  content: string
  confirmText?: string
  cancelText?: string
  showCancel?: boolean
  danger?: boolean
  onConfirm?: () => void | Promise<void>
}
const modal = ref<ModalOptions | null>(null)
const modalVisible = ref(false)

function openModal(options: ModalOptions) {
  modal.value = options
  modalVisible.value = true
}

function handleModalConfirm() {
  void modal.value?.onConfirm?.()
}

onShow(async () => {
  if (!isLoggedIn.value) return
  await Promise.all([
    loadSettings(),
    loadNickname(),
    loadInferenceMeta(),
    favoritesStore.fetchFavorites({ silent: true }),
  ])
})

/** 默认昵称前缀（首次进入自动分配：用户 + 5 位随机字母数字，如 用户A7k2Q） */
const NICKNAME_PREFIX = '用户'
const NICKNAME_SUFFIX_LEN = 5
const NICKNAME_CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'

/** 昵称本地镜像结构：带 uid 归属，换账号时不会被上一账号的昵称串号 */
interface NicknameCache { uid: string; nickname: string }

function currentUid(): string {
  return String(userInfo.value?.id ?? userInfo.value?.openid ?? '')
}

/** 读取本地镜像：仅当归属当前用户时采用（首帧即可拿到上次展示过的昵称） */
function readCachedNickname(): string {
  const cached = storage.get<NicknameCache>(STORAGE_KEYS.PROFILE_NICKNAME)
  if (!cached || typeof cached !== 'object') return ''
  return cached.uid && cached.uid === currentUid() ? (cached.nickname || '') : ''
}

function writeCachedNickname(value: string) {
  if (!value) return
  storage.set(STORAGE_KEYS.PROFILE_NICKNAME, { uid: currentUid(), nickname: value } as NicknameCache)
}

// 首帧取值优先级：本地镜像（上次实际展示的值）→ 登录态带回的昵称。
// 直接取镜像可避免「先空/先旧值，接口返回后再替换」造成的闪烁。
const nickname = ref(readCachedNickname() || (userInfo.value?.nickname || '').trim())
/** 是否已完成昵称加载：未完成时不渲染「未设置昵称」占位，避免加载中先闪占位文案 */
const nicknameLoaded = ref(false)
const nicknameDraft = ref('')
const editingNickname = ref(false)

/** 展示用昵称：加载中留空（只等真值），加载完成仍为空才回退占位文案 */
const nicknameDisplay = computed(() => nickname.value || (nicknameLoaded.value ? '未设置昵称' : ''))

function generateNickname(): string {
  let suffix = ''
  for (let i = 0; i < NICKNAME_SUFFIX_LEN; i++) {
    suffix += NICKNAME_CHARS[Math.floor(Math.random() * NICKNAME_CHARS.length)]
  }
  return NICKNAME_PREFIX + suffix
}

/**
 * 读取昵称（画像接口为准，回退 /users/me 的昵称）。
 * 两者都为空视为首次进入：自动分配默认昵称并落库，避免「未设置昵称」空态。
 */
async function loadNickname() {
  try {
    const profile = await getUserProfile()
    applyProfilePreferences(profile)
    const existing = (profile?.nickname || userInfo.value?.nickname || '').trim()
    if (existing) {
      nickname.value = existing
      return
    }
    const generated = generateNickname()
    nickname.value = generated
    await updateUserProfile({ nickname: generated })
  } catch {
    // 失败时如实回退已登录态带回的昵称，不伪造
    nickname.value = (userInfo.value?.nickname || '').trim()
  } finally {
    // 加载结束才允许占位文案出现（成功路径已有真值，等价于不显示占位）
    nicknameLoaded.value = true
    writeCachedNickname(nickname.value)
  }
}

function startEditNickname() {
  nicknameDraft.value = nickname.value
  editingNickname.value = true
}

/** 保存昵称：乐观更新，失败回滚（后端对昵称做非空 + 长度校验） */
async function saveNickname() {
  const value = nicknameDraft.value.trim()
  if (!value) {
    uni.showToast({ title: '昵称不能为空', icon: 'none' })
    return
  }
  const previous = nickname.value
  nickname.value = value
  editingNickname.value = false
  try {
    await updateUserProfile({ nickname: value })
    writeCachedNickname(value)
    uni.showToast({ title: '昵称已更新', icon: 'success' })
  } catch {
    nickname.value = previous
    uni.showToast({ title: '保存失败，请重试', icon: 'none' })
  }
}

/**
 * 回填显式画像偏好（复用 loadNickname 的同一次 getUserProfile 响应，避免重复请求）。
 * 风险偏好只接受枚举值：后端历史脏值一律忽略，避免三档选择器出现非法值。
 */
function applyProfilePreferences(profile: UserProfile | null) {
  const preferences = profile?.investment_preferences
  investmentPreferences.value = Array.isArray(preferences)
    ? Array.from(
        new Set(
          preferences
            .filter((item): item is string => typeof item === 'string' && !!item.trim())
            .map((item) => item.trim()),
        ),
      ).slice(0, MAX_PREFERENCE_COUNT)
    : []
  const tolerance = profile?.risk_tolerance
  riskTolerance.value = isRiskTolerance(tolerance) ? tolerance : ''
}

/** 投资偏好保存：乐观更新 + 失败回滚（后端 COALESCE 保留未传字段） */
async function persistInvestmentPreferences(next: string[]) {
  const previous = investmentPreferences.value
  investmentPreferences.value = next
  try {
    await updateUserProfile({ investment_preferences: next })
    uni.showToast({ title: '投资偏好已更新', icon: 'none' })
  } catch {
    investmentPreferences.value = previous
    uni.showToast({ title: '保存失败，请重试', icon: 'none' })
  }
}

/** 添加标签：空值 / 超长 / 重复 / 超上限均在提交前拦截 */
function addInvestmentPreference() {
  const value = preferenceDraft.value.trim()
  if (!value) {
    uni.showToast({ title: '请输入投资偏好', icon: 'none' })
    return
  }
  if (value.length > MAX_PREFERENCE_LENGTH) {
    uni.showToast({ title: `单个偏好不超过${MAX_PREFERENCE_LENGTH}字`, icon: 'none' })
    return
  }
  if (investmentPreferences.value.includes(value)) {
    uni.showToast({ title: '该偏好已添加', icon: 'none' })
    return
  }
  if (investmentPreferences.value.length >= MAX_PREFERENCE_COUNT) {
    uni.showToast({ title: `最多添加${MAX_PREFERENCE_COUNT}个偏好`, icon: 'none' })
    return
  }
  preferenceDraft.value = ''
  void persistInvestmentPreferences([...investmentPreferences.value, value])
}

function removeInvestmentPreference(value: string) {
  void persistInvestmentPreferences(investmentPreferences.value.filter((item) => item !== value))
}

/** 风险偏好切换：提交值先过枚举守卫，再乐观更新（失败回滚） */
async function onRiskToleranceChange(value: string | number) {
  if (!isRiskTolerance(value)) return
  const previous = riskTolerance.value
  riskTolerance.value = value
  try {
    await updateUserProfile({ risk_tolerance: value })
    uni.showToast({ title: '风险偏好已更新', icon: 'none' })
  } catch {
    riskTolerance.value = previous
    uni.showToast({ title: '保存失败，请重试', icon: 'none' })
  }
}

async function loadSettings() {
  try {
    const s = await authApi.getSettings() as unknown as {
      openid?: string
      settings?: Array<{ setting_type?: string; enabled?: boolean }>
    }
    // 后端返回 { openid, settings: [{ setting_type, enabled, updated_at }, ...] }
    // 转换为前端扁平结构 { stock_push, outbreak_push, leader_push }
    const arr = Array.isArray(s?.settings) ? s.settings : []
    const map: Record<string, boolean> = {}
    for (const item of arr) {
      if (item.setting_type) {
        map[item.setting_type] = !!item.enabled
      }
    }
    settings.value = {
      stock_push: map.stock_push ?? false,
      outbreak_push: map.outbreak_push ?? false,
      leader_push: map.leader_push ?? false,
      // PRD：自选股洞察推送默认开启；后端无该记录（首次进入）时回退为开启
      watchlist_insight_push: map.watchlist_insight_push ?? true,
    }
    // 画像挖掘 opt-in：无 profile_mining 行 = 关闭（默认关闭）
    profileMiningEnabled.value = map.profile_mining ?? false
  } catch (e) {
    // API 未实现或失败时，保持默认值
    settings.value = { ...DEFAULT_SETTINGS }
  }
}

async function onSettingChange(key: keyof UserSettings, enabled: boolean) {
  settings.value[key] = enabled
  try {
    await authApi.updateSettings(key, { enabled })
    uni.showToast({ title: enabled ? '已开启' : '已关闭', icon: 'none' })
  } catch (e) {
    settings.value[key] = !enabled // 回滚
    uni.showToast({ title: '设置失败', icon: 'none' })
  }
}

/** 读取推断计数：失败静默保持上次状态，不阻断页面其它功能（spec §3.9） */
async function loadInferenceMeta() {
  try {
    const meta = await getInferenceMeta()
    inferenceMeta.value = {
      count: Number(meta?.count) || 0,
      dimensions: Array.isArray(meta?.dimensions) ? meta.dimensions : [],
      updated_at: meta?.updated_at ?? null,
    }
  } catch {
    // 接口失败不提示、不清零：保持上次展示的计数
  }
}

/** opt-in 开关切换：乐观更新 + 失败回滚（关闭只停采，不删已生成结果） */
async function onProfileMiningChange(enabled: boolean) {
  profileMiningEnabled.value = enabled
  try {
    await authApi.updateSettings('profile_mining', { enabled })
    uni.showToast({ title: enabled ? '已开启' : '已关闭', icon: 'none' })
  } catch {
    profileMiningEnabled.value = !enabled
    uni.showToast({ title: '设置失败', icon: 'none' })
  }
}

/** 清除推断结果：必须二次确认，取消不调用接口（spec §3.4） */
function handleClearInferences() {
  uni.showModal({
    title: '清除 AI 推断结果',
    content: '清除后不可恢复，AI 将不再参考已生成的推断结果（你手动填写的画像不受影响）。',
    confirmText: '清除',
    cancelText: '取消',
    success: (res) => {
      if (res.confirm) void confirmClearInferences()
    },
  })
}

async function confirmClearInferences() {
  try {
    await clearInferences()
    inferenceMeta.value = { count: 0, dimensions: [], updated_at: null }
    uni.showToast({ title: '已清除', icon: 'success' })
  } catch {
    uni.showToast({ title: '清除失败，请重试', icon: 'none' })
  }
}

function handleLogout() {
  openModal({
    title: '确认退出',
    content: '退出后自选股和推送设置将不会同步',
    onConfirm: () => {
      userStore.logout()
      settings.value = { ...DEFAULT_SETTINGS }
      profileMiningEnabled.value = false
      inferenceMeta.value = { count: 0, dimensions: [], updated_at: null }
      uni.showToast({ title: '已退出登录', icon: 'none' })
      // 退出后返回首页，避免停留在 profile 页面造成"没退出"的错觉
      setTimeout(() => {
        uni.redirectTo({ url: '/modules/home/pages/index' })
      }, 500)
    },
  })
}

// B8：PIPL 删除权——确认后删除用户画像，删除后 AI 按通用方式回答
function handleDeleteProfile() {
  openModal({
    title: '确认删除',
    content: '删除后 AI 将按通用方式回答，且不可恢复',
    danger: true,
    onConfirm: async () => {
      try {
        await deleteUserProfile()
        uni.showToast({ title: '已删除', icon: 'success' })
      } catch {
        uni.showToast({ title: '删除失败，请重试', icon: 'none' })
      }
    },
  })
}

function goLogin() {
  uni.navigateTo({ url: '/modules/user/pages/login' })
}

function goFavorites() {
  uni.navigateTo({ url: '/modules/favorites/pages/favorites' })
}

/** 事件关注：本地关注快照聚合页（服务端暂无关注能力） */
function goFollowedEvents() {
  uni.navigateTo({ url: '/modules/chat/pages/event/followed' })
}

/** 交易复盘：旧链 / 新链回放对照（只读 review_rerun 类型） */
function goReviewRerun() {
  uni.navigateTo({ url: '/pages-sub-app/review/index' })
}

function goAccountSecurity() {
  uni.navigateTo({ url: '/modules/user/pages/account-security' })
}

/** 关于：展示应用名称、版本与版权信息（版本号需与 src/manifest.json 的 versionName 保持同步） */
function goAbout() {
  openModal({
    title: '关于洞见',
    content: '洞见 v0.1.7\nAI 股票资讯智能分析助手\n仅供研究参考，不构成投资建议',
    showCancel: false,
    confirmText: '知道了',
  })
}

// 手动检查版本更新：不受 24h 节流限制；非 Android App 环境提示不支持
async function checkUpdate() {
  const result = await checkAppUpdate({ manual: true })
  if (result === 'latest') {
    uni.showToast({ title: '已是最新版本', icon: 'none' })
  } else if (result === 'not_supported') {
    uni.showToast({ title: '当前环境不支持应用内更新', icon: 'none' })
  } else if (result === 'error') {
    uni.showToast({ title: '检查更新失败，请稍后重试', icon: 'none' })
  }
}

/** 重置对话空态引导（清除"不再显示"标记，下次新会话重新显示）——先弹确认窗，避免误触即重置 */
function resetChatGuide() {
  openModal({
    title: '确认重置',
    content: '重置后，新会话将重新显示对话引导',
    onConfirm: () => {
      storage.remove(STORAGE_KEYS.CHAT_EMPTY_GUIDE_CLOSED)
      uni.showToast({ title: '已重置，新会话将显示引导', icon: 'none' })
    },
  })
}

function goStockDetail(symbol: string) {
  if (!symbol) return
  uni.navigateTo({ url: `/modules/favorites/pages/detail?symbol=${symbol}` })
}

function formatJoinDate(dateStr: string): string {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}`
}

function formatDate(dateStr: string): string {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return `${d.getMonth() + 1}-${d.getDate()}`
}
</script>

<style lang="scss" scoped>
.profile-content {
  padding: 0 24rpx 48rpx;
}

/* ===== 用户卡片 ===== */
.user-card {
  background: linear-gradient(135deg, $primary, $primary-600);
  border-radius: 20rpx;
  padding: 20rpx 24rpx;
  margin-bottom: 32rpx;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.avatar-wrap {
  width: 76rpx;
  height: 76rpx;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  flex-shrink: 0;
}

.avatar-img {
  width: 100%;
  height: 100%;
}

.avatar-default {
  font-size: 44rpx;
}

.user-detail {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

/* 昵称行：名称 + 右侧「更改昵称」入口（头像卡为深色底，用半透明白描边保证可读） */
.nickname-row {
  display: flex;
  align-items: center;
  gap: $s-2;
  min-width: 0;
  /* 昵称加载完成前该行无文案，固定行高避免文字出现时跳动 */
  min-height: 42rpx;
}

.nickname-input {
  flex: 1;
  min-width: 0;
  height: 48rpx;
  padding: 0 $s-2;
  border: 1rpx solid rgba(255, 255, 255, 0.5);
  border-radius: $r-xs;
  color: #ffffff;
  font-size: $font-size-md;
  background: rgba(255, 255, 255, 0.14);
}

.nickname-placeholder {
  color: rgba(255, 255, 255, 0.6);
}

.nickname-edit {
  flex: none;
  padding: 2rpx $s-2;
  border: 1rpx solid rgba(255, 255, 255, 0.5);
  border-radius: $r-full;
  color: #ffffff;
  font-size: $font-size-xs;
}

.user-name {
  font-size: 30rpx;
  font-weight: 600;
  color: #ffffff;

  &.login-prompt {
    font-weight: 500;
  }
}

.user-since {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.7);
}

/* ===== 通用 section ===== */
.section {
  margin-bottom: 32rpx;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12rpx;
}

.section-title {
  font-size: 28rpx;
  color: $ink;
  font-weight: 600;
}

.section-count {
  font-size: 24rpx;
  color: #9ca3af;
}

/* ===== AI 个性化服务 ===== */
.ai-personal-section {
  display: flex;
  flex-direction: column;
  gap: $s-3;
}

.as-desc {
  font-size: $font-size-sm;
  line-height: $lh-loose;
  color: $ink-soft;
}

/* ===== 投资偏好 / 风险偏好编辑区 ===== */
.pref-block {
  display: flex;
  flex-direction: column;
  gap: $s-2;
}

.pref-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.pref-label {
  font-size: $font-size-md;
  font-weight: 600;
  color: $ink;
}

.pref-count {
  font-size: $font-size-xs;
  color: $ink-mute;
}

.pref-tags {
  display: flex;
  flex-wrap: wrap;
  gap: $s-2;
}

.pref-tag {
  display: inline-flex;
  align-items: center;
  gap: $s-1;
  padding: 6rpx 8rpx 6rpx $s-2;
  border-radius: $r-full;
  background: $primary-50;
}

.pref-tag__text {
  font-size: $font-size-sm;
  line-height: $lh-tight;
  color: $primary;
}

.pref-tag__remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36rpx;
  height: 36rpx;
}

.pref-input-row {
  display: flex;
  align-items: center;
  gap: $s-2;
}

.pref-input {
  flex: 1;
  min-width: 0;
}

.pref-add {
  flex-shrink: 0;
}

.profile-mining-switch {
  flex-shrink: 0;
}

.pref-clear {
  flex-shrink: 0;
  padding: 4rpx 0 4rpx $s-2;
  font-size: $font-size-sm;
  color: $primary;
}

/* ===== 设置卡片 ===== */
.settings-card,
.favorites-card,
.menu-card {
  background: #ffffff;
  border-radius: 16rpx;
  overflow: hidden;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.04);
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx;
}

.setting-info {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.setting-label {
  font-size: 28rpx;
  color: $ink;
}

.setting-desc {
  font-size: 22rpx;
  color: #9ca3af;
}

.setting-divider {
  height: 1rpx;
  background: #f3f4f6;
  margin: 0 24rpx;
}

/* ===== 自选股列表 ===== */
.favorite-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24rpx;
  border-bottom: 1rpx solid #f3f4f6;

  &:last-child {
    border-bottom: none;
  }
}

.fav-left {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.fav-name {
  font-size: 28rpx;
  color: $ink;
  font-weight: 500;
}

.fav-code {
  font-size: 22rpx;
  color: #9ca3af;
}

.fav-right {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.fav-market {
  font-size: 20rpx;
  color: $primary;
  background: rgba(77, 124, 254, 0.1);
  padding: 2rpx 8rpx;
  border-radius: 4rpx;
}

.fav-date {
  font-size: 22rpx;
  color: #9ca3af;
}
</style>
