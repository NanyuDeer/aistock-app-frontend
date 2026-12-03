/**
 * 本地存储工具 - 封装 uni.setStorageSync，提供类型安全的 API
 */
export const storage = {
  get<T = any>(key: string): T | null {
    try {
      const value = uni.getStorageSync(key)
      return value === '' ? null : (value as T)
    } catch {
      return null
    }
  },

  set(key: string, value: any): void {
    try {
      uni.setStorageSync(key, value)
    } catch (e) {
      console.error('[storage] set failed:', key, e)
    }
  },

  remove(key: string): void {
    try {
      uni.removeStorageSync(key)
    } catch (e) {
      console.error('[storage] remove failed:', key, e)
    }
  },

  clear(): void {
    try {
      uni.clearStorageSync()
    } catch (e) {
      console.error('[storage] clear failed:', e)
    }
  }
}

// 存储键名常量
export const STORAGE_KEYS = {
  TOKEN: 'token',
  USER_INFO: 'user_info',
  FAVORITES: 'favorites',
  APP_CONFIG: 'app_config',
  CHAT_HISTORY: 'chat_history',
  // P5-fix（问题 14）：对话 session_id 持久化（刷新后多轮上下文不丢）
  CHAT_SESSION_ID: 'chat_session_id',
  // P9 会话管理：会话元数据列表镜像 + 按会话分桶的消息
  CHAT_SESSIONS: 'chat_sessions',
  CHAT_HISTORY_BY_SESSION: 'chat_history_by_session',
  // P11 T2：会话维度 token 本地累加（key=session_id → TokenUsage）
  CHAT_SESSION_USAGE: 'chat_session_usage',
  // Phase 4-2 Task 3：消息赞/踩反馈记录（key=message_id → ChatFeedbackRecord，v1 纯前端本地不落库）
  CHAT_FEEDBACK: 'chat_feedback',
  // 改进 18（批次 1）：新会话空态引导关闭标记（true=用户点「不再显示」，持久化；全局生效）
  CHAT_EMPTY_GUIDE_CLOSED: 'chat_empty_guide_closed',
  THEME: 'theme',
  // 播报连续播放开关（持久化；true=连续排队，false/缺省=互斥）
  PODCAST_CONTINUOUS: 'podcast_continuous',
  // 恐贪页「波段操作节奏」入口卡摘要拉取日（YYYY-MM-DD，跨日刷新门控）
  FG_RHYTHM_SUMMARY_DATE: 'fg_rhythm_summary_date',
  // 存量账号「首次设置密码」一次性引导已展示标记（2026-09-26）
  PWD_HINT_SHOWN: 'pwd_hint_shown',
  // 我的页昵称本地镜像（{ uid, nickname }）：首帧同步渲染，避免进页面时昵称由空/旧值切换造成闪烁
  PROFILE_NICKNAME: 'profile_nickname',
  // 自选消息面板「自选股筛选」上次选择（6 位股票代码；空/缺省 = 全部自选股）
  NOTIFICATION_STOCK_FILTER: 'notification_stock_filter',
  // 个股情报页「股票筛选」上次选择（6 位股票代码；空/缺省 = 全部股票）
  STOCK_INTEL_STOCK_FILTER: 'stock_intel_stock_filter',
  // 事件关注列表（本地快照 [{ event, followedAt }]；服务端暂无关注能力，见 chat/event/eventFollowStore）
  EVENT_FOLLOWED_ENTRIES: 'event_followed_entries',
  // 首页自选股悬浮卡叉掉记录（{ symbol: 叉掉时刻ms }，持久化；该股票出现更新消息后卡片重现）
  STOCK_ALERT_DISMISSED_AT: 'stock_alert_dismissed_at'
} as const
