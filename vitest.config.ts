import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

export default defineConfig({
  plugins: [
    vue({
      template: {
        // uni-app uses custom elements like <view>, <text>, <scroll-view> etc.
        // Treat them as custom elements in tests rather than unknown components.
        // 注意：仅小写 'switch' 是 uni-app 原生组件；大写 <Switch> 是组件库 Switch.vue
        // （FloatingPodcast.vue 有同款说明），不能进白名单，否则测试里会被当原生标签、
        // 与生产环境的组件解析不一致（组件不渲染、@change 收不到布尔值）。
        // 'block' 是 uni-app 内置虚拟容器（非组件），进白名单可消除 "Failed to resolve component: block" 噪声。
        compilerOptions: {
          isCustomElement: (tag: string) =>
            ['view', 'text', 'image', 'scroll-view', 'swiper', 'swiper-item', 'icon', 'switch', 'block'].includes(tag),
        },
      },
    }),
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
    // uni-app 组件以无扩展名深度导入（如 mp-html/.../mp-html.vue），
    // vite 默认 extensions 不含 .vue，需补充才能解析（uni 插件在业务构建里做了同样的事）
    extensions: ['.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json', '.vue'],
  },
  test: {
    environment: 'happy-dom',
    globals: true,
    // 仅运行 Vitest 测试（tests/**/*.test.ts）。
    // src/**/*.spec.ts 是为 Node.js 内置 node:test 运行器编写的源码正则测试，
    // 与 Vitest 不兼容（依赖 import.meta.url + readFileSync 加载 .vue 源码），
    // 由 package.json 的 "test:node" 脚本单独运行，不在 vitest 采集范围内。
    // 例外：以下 vitest 风格（import from 'vitest'）spec 为**显式白名单**，必须逐条注册，
    // 否则 `npm test` 静默跳过；tests/run-node-specs.mjs 据本清单反向排除，
    // 避免 node:test 侧出现「Vitest 被 CommonJS require」的同因假失败。
    include: [
      'tests/**/*.test.ts',
      'src/modules/favorites/utils/useInsightReportSSE.spec.ts',
      'src/shared/utils/useChatStream.spec.ts',
      'src/shared/utils/useChatStream.http.spec.ts',
      'src/shared/utils/chatSuggestions.spec.ts',
      'src/shared/utils/decodeQuery.spec.ts',
      'src/shared/utils/parseMarkdownSections.spec.ts',
      'src/shared/utils/scrollFollow.spec.ts',
      'src/shared/utils/sessionUsageMerge.spec.ts',
      'src/shared/utils/sectorInsight.spec.ts',
      'src/shared/utils/eveningBriefCards.spec.ts',
      'src/shared/utils/speechInput.spec.ts',
      'src/shared/utils/traceDate.spec.ts',
      'src/modules/chat/event/api/eventService.spec.ts',
      // 事件关注本地快照存储（关注按钮生效 + 关注聚合页的数据源）
      'src/modules/chat/event/eventFollowStore.spec.ts',
      // 列表关注状态的不可变更新契约（点击关注后卡片按钮必须重渲染）
      'src/modules/chat/event/composables/useEventList.spec.ts',
      // 卡片关注按钮端到端：点击 → emit → 本地快照 → 按钮文案切换
      'src/modules/chat/event/components/EventItemCard.follow.mount.spec.ts',
      'src/pages-sub-app/chat/ReasoningPanel.spec.ts',
      'src/shared/store/modules/market.spec.ts',
      'src/modules/home/components/StockContent.spec.ts',
      'src/shared/store/modules/chatStore.spec.ts',
      'src/shared/store/modules/chat.spec.ts',
      'src/shared/store/modules/podcast.spec.ts',
      'src/pages-sub-app/chat/cards/MarketSnapshotCard.spec.ts',
      'src/pages-sub-app/chat/cards/StockSnapshotCard.spec.ts',
      'src/pages-sub-app/chat/cards/CapitalFlowCard.spec.ts',
      'src/pages-sub-app/chat/cards/DeepAnalysisCard.spec.ts',
      'src/pages-sub-app/chat/cards/ComparisonCard.spec.ts',
      'src/pages-sub-app/chat/cards/CardRenderer.spec.ts',
      'src/pages-sub-app/chat/cards/SectionCard.spec.ts',
      'src/shared/components/InsightAlertCard.spec.ts',
      'src/shared/components/FloatingPodcast.spec.ts',
      'src/shared/components/FloatingStockAlertCards.spec.ts',
      'src/shared/components/NotificationDropdown.spec.ts',
      'src/shared/utils/floatingEngine.spec.ts',
      'src/shared/utils/cardStackSwipe.spec.ts',
      'src/shared/utils/useStockAlerts.spec.ts',
      'src/modules/favorites/components/InsightDetailLayout.spec.ts',
      'src/modules/favorites/pages/monitor.spec.ts',
      'src/modules/favorites/pages/insight.mount.spec.ts',
      'src/modules/favorites/pages/insight-detail.spec.ts',
      'src/modules/favorites/pages/insight-detail-move.spec.ts',
      'src/modules/favorites/components/AlertContent.spec.ts',
      'src/modules/favorites/components/insightCards.spec.ts',
      'src/modules/favorites/components/InsightReportBody.spec.ts',
      'src/modules/favorites/components/PriceMovementAnalysisContent.spec.ts',
      'src/modules/favorites/components/MiniKLine.spec.ts',
      'src/modules/favorites/components/ForecastFinancialChart.mount.spec.ts',
      'src/modules/favorites/components/PolicyList.mount.spec.ts',
      'src/shared/components/ConfirmSheet.spec.ts',
      'src/pages-sub-app/chat/index.scroll.spec.ts',
      'src/modules/chat/pages/chat-report-detail.spec.ts',
      'src/modules/fear-greed/utils/fgAdvice.spec.ts',
      'src/shared/utils/rhythmColors.spec.ts',
      // 节奏卡溯源/变奏/折叠账本的条件渲染语义（无则整块消失 / 超限截断 / missing 显式标注）
      // 需真实挂载才能证明「DOM 中确实没有空壳」，源码正则无法覆盖。
      'src/modules/rhythm/components/RhythmCard.mount.spec.ts',
      // 任务 5：节奏摘要/详情卡 FA-1～FA-7 与旧报告兼容（真实挂载断言 DOM 顺序与条件渲染）
      'src/modules/rhythm/components/RhythmInsightSummary.mount.spec.ts',
      // 任务 5：用实际详情 JSON 夹具验证 FA-1～FA-7（四态/压档/日期/旧报告）
      'src/modules/rhythm/components/RhythmAcceptance.fromDetailJson.spec.ts',
      // 盘中主线快照刷新账本行（不改变继承仓位）：纯函数语义
      'src/modules/rhythm/utils/rhythmLedger.spec.ts',
      'src/modules/fear-greed/utils/fgRhythmSummary.spec.ts',
      'src/modules/fear-greed/utils/fgRhythmGate.spec.ts',
      'src/modules/fear-greed/pages/index.spec.ts',
      'src/modules/analytics/components/PredictionVerification.spec.ts',
      'src/modules/analytics/components/MarketTracePrediction.mount.spec.ts',
      'src/shared/components/ConditionalForecastBlock.mount.spec.ts',
      'src/shared/components/EventRefChip.mount.spec.ts',
      'src/shared/components/AttributionChainView.mount.spec.ts',
      'src/modules/analytics/pages/traceability.mount.spec.ts',
      'src/modules/market/utils/useAlertSSE.spec.ts',
      // 今日风口榜泡泡：线性半径 + 19 档色阶（红 9 / 绿 9 / 灰 1）
      'src/modules/market/utils/windLeaderBubble.spec.ts',
      'src/modules/market/components/AlertReasoningPanel.spec.ts',
      'src/modules/market/pages/alert-analysis.spec.ts',
      'src/modules/home/components/DynamicInsightCard.mount.spec.ts',
      'src/modules/home/components/AiPickContent.mount.spec.ts',
      // 画像自动挖掘一期 Task 8：画像 API 契约 + 设置页偏好编辑入口
      'src/shared/api/modules/profile.spec.ts',
      'src/modules/user/pages/profile.spec.ts',
      // G13：交易复盘新旧链对照页的状态/主因/现象文案映射
      'src/pages-sub-app/review/display.spec.ts',
      // 任务 7：研判详情页（五问展示 FB-1~FB-8 + 反对意见）
      'src/shared/api/modules/review.spec.ts',
      'src/pages-sub-app/review/judgmentDisplay.spec.ts',
      'src/pages-sub-app/review/components/FiveQuestionsPanel.mount.spec.ts',
      'src/pages-sub-app/review/components/JudgmentRefutationBlock.mount.spec.ts',
      'src/pages-sub-app/review/judgment.mount.spec.ts',
      'src/pages-sub-app/review/index.entry.spec.ts',
    ],
  },
})
