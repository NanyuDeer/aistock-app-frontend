# CHANGELOG.md — aistock-app-frontend 变更记录

## [xusiyun] 2026-12-17 — 同步 node:test 基线常量（300 → 301）

**开发者**: 徐思云

### 修复

- `tests/run-node-specs.mjs`：`EXPECTED_BASELINE` 由 `300/300/0` 更新为 `301/301/0`（经济日历 FE-4 在 `RhythmCard.spec.ts` 新增 1 条 node:test 用例），修复 CI `pnpm run test:node` 基线漂移失败。
- `vite.config.spec.ts`：修复存量过期断言——2026-12-01 `19c8bc8` 起 `/api/agent/briefing` 统一出口改由 Node app-api（briefing.v1）承接，测试仍期望代理到 Python，导致 master 与 PR 的 `test:vite-config` 自该提交起持续失败；同步 `/api/agent/briefing/morning` 断言为 `node` 及其请求归属数组，标题补 Briefing。

### 测试

- `pnpm run test:node`：期望基线 301/301/0，实际 301/301/0，exit 0。
- `pnpm run test:vite-config`：2/2 通过；`pnpm run build:h5`：构建成功。

---

## [master] 2026-12-10 — 节奏大师盘中主线账本刷新

**开发者**: Aria

### 新增

- `RhythmCard` 消费 `mainline_snapshot`（后端 morning/midday/tail 当日重算的主线结论）：与继承账本的 `mainline_state` 不一致时刷新账本主线行展示，并标注「（盘中已更新；仓位仍按收盘定档结论）」；`final_index`（仓位档位）不变，避免盘中结论覆盖收盘定档。
- 新增 `src/modules/rhythm/utils/rhythmLedger.ts`（`mergeMainlineSnapshot` 纯函数）与 `rhythmLedger.spec.ts`（vitest，已加入 `vitest.config.ts` 白名单）。
- `src/shared/api/modules/agent.ts`：`RhythmCard` 新增 `mainline_snapshot?: RhythmMainlineSnapshot | null` 类型。

### 测试与文档

- `RhythmCard.mount.spec.ts` 新增挂载用例：账本 `unavailable` + 快照 `established 半导体` → 主线行显示「半导体（成立·强）」「盘中已更新」，不再显示「数据不可用」。
- 验证：`npx vitest run src/modules/rhythm/utils/rhythmLedger.spec.ts` 5 passed；`npx vitest run src/modules/rhythm/components/RhythmCard.mount.spec.ts` 22 passed；`pnpm type-check` exit 0。
- `modules/rhythm/AGENTS.md` 同步 `mainline_snapshot` 渲染契约与 `rhythmLedger.ts` 说明。

---

## [feat/review-rerun-page] 2026-12-05 — 交易复盘新旧链回放对照页（G13）

**开发者**: Aria

### 新增

- 交易复盘页 `pages-sub-app/review/index.vue` 由占位实现改为只读回放对照：按日期展示旧链/新链的 status、主因、候选数、证据数、回改次数、摘要，以及现象发现变化（before → after · primary）。
- 新增 `shared/api/modules/review.ts`（`reviewRerunApi.list/getByDate`，类型 `ReviewRerunItem`/`ReviewRerunArm`），只读 `/api/agent/review-rerun[/:date]`。
- 个人中心菜单新增「交易复盘」入口（自选股 → 事件关注 → 交易复盘 → 账号与安全 …）。
- 展示映射抽到 `pages-sub-app/review/display.ts`（状态/主因/现象文案），未知值与空值不显示空白。

### 测试与文档

- 新增 `src/pages-sub-app/review/display.spec.ts`（3 例：状态空值/未知值、主因空值与中文映射、现象变化）；已在 `vitest.config.ts` 登记。
- 验证：`npx vitest run src/pages-sub-app/review/display.spec.ts` 3 passed；`pnpm type-check` exit 0。
- `AGENTS.md` / `modules/user/AGENTS.md` 同步页面、API 模块与菜单顺序。

---

## [master] 2026-12-03 — 首页悬浮卡叉掉持久化 + 个股异动灰字改「来源 · 日期」

**开发者**: 林晓研

### 改进

- 首页自选股悬浮卡「叉掉」由仅本次会话隐藏改为持久化：`useStockAlerts.ts` 的 `dismissedSymbols` 改为 `dismissedAt`（symbol → 叉掉时刻 ms），写入本地存储新 key `STOCK_ALERT_DISMISSED_AT`（`storage.ts`）；该股票出现比叉掉时刻更新的异动/通知后卡片自动重现；单卡关闭与一键关闭均持久化。
- 个股洞察弹窗「个股异动」条目灰字由仅日期改为 `eventMetaLine`：消息来源中文标签 + 日期时间（`NotificationInsightModal.vue`，新增 `INFO_SOURCE_LABELS` 映射，未知来源回退原值）。

### 测试与文档

- 新增 `src/shared/utils/useStockAlerts.spec.ts`（7 例：latestNotifyTime / 叉掉持久化 / 模拟重启仍隐藏 / 新通知重现 / 新异动重现 / 一键关闭全部持久）；`vitest.config.ts` 登记该 spec；`FloatingStockAlertCards.spec.ts` 同步断言。
- `AGENTS.md`：悬浮卡与洞察弹窗文档口径同步。
- 验证：`useStockAlerts.spec.ts + FloatingStockAlertCards.spec.ts` 21 passed；`npx vue-tsc --noEmit` exit 0；真实 H5 页面实测（一键关闭→刷新不再出现、灰字显示「东方财富 · 2026-11-13 17:34」）PASS。

---

## [master] 2026-11-29 — 事件详情反证上屏（C13 judgment）

**开发者**: Aria

### 新增

- 事件详情消费 `analysis_reports.event_judgment`（旧缓存回退 `event_transmission_counter`），`InvestmentSummaryCard` 新增「反证 / 置信度」区块；无 judgment 的旧报告不渲染。
- 首页午报卡 tags 优先读 `judgment.key_drivers`（去空去重最多 3 条），缺失回退原 highlight/summary 逻辑；该改动位于 briefing 重构的新文件 `briefingCard.ts` / `types/briefing.ts`，随该重构一并提交。

### 测试

- `eventAdapter.spec.ts` 16 passed；`briefingCard.spec.ts` 10 passed；`pnpm type-check` 通过。

---

## [master] 2026-11-20 — 0.1.7 版本发布

**开发者**: 项目组

### 发布说明（App 更新文案）

- 新增「事件关注」：重大事件可关注 / 取关，「我的」页新增事件关注聚合页；事件列表的关注与时间轴入口改为彩色胶囊，关注数在多处实时联动
- 风口页改为三档（今日风口榜默认 / 波段 / 长线）；今日风口榜重设计：泡泡图按成交额分档配色、榜单取前 8 三列展示、第三列直接显示领涨股名称
- 板块详情页支持查看今日风口板块快照；个股情报页新增按自选股筛选（记住上次选择）
- 「AI 帮我选」接入方法选股，支持名单刷新与排序，展示入选后累计涨跌幅（默认按推荐后累计涨幅降序），名单更新时间精确到年月日
- 首页自选股悬浮卡新增上滑叉掉与一键关闭全部；点击下层卡可置顶查看
- 自选股异动归因摘要与标签优化：直接展示主因、大盘联动、板块联动与归因线索标签；非交易日点击「立即检测」会提示休市
- 节奏大师洞见卡统一样式并新增溯源与变更行；时段标签支持尾盘，标题与温度因子文案更易读
- 「我的」新增 AI 个性化服务开关（可选开启）与推断结果清除，支持编辑投资偏好与风险偏好
- 业绩报告搜索支持拼音首字母，找报告更快
- 自选股相关重大事件卡片改版：位置下移、默认收起、标题强化
- 修复 App 端「生成完整洞察报告」无响应、个股 AI 分析超时偏短（已对齐后端 180 秒）等问题
- 其他细节修复：无档位角标由「沿用」改为「—」、统计卡副标题显示异常等

### 版本号

- `versionName` 0.1.6 → **0.1.7**；`versionCode` 106 → **107**（manifest.json）
- `src/modules/user/pages/profile.vue`：「关于洞见」版本号 0.1.6 → **0.1.7**（与 manifest 保持同步）
- Web 端 `aistock-frontend/public/download/version.json`：同步 0.1.7 / 107 / `aistock-0.1.7.apk` / releaseDate 2026-11-20 / 新更新文案（12 条）

### 打包基线

- 0.1.6 发布后至本次共 **53 个提交**，涉及 PR #154–#167：事件关注与聚合页、今日风口榜三档与重设计、个股情报按股票筛选、AI 帮我选方法选股与累计涨幅、首页悬浮卡手势定稿（上滑关闭/一键关闭）、节奏洞见卡溯源与变更行、AI 个性化服务开关、异动归因摘要优化、业绩报告拼音搜索、多处修复

---

## [xusiyun] 2026-11-19 — 事件列表关注/时间轴入口改为彩色胶囊并实时联动关注数

**开发者**: xusiyun

### 改进
- `src/modules/chat/pages/event/list.vue`：「关注 · N」「时间轴」两个入口由灰色文字改为彩色胶囊按钮——关注未关注态为淡蓝底蓝字，已关注态切换为主题蓝渐变 + 白字 + 实心书签；时间轴为淡青底深青字 + 右箭头；两者均增加按下缩放/透明度反馈，明确可点击。
- 关注条数改为订阅 `followRevision` 的计算属性，列表卡片、关注页、详情页任一入口关注或取关时，入口文案（关注 · 0 / 已关注 · N）与配色即时同步。
- 关注入口状态切换改用 `v-if/v-else` 双节点整体切态，修复实测中仅文案刷新、配色与图标未跟随的问题。

### 文档
- `src/modules/chat/AGENTS.md` 同步更新入口形态、配色状态与角标联动说明。

---

## [junliang] 2026-11-17 — 异动原因标题复用洞见Logo

**开发者**: junliang

### 改进
- 自选股洞察详情页在“异动原因”标题前展示市场洞见已有的Logo，复用现有图片资源。
- 标题与Logo横向对齐，保留右侧可信度徽标布局。

---

## [master] 2026-11-15 — 今日风口榜第三列改为领涨股名称

**开发者**: Aria

### 改进

- `src/modules/market/pages/leaders.vue` 今日档卡片：第三列由「领涨股涨幅 + 副标题名称」改为标题「领涨股」、值直接显示股票名称，不再展示涨幅百分比。
- `src/modules/market/pages/sector-detail.vue` 今日档统计项同步（优先 `leading_stock_info.name`，回退 `leading_stock`）。

### 修复

- `src/shared/components/StatGrid.vue`：非 `labelFirst` 布局也渲染 `subtitle`，修复推送历史等页面副标题被吞。

### 验证

- `npm run type-check` 通过；H5 重建后实测今日风口榜第三列为「领涨股」+ 股票名称。

---

## [master] 2026-11-13 — 今日风口榜重设计（详情复用 / 前 8 三列 / 19 档泡泡）+ 洞见加载失败提示

**开发者**: Aria

### 新增

- `src/modules/market/utils/windLeaderBubble.ts`：今日泡泡新口径——半径按成交额线性 20~50px；颜色红 9 档 + 绿 9 档 + 灰 1 档（每 1% 一档，≥9% 封顶，0/null 灰）。
- `src/shared/api/modules/stock.ts`：新增 `TodayHotSpotDetail` 类型与 `stockApi.getTodayHotSpotDetail(code, name?)`；`TodayHotSpotStock` 增加 `change_pct`。
- `src/modules/market/pages/sector-detail.vue`：支持 `source=today`，改走今日详情接口，统计项为今日涨幅 / 成交额 / 领涨股涨幅，空态「未找到该板块今日数据」。

### 改进

- `src/modules/market/pages/leaders.vue` 今日档：榜单与泡泡统一只取前 8；榜单改 3 列（今日涨幅 / 成交额 / 领涨股涨幅，副标题显示领涨股名称）；删除今日档单独龙头股行；泡泡半径 <30px 只显示名称（两行截断）；榜单卡片与泡泡点击都进板块详情（`source=today`）。
- `src/modules/favorites/pages/detail.vue`：AI 分析生成失败时显示「AI 分析暂时不可用，请点击右上角刷新重试」，不再无声空置被误认为加载卡死。

### 修复

- 今日风口榜部分板块点击无详情页：今日榜来自 mrpm 全量概念榜，多数不在 `getWindLeaders` 的 hot_sectors 中，改为按今日快照提供详情数据并复用 `sector-detail.vue`。

### 验证

- `npx vitest run src/modules/market/utils/windLeaderBubble.spec.ts`：6 passed；`npx vue-tsc --noEmit` 通过；H5 未手测（本地后端/DB 不可用）。

---

## [master] 2026-11-13 — 风口页三档（今日风口默认）+ 个股情报按股票筛选

**开发者**: Aria

### 新增

- `src/modules/market/pages/leaders.vue`：风口页改为三档（今日风口榜默认 / 波段风口榜 / 长线风口榜）；今日档展示更新时间、非交易日提示、泡泡图（大小按成交额）与排行卡片（名次/涨跌幅/成交额/龙头股），失败仅影响今日档并可重试。
- `src/modules/market/pages/event-catcher.vue`：新增股票筛选下拉（自选股列表、选择持久化、切周期保留、筛选空态可查看全部），请求带序号避免旧响应覆盖。
- `src/shared/api/modules/stock.ts`：新增 `TodayHotSpot*` 类型与 `getTodayHotSpots(limit)`；`getFavoritesNews` 支持 `stock_code`。
- `src/shared/utils/storage.ts`：新增 `STOCK_INTEL_STOCK_FILTER` 存储 key。

### 改进

- 涨跌幅为 null 时统一显示 `--` 且不上色，去掉 `?? 0` 造成的 `+0.00%`。
- `createStockAnalysis` 客户端超时 120s → 180s，与后端 120s 对齐（任务 3 App 侧）。

### 验证

- `npx vue-tsc --noEmit` 通过；H5 预览三档 Tab 与筛选交互正常。

---

## [junliang] 2026-11-11 — 异动溯源 P0 补充与体验修复

**开发者**: junliang

- 洞察列表、监控页和首页统一直接显示归因摘要，独立展示主因、大盘联动、板块联动或归因线索标签。
- 非交易日点击立即检测提示休市并保留列表；交易日由后端 market_closed 响应判断交易时段。
- 同步列表与 WebSocket 更新的摘要断言，补充前后端休市判定的回归用例。
- 验证：洞察列表、监控页及报告流测试 64 项通过，vue-tsc --noEmit 通过。

---

> 所有修改记录按时间倒序排列。每条记录标注分支、时间、开发者。

## [xusiyun] 2026-11-10 — 事件关注（纯前端本地快照）+ 关注按钮即时切换修复

**开发者**: xusiyun

### 新增

- `src/modules/chat/event/eventFollowStore.ts`：事件关注本地快照存储（key `event_followed_entries`，`[{ event, followedAt }]`；倒序、按 `eventId` 去重并置顶、上限 100 条、脏数据逐条丢弃；快照不存 `impactVitality`）。
- `src/modules/chat/pages/event/followed.vue` + `src/pages.json`：事件关注聚合页（卡片复用 `EventItemCard`，取关即移除；空态引导去事件传导）。
- `src/modules/user/pages/profile.vue`：我的页「自选股」下方新增「事件关注」入口。
- `src/modules/chat/pages/event/list.vue`：「重大事件」标题行改为「关注 · N」入口，`onShow` 刷新角标并校正卡片关注态。
- 测试：`eventFollowStore.spec.ts`、`useEventList.spec.ts`、`EventItemCard.follow.mount.spec.ts`（含双向切换、父级不回传 prop、store 双实例三处回归）。

### 修复

- 事件卡片关注按钮点击后不切换：根因是按钮文案为 `Button` 插槽内容，uni-app H5 下父组件更新只 patch 属性、插槽文本不 patch（实测 class 已变、文案不变）。改为卡片本地 `ref` 乐观切换 + `watch(followRevision)` / `watch(props.event.isFollowed)` 校正，并给 `Button` 加 `:key` 强制重建节点。
- `eventApi.followEvent/unfollowEvent` 由「显式抛错」改为写本地快照；`useEventFollow.toggleFollow(event)` 以本地真实状态判断方向；`eventAdapter` 两处 `isFollowed` 取自 `isEventFollowed`。

### 改进

- `FavoriteRelatedCard.vue`：自选股相关事件卡去掉展开/收起，固定展示前 3 条、超出在卡片内滚动。
- `VitalityBadge.vue` / `constants.ts`：存活度只标注「影响已消散」（expired），其余状态不渲染。

### 验证

- `npm test`：76 files / 759 tests passed；`npx vue-tsc --noEmit` exit 0；浏览器实操「关注 ↔ 已关注」多次切换一致。

---

## [xusiyun] 2026-11-07 — 自选股相关重大事件卡片：位置下移、默认收起、标题强化

**开发者**: xusiyun

### 改进

- `src/modules/chat/event/components/FavoriteRelatedCard.vue`：标题由「我的自选股」改为「自选股相关重大事件」；去掉卡片外层 `v-if`，标题行与展开/收起按钮**始终渲染**（有数据追加「· N 条相关」，无数据展开显示空提示）；默认全部收起；标题行改为强调样式（品牌色竖条 + 浅底 + 放大加粗 + 计数徽标 + 品牌色展开文案）；影响板块名称按 `direction` 着色（bullish=红 / bearish=绿 / neutral=灰）。
- `src/modules/chat/event/favoriteRelated.ts`：数据层补 `direction` 字段。
- `src/modules/chat/pages/event/list.vue`：卡片由页面顶部下移到「重大事件」双卡下方。
- `src/pages-sub-app/event-chain/index.vue`：旧入口页同步接入该卡片（重大事件 section 下方、分隔线之前），新增独立 `loadFavoriteRelated()`，不影响主列表分页。
- `src/shared/styles/global.scss`：修复 `--ev-accent-soft` / `--ev-accent-bg` 的 Sass 插值写法（`rgba(#{$primary}, …)` → `#{rgba($primary, …)}`），此前 token 输出非法 CSS 导致相关浅底透明。
- `src/modules/chat/AGENTS.md`：同步事件卡片说明。

### 验证

- `npx vue-tsc --noEmit` 通过。

## [junliang] 2026-11-07 — App 端「生成完整洞察报告」无反应修复

**开发者**: 项目组

### 变更

- `src/modules/favorites/utils/useInsightReportSSE.ts`：App 端（`uniPlatform` 为 `app` / `app-plus`）改为 `uni.request` 整包读取，**不再依赖 `enableChunked`**。该选项只有微信小程序基座会触发 `onChunkReceived`，App 基座不触发，`success` 只拿到状态码、拿不到正文，表现为按钮点了没反应且无报错。H5 仍走 `fetch + ReadableStream`，小程序仍走分块。
- 同一文件把 `active` 布尔改为 `requestId` 自增令牌：`stop()` 后迟到的响应/分帧不再改写界面。
- `src/modules/favorites/utils/useInsightReportSSE.spec.ts`：25 → **26 例**（新增「原生 App 无分块回调也能展示完整报告」）。
- `src/modules/favorites/AGENTS.md`：补充 2026-11-07 根因与改法记录。

### 验证

- `vitest run src/modules/favorites/utils/useInsightReportSSE.spec.ts` → **26 passed**；全量 `vitest run` → **72 files / 717 passed**；`node tests/run-node-specs.mjs` → **305/305**。
- `vue-tsc --noEmit` → exit 0；`uni build -p app` → 成功，`dist/build/app/app-service.js` 已含 `app-plus` 整包分支。

### 待办

- 出 0.1.7 前需将 `src/manifest.json` 的 `versionCode` 106 → **107**，否则已装 0.1.6 的用户收不到更新提示；APK 仍需 HBuilderX 云打包 + 正式签名证书。

---

## [master] 2026-11-03 — 节奏卡语义收口 & 回退时效（PR #151 合入）

**开发者**: 项目组（PR #151 changer-collab；CI 基线修复 NanyuDeer）

### 变更

- **洞见卡标注**：标题顺序改为「仓位动作 · 档位」；`phase_evidence.stage_source == "inherited_prev_day"` 时档位后缀「（中性沿用）」，区分「没信号沿用昨天」与「当日硬判」。
- **节奏卡语义收口**：主视觉改为仓位动作长句（`rc-pos-main`），不再展示 `score` 数字——该字段是档位序号×20（0/20/40/60/80）的查表值，单屏会被误读成温度分；情绪强度由「情绪温度」（`temperature_series`）独立表达。
- **回退时效（D4）**：首页节奏摘要次行回退需通过 `isFreshBasis`（`FALLBACK_MAX_AGE_DAYS = 5` 自然日，缺失/非法/晚于今天一律 fail closed），避免把陈年旧卡当结论展示。
- **测试基线**：`rhythmInsight.spec.ts` 新增 2 条 node:test 用例，`tests/run-node-specs.mjs` 基线 284 → **286**。

### 验证

- `pnpm vitest run src/modules/fear-greed src/modules/rhythm` → 4 files / **68 passed**；`pnpm run test:node` → **286/286/0**；`pnpm run type-check` 通过；GitHub master CI 绿。

### 待办

- App 云打包需 HBuilderX GUI + DCloud 账号，本次未在本机执行（需人工按既有云打包流程出包）。

---

## [master] 2026-10-31 — 0.1.6 版本发布

**开发者**: 项目组

### 发布说明（App 更新文案）

- 首页新增悬浮「自选股消息卡」：一只股票一张卡、最多堆叠 3 张，支持左右跟手拖动切换（上下滑动保留）
- 通知面板新增自选股筛选：可按股票过滤通知，并记住上次选择
- 节奏大师改版：主视觉改为「仓位动作」、不再显示分数；洞见卡新增溯源、变奏观察点与折叠账本（含温度因子行）
- 节奏摘要回退旧档位时标注时效（超 5 天显示「暂无档位」）；「中性沿用」档位在卡上明确标注，避免误读
- 重大事件页新增「影响存活度」小标（持续中 / 减弱 / 消退）与「自选股相关事件」卡片（默认收起 3 条、可展开）
- 事件卡片与时间轴布局紧凑化，行业标签与首行信息单行排布
- 自选股异动「立即检测」接入真实检测，并提示正在归因的条数
- 「AI 帮我选」接入真实 AI 选股结果，按 AI 排序优先展示
- 恐贪指数温度分档统一：首页胶囊与恐贪页配色一致，历史走势图支持触屏查看单日
- 交易日历接入后端：法定节假日不再误判为交易日，行情状态与刷新更准确
- 自选列表、选股、提醒 Tab 在交易时段每 60 秒自动刷新，切换 Tab 主动更新
- 修复个股详情「去问 AI」问句未编码导致的对话乱码；风口龙头默认改短线口径；晚报空态文案修复

### 版本号

- `versionName` 0.1.5 → **0.1.6**；`versionCode` 105 → **106**（manifest.json）
- `src/modules/user/pages/profile.vue`：「关于洞见」版本号 0.1.5 → **0.1.6**（与 manifest 保持同步）
- Web 端 `aistock-frontend/public/download/version.json`：同步 0.1.6 / 106 / `aistock-0.1.6.apk` / releaseDate 2026-11-05 / 新更新文案（12 条）

### 说明

- 口径提示：本地工作区存在 2026-10-17「AI帮我选展示顺序回退为服务端 AI 排序」未提交改动（见 `changelog-pending.md`），打包将包含该回退，故更新文案写作「按 AI 排序优先展示」，不承诺前端按涨跌幅重排
- 打包基线包含 PR #147–#153（AI帮我选真实结果、事件存活度与自选股事件卡、立即检测接真实检测、首页自选股消息卡 + 恐贪分档收敛、节奏卡语义收口、节奏前端切仓位档位 + 洞见卡溯源/变奏/折叠账本、去问 AI 问句编码修复）
- 2026-11-05 复核：0.1.6 版本号提交后再合入 15 个提交（PR #151–#153），已将节奏大师改版与「去问 AI」乱码修复补入更新文案，版本号仍保持 0.1.6 / 106

---

## [feat/fear-greed-node] 2026-10-16 — 首页自选股消息卡（含左右跟手滑动）+ 恐贪温度分档收敛

**开发者**: 林晓研

### 新增

- **首页悬浮「自选股消息卡」** `shared/components/FloatingStockAlertCards.vue`：一只股票一张卡、最多堆叠 3 张、下层只露头部。**H5/App 支持左右跟手拖动切换**——上层卡跟手水平位移 + 倾斜，下层卡按拖动进度实时升位/放大/变清晰，松手超阈值则当前卡飞出后循环轮转顺序、未达阈值回弹；各端保留原有上下滑动切换（上滑看下一张 / 下滑看上一张）。跟手期间关闭 CSS 过渡保证 1:1 跟手；横向跟手以 `isH5 || isApp` 限定（小程序不启用）。手势口径抽为纯函数模块 `shared/utils/cardStackSwipe.ts`（主轴锁定 / 跟手进度 / 切换判定 / 跟手倾斜 / 循环轮转）。
- `shared/utils/useStockAlerts.ts`：首页自选股消息卡 composable（stock-trace 异动 + 通知 5 类消息两源合成，按股票聚合为卡片，含未读统计与轮询）。
- `shared/utils/notificationPanel.ts`：通知面板「开合 + 目标股票」的模块级共享状态——首页悬浮卡与铃铛面板是兄弟组件，无法 props/emit 通信，故以共享 ref 承载（不承载通知数据）。
- `shared/utils/fearGreedZones.ts`：恐贪温度分档**单一事实源**（颜色 / 边界 / 标签 / 呼吸灯），首页「恐贪胶囊」与恐贪模块页共用。
- 通知面板**自选股筛选**：`NotificationDropdown.vue` 新增就地下拉框（「全部自选股」+ 每只自选股，点面板其余区域收起），并把未读圆点与分类标签移入标题行；`shared/api/modules/notifications.ts` 列表接口新增 `symbol` 参数；`shared/utils/storage.ts` 新增 `NOTIFICATION_STOCK_FILTER` 持久化上次选择（下次打开恢复）。

### 修复 / 改进

- **恐贪档位配色两处不一致**：首页胶囊与恐贪模块页原先各自硬编码一套档位色（寒冷档橙 vs 深绿、温热档绿 vs 红），现统一到 `fearGreedZones.ts` 单一事实源，消除配色漂移；`FearGreedIndex.vue` 未拉到数据时保持 `--` 占位，不再用真实档位冒充。
- **恐贪模块页历史走势图支持触屏**：新增 `touchstart`/`touchmove` 按触点横坐标定位当日热区（原先只有 `mouseleave`，移动端无法查看单日）。
- `MainTabs.vue`：接入悬浮卡（拉取 / 轮询 / 关闭 / 「查看全部」唤起铃铛面板），并把「面板开合」交给共享状态。

### 测试

- 新增 `src/shared/utils/cardStackSwipe.spec.ts`（16 例，纯函数先红后绿）、`src/shared/components/FloatingStockAlertCards.spec.ts`（8 例，构造触摸事件断言跟手位移 / 下层升位 / 阈值轮转 / 回弹 / 保留上下滑动 / 小程序不启用）。
- `src/shared/components/NotificationDropdown.spec.ts`：补自选股筛选 2 例（下拉选择带 `symbol` 重拉 + 持久化、本地恢复首屏按 `symbol` 拉取），并修复**模块级面板状态跨用例泄漏**（面板开合改共享状态后，未复位会导致后续用例点铃铛变成「关」）＋补 `useFavoritesStore` 桩（否则 setup 阶段报 "no active Pinia"）。
- 相关 7 个 spec 全绿 **70 passed**；`npx vue-tsc --noEmit` exit 0。

---
## [junliang] 2026-10-16 — 同步 `sector_news`（板块消息）证据类型

**开发者**: NanyuDeer

### 变更

- `shared/api/modules/stockTrace.ts`：`TraceEvidence.kind` 联合补 `sector_news`，与 app-api `types.ts`、agent-py `schemas/stock_trace.py` 的 `SourceKind` 对齐。
- `modules/favorites/components/PriceMovementAnalysisContent.vue`：`kindText()` 补 `sector_news → 板块消息`（该组件消费 `artifactJson.evidence_index`，漏补会把原始英文 kind 直接展示给用户）。

### 说明

- **无渲染逻辑改动**：完整洞察报告的「证据清单」由 agent-py `_KIND_LABELS` 中文化，前端只按 `block.type` 渲染；本次仅补本地 kind 词表与类型契约。
- 其余 favorites 页面（monitor / insight / insight-detail-move / AlertContent）不依赖 evidence kind，未改动。

### 测试

- `npx vitest run src/modules/favorites/components/PriceMovementAnalysisContent.spec.ts` → **1 passed**
- `npx vue-tsc --noEmit` **exit 0**

### 文档

- `modules/favorites/AGENTS.md`：新增「板块消息证据类型 sector_news」段落

## [junliang] 2026-10-15 — 自选股异动「立即检测」按钮接回真实检测 + 展示归因入队条数

**开发者**: NanyuDeer

### 变更

- `modules/favorites/pages/monitor.vue`：`handleDetect` 由**只调 `fetchAlerts()` 刷新列表**改为**真正调用 `stockTraceApi.detect()`**（`POST /cn/favorites/movements/detect`），并按响应 `enqueued` 给出反馈 —— `enqueued > 0` 时 toast「已触发检测，N 条正在归因」，否则「已触发检测」；失败 toast「检测失败，请稍后重试」。`finally` 中仍 `await fetchAlerts()` 刷新列表 + 恢复 `detecting` 按钮态（沿用原有 `detecting` 并发守卫）。
- `shared/api/modules/stockTrace.ts`：`detect()` 返回类型由 `{ triggered: boolean }` 扩展为 `{ triggered: boolean; enqueued: number }`（对齐后端加性响应字段）。

### 修复

- **「立即检测」按钮半成品**：此前按钮文案是"立即检测"，实际**只刷新列表**、不触发任何检测（`stockTraceApi.detect()` 为全仓零调用死代码），用户点完看不到新异动也无从判断是否真的检测过。现接回真实端点，并把后端补齐的归因入队条数回显到 toast，使"点了到底有没有用"可观测。

### 测试

- `modules/favorites/pages/monitor.spec.ts`：原「立即检测用组件库 Button 承载，点击重新拉取列表」1 例 → **2 例**：① 成功路径（`detect` 被调用 1 次 + `list` 调 2 次（进入页 + 点击后刷新）+ toast 含入队条数 + 按钮恢复）；② 失败路径（`detect` reject → toast 含「失败」+ 列表仍刷新 + 按钮恢复）。mock 新增 `detect: vi.fn()` 及 `mockReset` / `mockResolvedValue`。
- `npx vue-tsc --noEmit` exit 0（本地验证）。

### 文档

- `modules/favorites/AGENTS.md`：新增「立即检测」按钮 2026-10-15 修复说明，护栏用例数由 21 更新为 22。

---

## [xusiyun] 2026-10-15 — 事件影响存活度小标 + 自选股相关事件卡片

**开发者**: xusiyun

### 新增

- 新增 `src/modules/chat/event/components/VitalityBadge.vue`：事件影响存活度小标（标题下方单独一行；alive=影响持续中 / fading=影响减弱 / expired=影响消退，no_observation 或无数据不渲染）。
- 新增 `src/modules/chat/event/components/FavoriteRelatedCard.vue` + `src/modules/chat/event/favoriteRelated.ts`：列表页顶部「自选股相关事件」收折卡片（默认收起 3 条 / 展开上限 20，空态不渲染；别名缓存 `fav_industry_aliases` TTL 24h）。
- 新增 `stockApi.getFavoriteIndustryAliases`（`shared/api/modules/stock.ts`，加性）。

### 改进

- `event/types.ts` / `event/constants.ts` / `event/api/eventAdapter.ts`：新增 `impactVitality` 类型、`VITALITY_LABELS` 与 `isVitalityVisible` 三档放行，并透传后端 `impactVitality` 标注。
- `event/components/EventItemCard.vue`（列表卡片）与 `AiEventReport.vue`（详情 Hero）接入存活度小标。
- `pages/event/list.vue`：接入自选股相关事件卡片，独立拉取不干扰主列表分页，未登录/无自选股/失败静默返回空。

### 验证

- `npx vue-tsc --noEmit` EXIT=0。

---

## [master] 2026-10-12 — 风口龙头上榜次数字段改名 freq20→freq10、frequency→freq120

**开发者**: Aria

### 变更

- 随后端字段改名同步：短线 `freq20` → `freq10`（口径一直是「最近 10 个交易日」，名字为历史误命名）、长线 `frequency` → `freq120`（近 120 个交易日）。
- 涉及：`modules/market/pages/leaders.vue`（榜单排序 + `boardCount`）、`modules/home/components/MorningContent.vue`（短线榜排序）、`modules/market/pages/sector-detail.vue`（「近120日上榜 N 次」徽标）、`shared/api/modules/stock.ts`（类型）。
- 修正注释中「近20日」等过时表述为「近10交易日」。

---

## [master] 2026-10-11 — App 使用体验走查整改：交易日历对齐 + 盘中刷新补齐 + 一致性清理

**开发者**: Aria

### 修复

- **交易日判定接入后端日历**：新增前端只读日历缓存 `shared/utils/tradingCalendar.ts`，`tradingTime.isTradingDay/isTradingTime` 改为优先读后端 `trading_calendar`（窗口内可识别法定节假日），仅在未加载/超出窗口时降级为「周一~周五」；App 启动与回前台拉取一次（含跨天刷新与在途去重）。修复此前节假日被误判为交易日、导致盘中轮询空转与行情状态文案错误的问题。
- **日期口径统一为上海时区**：`trend-score.vue` / `trend-score-report.vue` / `hot-burst-report.vue` / `hot-burst.vue` 共 4 处 `new Date().toISOString()` 改用 `shanghaiDateString()`，修复凌晨 0:00–8:00 取到前一天的问题。
- **晚报空态文案错配**：`pages-sub-app/briefing/index.vue` 的 `emptyHint` 补齐 `evening` 分支（原晚报错误显示「请在 9:10 后查看」）。
- **「立即检测」名实不符**：自选股异动页改为**真正调用** `stockTraceApi.detect()` 后再刷新列表（原实现只刷新列表，不触发后端检测）。
- **「关注事件」假可用**：`eventApi` 的 `followEvent`/`unfollowEvent`/`watchEvent` 由静默成功改为**显式抛错**，`useEventFollow` 提示「关注功能开发中」，不再让列表/传导页乐观置为「已关注」。
- **恐贪指数入口写死值**：首页 `FearGreedIndex` 去掉写死的默认指数 `12`，未拉到数据时显示 `--`（不再用假数值冒充真实档位）。

### 改进

- **自选列表盘中自动刷新**：默认视图（未开分时模式）在交易时段内每 60s 原地刷新行情，不再要求先手动切到分时模式。
- **选股子 Tab 切换刷新**：四个子 Tab 仍用 `v-show` 保活，但切换时主动调用子组件 `refresh()`，修复「上午进过选股页、下午切回来仍是上午快照」。
- **「提醒」Tab 切换刷新 + 盘中轮询**：由 `MainTabs` 下传 `active`，切到该 Tab 立即刷新、盘中每 60s 轮询（原仅 `onMounted` 拉一次）。
- **H5/小程序异动实时性**：无 WebSocket 通道时盘中用 60s 轮询（只合并第 1 页、不截断已翻页内容），与 App 端 WS 行为对齐。
- **生成时刻文案口径统一**：晨报 9:10 / 午间报 12:05 / 晚报 15:30，`MorningContent` 与 `useBriefingCard` 一致。

### 重构 / 清理

- **「提醒」Tab 双实现收敛**：删除孤儿 mock 页 `modules/favorites/pages/index.vue`（「特别提醒」堆叠卡，整页写死、无任何 UI 入口）及其 `pages.json` 路由；`AppBottomBar` 的 alert 路径改指 `/modules/home/pages/index?tab=alert` 并同步路由识别；`favorites/AGENTS.md` 记录归属。
- **路由标题统一**：`event-catcher` 导航标题「自选股情报」→「个股情报」（与页面内标题、首页入口一致）。
- **删除首页死代码**：`MorningContent.vue` 移除无引用的 `goChat` / `goSearch` / `goStockDetail` / `goLogin`。
- **删除写死字段**：自选列表移除恒为 `false` 的 `margin` / `specialAlert` 字段及其「融 / 特别提醒」标签与样式。

### 验证

- `npx vue-tsc --noEmit` exit 0。
- 全量 `npx vitest run`：**66 文件 / 630 用例全绿**（含同步更新的 `monitor.spec.ts` 的 `detect` mock）。

---

## [master] 2026-10-08 — CI 门禁首跑红转绿：锁定 node:test 报告器

**开发者**: Aria

### 修复（测试基建，产品代码零改动）

- **现象**：新增 CI（`.github/workflows/ci.yml`）首跑时 `类型检查` / `Vitest 单测` 均过，唯 `node:test 单测（含基线哨兵）` 报
  `✖ 基线漂移：期望 284/284/0，实际 ?/?/?` 并 `exit 2`——但同一份日志显示 `# pass 284` / `# fail 0`（测试实际全绿）。
- **根因**：`tests/run-node-specs.mjs` 按 `^ℹ (tests|pass|fail) (\d+)` 解析 node:test 汇总，而 node:test 的**默认报告器随环境变化**：
  stdout 非 TTY（CI runner）时回落 **TAP**，输出 `# tests N`，取不到 `ℹ` 前缀 → 三指标全为 `?` → 误判漂移。本地 Node 25 默认 spec 报告器，恰好能匹配，故此前未暴露。
- **修法**：`spawnSync` 显式加 `--test-reporter=spec` 锁定报告器（不动判定口径、不动基线常量）。
- **验证**：本地强制 `--test-reporter=tap` 复现 `# tests`（旧解析得 `?`）、强制 spec 得 `ℹ`；`npm run test:node` → `期望 284/284/0，实际 284/284/0`（exit 0）；
  `test:vite-config` 2/2 通过、`build:h5` 构建通过。最终判据取 CI 二次运行。

---

## [master] 2026-10-07 — 0.1.5 版本发布

**开发者**: 项目组

### 发布说明（App 更新文案）

- 市场洞见溯源优化：无确认主因时改为展示「可能主因（待验证）」及具体结论，不再显示笼统的「证据不足」
- 首页新增「时段动态洞见卡」：时段头条焦点 + 3 条跨模块次要焦点 + 四入口条带，盘后头条自动轮播
- 异动详情页新增「一句话快评」与「AI 推理过程」面板：进页先看抓取结论，可展开查看 AI 逐步推理
- 自选股「异动监控 / 洞察」列表收敛为最近两周，并支持翻页加载更早记录
- 低置信度归因不再展示异动卡片；归因失败时自动回退展示有效归因，避免空白
- 重大事件时间线接入自选股预计财报披露行，事件与财报节点一屏可见
- 报告详情页核心财务指标新增科目解释气泡，并合并指标分类列，查看更直观
- 个股详情页财务 / 政策组件重构；预判历史页新增长周期命中率，预判卡统一共享区间行
- 选股页三 Tab（趋势股 / 热门爆发 / 业绩预测）视觉统一：卡片样式、股票代码、行业标签与涨跌色完全对齐
- 「我的」新增昵称：首次进入自动分配，并支持随时修改；恐贪指数页走势图提示框修复（仅悬浮显示、靠右不再被挤压）

### 版本号

- `versionName` 0.1.4 → **0.1.5**；`versionCode` 104 → **105**（manifest.json）
- `src/modules/user/pages/profile.vue`：「关于洞见」版本号 0.1.4 → **0.1.5**（与 manifest 保持同步）
- Web 端 `aistock-frontend/public/download/version.json`：同步 0.1.5 / 105 / `aistock-0.1.5.apk` / releaseDate 2026-10-07 / 新更新文案
- 打包基线：PR #145（feat/analysis-frontend）、#146（junliang，自选股翻页/两周窗口、AI 异动解读推理面板、财报披露行、财务指标气泡）合并于 2026-10-07 23:50–23:52，早于打包时间，所得 8 条用户可见改动已并入上方更新文案

---

## [master] 2026-10-06 — 首页/选股页视觉统一、昵称分配与图表交互修复

**开发者**: Aria

### 改进

- **选股页三 Tab 视觉统一**（`TrendStockInsightContent` / `HotBurstInsightContent` / `ForecastInsightContent`）：卡片外壳统一为白底 + `1rpx solid $line` + `$r-lg` + `$shadow-sm` + `$s-3` 内边距，列表间距 `$s-2`；名称统一 `$font-size-md`/600；股票代码统一纯文本 + `$ink-mute`；行业标签统一自绘灰底（机构调研股由组件库 `Tag` 改为同款，并移到代码旁，对齐趋势股结构）；涨跌色统一 `$up`/`$down`；清除 `#f43f5e`/`#22c55e`/`#9ca3af`/`#f0f2f5` 等硬编码与旧别名。趋势股评分/等级缩小（38→32rpx、56→44rpx），业绩预测文案「净利润预测」→「净利预测」
- **三 Tab 列表上方 meta 行等高**：统一 `margin:$s-2 0` + `min-height:44rpx`（总高 76rpx），修掉首张卡上边缘错位
- **首页时段洞见横条下线**：`MorningContent.vue` 移除 `TimeSlotInsightBar` 引用/import/`barResetKey`；**删除死代码** `TimeSlotInsightBar.vue` 与其挂载 spec，同步移除 vitest 白名单条目；`currentSlot` / `onBarNavigate` 等由 `DynamicInsightCard` 继续消费
- **首页个股情报 / 自选股洞察固定 3 行**（`INTEL_ROW_COUNT` / `CAPTURE_ROW_COUNT` = 3），空态沿用 `EmptyState`（白底 + 图标 + 文案）并由 `.list-empty` 精确撑到 3 行高度
- **「我的」昵称**：首次进入自动分配 `用户` + 5 位随机字母数字并落库（复用后端 `GET/PUT /api/user/profile`）；昵称行右侧新增「更改昵称」入口（就地切换输入框，乐观更新 + 失败回滚）
- **时段洞见卡四入口条带去掉数量徽标**（原「风口 3条」）

### 修复

- **恐贪指数页历史走势图 tooltip**：①鼠标不在图表上不再常驻（加 `activeDayIdx !== null` 门控与容器 `@mouseleave`）；②固定 `width:200rpx` + 调整靠边锚点，修掉靠右时标签被挤压变窄
- **进入「我的」昵称闪烁**：首帧无值（空→接口返回后出现）或先显示 `/users/me` 旧值。改为新增 `STORAGE_KEYS.PROFILE_NICKNAME` 本地镜像（`{ uid, nickname }`，按 uid 校验防串号）首帧同步读取 + `nicknameLoaded` 门闩 + 行高固定
- **StockContent.spec 既有失败**：陈旧用例（组件早已移除 `.stock-search`）改写为当前 Tab 行为断言，并补全 `@/shared/components` 桩缺失的 `EmptyState` 导出

### 文档

- `src/modules/home/AGENTS.md`：补记 `StockContent.vue` / `AiPickContent.vue` 职责与自选双向切换契约；移除已删除的 `TimeSlotInsightBar` 条目
- `src/modules/fear-greed/AGENTS.md`：补记走势图 tooltip 契约（仅交互时显示 + 固定宽度）
- `tests/run-node-specs.mjs`：`EXPECTED_BASELINE` `281/278/3` → `281/279/2`（横条 spec 转绿），并更新已知残余失败说明

### 说明

- 午间报无播报卡片经排查确认为**预期行为**（后端不回填 `content.audio_path`，且午间报不消费广播条目），产品决定不新增播报卡片，仅补注释说明
- 头像图标 `bear-smile-line` → `user-smile-line`（MainTabs / PageCard / profile / login 共 4 处）

---

## [junliang] 2026-10-07 — 自选股异动/洞察列表：cursor 翻页 + `visible_only` 过滤前置 + 最近 14 个自然日窗口

**开发者**: yueqili778-arch

### 新增

- `modules/favorites/components/insightCards.ts::upsertEventById(prev, incoming)`：两页共享的按 `event_id` **浅合并**（已存在保留原位置、incoming 覆盖同名字段），替代 `monitor.vue` / `insight.vue` 各自逐字重复的本地 `upsertRaw`。
- `shared/utils/datetime.ts::shanghaiDateKeyDaysAgo(days)`：返回 `YYYY-MM-DD`，按 **UTC+8 固定偏移 + UTC getter** 计算（中国无夏令时；不依赖运行环境本地时区）。
- `TWO_WEEK_WINDOW_DAYS = 13` 常量（"含今天共 14 个自然日" ⇒ 回退 13 天；写成 `14` 会多算一天）。
- 底部"加载中… / 没有更多"轻量文案（`.load-more-tip`，走 design token）。

### 变更

- `shared/api/modules/stockTrace.ts::list(limit, cursor?, options?: { visibleOnly?: boolean; since?: string })`：两个参数**均为 opt-in 非默认** —— 首页 `AlertContent.vue` 不传，行为与改动前一致。
- `pages/monitor.vue` / `pages/insight.vue` 接入分页：新增 `rawItems / cursor / hasMore / loadingMore`。
  - **触底走 `<SubPageCard2 @scrolltolower>`，不是 `onReachBottom`** —— 两页被 `SubPageCard2` 包裹、滚动发生在**内层 `<scroll-view>`**，页面级 `onReachBottom` **不会触发**（仓库零先例）。
  - `onShow` **在请求前同步复位**四个状态（关掉"在途 `loadMore` 读到旧 `cursor`/`hasMore` 并发请求"的竞态）。
  - `hasMore` **以 `nextCursor` 为准**（不用 `items.length < limit`）；请求失败**不推进 cursor**、不置 `hasMore=false`（下次触底用同一 cursor 重试）并 `console.warn`。
  - **必须对累积 `rawItems` 整体重派生**（`filter(isUnattributableMovement) → dedupeDailyMovements → map/sort`）：同一 (股, 上海交易日) 的两条可能跨页边界，只派生本页会让较早那条"复活"成第二张卡。
- `monitor.vue` WS（`#ifdef APP-PLUS`）：`movement.created` / `movement.updated` 改为按 `event_id` **浅合并 upsert 进 `rawItems`** 后统一重派生（`updated` 是部分字段 payload，整体覆盖会丢 `primary_cause`/`confidence_level`）。
- 两页请求带 `since = shanghaiDateKeyDaysAgo(TWO_WEEK_WINDOW_DAYS)`（收敛到最近两周）；**不做客户端日期过滤** —— 后端按 `trading_date >= since`，越界返回空页 + `nextCursor=null` → 自然显示「没有更多」。

### 修复

- 两个列表页原先固定 `list(20)` 只取第 1 页且**不翻页**（后端 `nextCursor` 无人消费）→ 20 条窗口之外的异动**永远取不到**；现支持触底翻页。
- 卡片数由改动前的 ~60 张收敛到 **8 张**（09-24 → 09-30，无早于窗口的卡片）。

### 测试

- `npx vitest run` 相关 5 spec **74 passed**；`npx vue-tsc --noEmit` **exit 0**。
- 浏览器端到端（mxfff）：两页首屏 8 张 → 触底到「没有更多」；请求 URL 带 `visible_only=1&since=2026-09-24`（改动前可翻到 60 张、最早到 09-07）。

### 文档

- `modules/favorites/AGENTS.md`：新增 2026-10-07 两条（翻页 + 过滤前置 / 两周窗口），含"为何是 13 而非 14""`onReachBottom` 不触发""失败回退口径"等易错点。

## [junliang] 2026-10-06 — 归因失败（`failed`）展示 + 同日同股失败回退

**开发者**: yueqili778-arch

### 新增

- **5 处**「归因失败」文案映射：`pages/monitor.vue`、`pages/insight.vue`、`components/AlertContent.vue`、`pages/insight-detail-move.vue`、`components/PriceMovementAnalysisContent.vue`（`analysis_status` / `processing_status` 为 `failed` 时展示「归因失败」，而非落到默认「待归因」或永久「归因中」）。

### 变更

- `shared/api/modules/stockTrace.ts`：`analysis_status` 与 `processing_status` 联合类型各补 `'failed'`。
- `insightCards.ts::dedupeDailyMovements`：组内挑"最新一条"时**跳过 `failed`**（非 failed 恒优先），**全组皆 `failed` 才保留其中最新那条**（让「归因失败」可见）—— 兑现原先注释承诺的"失败回退"。`isUnattributableMovement` **刻意不改**（`failed` 保持**不被隐藏**，否则全失败时整组消失）。
- 状态→文案一律**正向等值判断**（`=== 'failed'`），**禁止**反向判定（`!== 'completed'` 之类会在将来新增枚举时误判）。

### 修复

- **最新一条失败会遮住当日已有的有效归因**：原 `isUnattributableMovement` 的 `if (analysis_status !== 'completed') return false` 刻意保留"进行中"项，导致**失败项也不被过滤**、又因是最新而胜出 → 卡片永久「归因中」。现失败项在去重时被跳过，卡片**回退显示**当日有效归因；当日全失败时才显示「归因失败」。
- **推送弹窗静默点**：`PriceMovementAnalysisContent.vue` 对 `failed` 原本**无任何分支命中 → 整段静默**（该组件挂载时实时调 `stockTraceApi.getAnalysis`，且通知可事后重开，`failed` 确实可达），已补分支。

### 测试

- 相关 spec **74 passed**；`npx vue-tsc --noEmit` exit 0。
- 浏览器实测：海正生材 688203 卡片由「归因中」变为**回退显示**「主因：科创板走弱拖累个股」。

### 文档

- `modules/favorites/AGENTS.md`：新增「归因失败展示 + 失败回退」条目。

## [junliang] 2026-09-30 — AI 异动解读：思考过程流式面板 + 速览提前（Task 6–9 + H5 端到端）

**开发者**: yueqili778-arch

### 新增

- `modules/market/components/AlertReasoningPanel.vue`：「AI 思考过程」单区可折叠面板。`steps` 为空不渲染（避免"0 步"空头）；有 `streaming` 步骤时默认展开、否则折叠；`streaming` 圆点呼吸动画（`@keyframes pulse`）；节点中文映射 `alert_scan → 多维分析` / `alert_master → 汇聚研判`（未知节点回退原名）；文本经 `mp-html` + `markdownToHtml` 渲染；样式全走 design token。
- 新增 spec：`useAlertSSE.spec.ts`（6 例）、`AlertReasoningPanel.spec.ts`（7 例）、`alert-analysis.spec.ts`（3 例），均登记 `vitest.config.ts` 白名单。

### 变更

- `modules/market/utils/useAlertSSE.ts`：消费后端新增的两类帧 —— `reasoning`（`node` **恒为阶段名**，同一阶段的启动解说与心跳**共用同一 node**，前端按 `node` **聚合为同一步骤、文本累加**，不是每 chunk 新建一步）与 `preview`（速览三件套）；`reasoningSteps` 复用既有 `ReasoningStep` 类型；`start()` 重置 `reasoningSteps` 与 `preview`；**超时 60s → 120s**。
- `modules/market/pages/alert-analysis.vue`：在「分析进度」区块**上方**接入面板；速览三件套改取 **`preview ?? result`**（live 路径 preview 先到即先渲染；命中缓存时 `preview` 为 null 自然回退 `result`）；`details` / `stocks` / `risks` **仍只取 `result`**（职责不重叠）。

### 修复

- `AlertReasoningPanel` 的 `expanded` 原先只在 setup 时求值 → 真实链路（`steps` 从 `[]` 随 `reasoning` 帧流式增长）下会**以折叠态出现**，与"有 streaming 步骤默认展开"的意图相悖；已改 `watch` + `userToggled`（用户手动折叠后不被抢展开）。
- 4 处硬编码字号（22/24rpx）改为 design token（`$font-size-xs` / `$font-size-sm`，取值逐一相等、视觉零变化）。
- `onerror` 连接级失败时 `reasoningSteps` 不收尾（stuck 在 `streaming`）——已记录为已知项（error 态下面板本就不渲染，无可见影响）。

### 测试

- `npx vitest run` 相关 spec 全绿；`npx vue-tsc --noEmit` exit 0。
- **H5 端到端（真实浏览器 + 真实 LLM）**：思考面板流式中默认展开（1 步 → 2 步）、解说由 190 字流式增长到 781 字（心跳生效）、**「一句话速览」T+29.5s 早于「详细分析」出现**、T+152.6s 完成后四区块齐全、面板位于「分析进度」上方、`streaming → done` 类名正确收尾。

### 文档

- `modules/market/AGENTS.md`：`alert-analysis.vue` 速览数据源改为 preview 优先 + 新增组件 + `useAlertSSE` 条目。

## [junliang] 2026-09-30 — 低置信度归因不展示异动卡片

**开发者**: yueqili778-arch

### 变更

- `modules/favorites/components/insightCards.ts`：`TraceEventLike` 增可选 `confidence_level`；`isUnattributableMovement` 在 `analysis_status === 'unavailable'` 之后、`!== 'completed'` 之前新增 `if (m.confidence_level === 'low') return true`。**降级保护**：字段缺失（老 app-api 未升级）或 `null`（无归因结果）时**不隐藏** —— 若按"非 high 即隐藏"会把卡片**全部误杀**。
- `shared/api/modules/stockTrace.ts`：`StockTraceEvent` 增 `confidence_level`（与 app-api 列表字段对齐）。
- **生效范围三处统一**：`pages/monitor.vue` / `pages/insight.vue` / `components/AlertContent.vue` 共用同一过滤函数，单点改动即三处生效。

### 测试

- `insightCards.spec.ts` 新增 5 例（low 隐藏 / medium 展示 / high 展示 / 字段缺失不隐藏 / null 不隐藏）→ 54 pass。
- H5 实测（mxfff）：监控页与洞察列表页各 **6 张**（改前 10 张），保留均为 medium 归因、已隐藏均为 low、无「归因中」。
- **涨跌幅口径已核实（非缺陷）**：黄河旋风 600172 09-29 显示 -8%，因该日 `window_end_at` 最新的 -9.70% 那条为 `low` 被隐藏、同日去重取次新的 -8.00%（medium）→ 属新口径下的正确结果。

### 文档

- `modules/favorites/AGENTS.md`：新增「低置信不展示」章节。

## [junliang] 2026-09-27 — 宿迁联盛 2026-09-24 归因硬失败事故（前端最终仅文档改动）

**开发者**: yueqili778-arch

### 文档

- `modules/favorites/AGENTS.md`：新增「宿迁联盛 2026-09-24 归因硬失败事故（2026-09-27 定位并处置，前端最终零改动）」章节（现象 / 跨仓契约根因 / 临时措施已回退 / 最终可见性 / 发布顺序约束 / 另一处独立缺陷）。

### 说明

- **代码零改动**：定位当天曾在 `insightCards.ts` 加 `SUPPRESSED_EVENT_IDS` 硬编码隐藏该日两条事件；用修复后的代码代跑归因成功（`completed`）后**已整体回退**，三处消费者与 spec 均回到改动前状态。
- **最终可见性**：恢复出的主因是「证据不足，异动原因未明」→ 命中既有「无结论不展示」规则 → 该日两条仍不展示，但原因已从"归因卡住"变为"归因完成但无有效结论"。
- 数据层：未改任何表结构；仅经 app-api 的 `/internal/stock-trace/results/external` 新增 1 条真实 result + artifact，并把该 job 由 `dead_letter` 置为 `completed`（等价于生产重投产出）。

## [master] 2026-10-06 — 节奏 AGENTS.md 更正：`met` 点亮/置灰当前未接线

**开发者**: Aria

### 文档

- `src/modules/rhythm/AGENTS.md`：`met`（事件分支公布后标记）一条原以「现行」口吻描述点亮/置灰回填逻辑，但节奏报告引擎（`rhythm_engine.py`）明述「点亮/置灰**当前未接线**」，实际产出的分支**不含 `met` 键**。已在契约描述下补「当前状态（2026-10-06 核实）」说明：该字段为设计契约、尚未接线，前端须按可选值兼容、不得假定存在；接线属节奏自身待办。

### 说明

- 纯文档更正，无代码改动。此前在「预判验证口径与条件分支退役」改造中已核查确认：条件退役不影响节奏链路（`branches` 未动）。

---

## [master] 2026-10-06 — Task 10：板块 horizon `metric_projection` 前端接线

**开发者**: Aria

### 新增

- `src/shared/api/modules/agent.ts`：`SectorInsightHorizon` 补可选 `metric_projection?: string`。
- `src/shared/utils/sectorInsight.ts`：`SectorStructuredForecast.horizons[]` 补 `metricProjection?`；`sectorPredictionToStructured` 映射透传 `metricProjection: h.metric_projection ?? undefined`（方案 B 字段驱动：无值即 undefined，共享块 `v-if` 不渲染、不兜底拼装）。板块侧不传 `target`/`phase`。
- `src/shared/utils/sectorInsight.spec.ts`（新增，vitest 风格）+2：透传为 `metricProjection`、缺失为 `undefined`；`vitest.config.ts` 白名单注册以被 `npx vitest run` 采集。

### 验证

- `npx vitest run` → 582 passed / 4 既有失败（另有 1 既有 suite 采集失败 CardRenderer.spec.ts，均与本次无关）；`npx vue-tsc --noEmit` exit 0。

---

## [master] 2026-10-06 — 首页洞见卡：次卡标签对齐四宫格 + 市场/节奏改用真实结论

**开发者**: Aria

### 改进

- `src/modules/home/components/DynamicInsightCard.vue`：
  - **次卡尾部标签**与四宫格统一：风口/市场用组件库 `Tag`（`size="sm"` + 语义 `type`，原为纯文字）；**节奏行改用档位色块** `.dyn-sec__rhythm`（40×34rpx / 圆角 8rpx / 白色 18rpx 文字，对齐四宫格「节奏洞见」卡的 `.rhythm-chip`）
  - `RhythmRow` 新增 `hint?` 并透传到小字详情
- `src/modules/home/components/MorningContent.vue`：
  - **市场**：头条标题仍是**现象摘要**（即 `InsightCard.title` 口径的「一句话结论」，取自 `display_report.summary`）；小字详情改为**洞见卡「溯源」里显示的那句话** = `toMarketInsightBrief(toMarketTracePresentation(record, d)).trace`（`{主因分类}：{结论}`；无主因日给「可能主因（待验证）…」/「证据不足，主因待验证」），取不到再回退溯源详情 → 现象摘要
  - **节奏**：小字详情由兜底文案「档位与建议仓位」改为**真实结论**「{档位中文} · 建议仓位{仓位}」（无仓位语义时只给档位，不伪造）
- `src/shared/utils/rhythmColors.ts`（档位色板/短码唯一副本）：新增 `RHYTHM_LEVEL_LABEL` 与 `levelLabel()`（档位中文全名：冰点/低迷/常温/活跃/亢奋，未知档位如实回退短码），与 rhythm 模块 `rhythmInsight.LEVEL_LABEL` 同口径

### 测试

- `src/modules/home/components/DynamicInsightCard.mount.spec.ts`：12 例（含：市场头条标题=现象摘要、小字详情=传入的溯源句；节奏行详情取传入结论、不回退兜底文案）

---

## [master] 2026-10-06 — 首页次卡尾部标签对齐四宫格卡片

**开发者**: Aria

### 改进

- `src/modules/home/components/DynamicInsightCard.vue`：次要焦点行尾部的标签由**纯文字**（`.dyn-sec__badge`，中性态为灰字、无底色）改为**组件库 `Tag`**（`size="sm"` + 业务语义 `type`），与四宫格卡片（`MorningContent.vue` 的 `<Tag :type="itemTagType(...)" size="sm">`）完全一致
  - `badgeTone` 的取值恰好就是 Tag 支持的 `up / down / neutral`，直接透传导出，无需额外映射
  - 删除失效的 `.dyn-sec__badge` 纯文字样式（含末尾的语义色块规则），新增 `.dyn-sec__tag { flex: none }` 保证标签不被标题压缩；`toneClass` 仍由头条 badge 使用，未删

### 测试

- `src/modules/home/components/DynamicInsightCard.mount.spec.ts`：新增用例——次卡尾部标签为组件库 Tag（`as-tag--sm` + 语义 type），且不再出现 `.dyn-sec__badge`

---

## [master] 2026-10-06 — 首页时段动态洞见卡：头条链接文案简化

**开发者**: Aria

### 改进

- `src/modules/home/components/DynamicInsightCard.vue`：头条底部蓝色文字链由「查看详情 →」改为「**详情 →**」（样式与点击行为不变，仍 emit `navigate`）；同步更新该处 CSS 注释

### 测试

- `src/modules/home/components/DynamicInsightCard.mount.spec.ts`：布局用例断言由 `toContain('查看详情')` 收紧为 `toBe('详情 →')`，锁定文案

---

## [master] 2026-10-06 — 洞见卡「多要点行」标签宽度与字号收口

**开发者**: Aria

### 改进

- `src/shared/components/InsightCard.vue`（`.as-insight-card__line--point`，即「重点 / 机会 / 风险」这类多要点行）：
  - 标签宽度由固定 `flex: 0 0 128rpx` 改为**随文字自适应** `flex: 0 0 auto`（保留 `white-space: nowrap`）——原先 2 字标签只占约 24rpx 文字宽却预留 128rpx，把正文整体推右
  - 标签字号 `$font-size-xs`(22rpx) → **`$font-size-sm`(24rpx)**，与「溯源 / 预判」行的 key 一致
  - 正文字号 `$font-size-xs`(22rpx) → **`$font-size-sm`(24rpx)**，与「溯源 / 预判」行的正文一致
  - 影响面：所有用 `lines` 渲染多要点行的洞见卡（个股详情「综合洞见」的重点/机会/风险、`modules/analytics/pages/report-detail.vue`）；`--trace` / `--forecast` 行不受影响
  - 纯样式改动，无行为变更；由挂载 InsightCard 的既有用例验证 SCSS 可编译，`vue-tsc --noEmit` exit 0

---

## [master] 2026-10-06 — 个股详情「行业政策」改为逐条展开

**开发者**: Aria

### 新增

- `src/modules/favorites/components/PolicyList.vue`（新增）：行业政策列表 + **逐条展开**
  - 每条 = 利好标签 + 正文（折叠时 2 行截断）+ **本条末尾自带的「展开 / 收起」按钮**（`▾` 展开后旋转 180°）
  - 展开态为**同时只展开一条**（`expandedIndex`）：点某条只展开该条，点另一条会自动收起前一条；再点同一条即收起
  - 仅当正文超过 42 字（对应 CSS 的 2 行 clamp）才渲染该条的展开按钮，短条目不带按钮
  - 原页面 `.policy-list/.policy-item/.policy-tag/.policy-text` 样式一并下沉到本组件
- `src/modules/favorites/components/PolicyList.mount.spec.ts`（新增，6 例）：渲染全部条目 / 仅超长条目带展开按钮 / 点某条只展开该条 / 再次点击收起 / 无全局「查看完整」按钮 / **同时只能展开一条（开第二条自动收起第一条）**
- `vitest.config.ts`：白名单登记新 spec

### 改进

- `src/modules/favorites/pages/detail.vue`（行业政策区块）：
  - **删除全局「查看完整」按钮**及其 `policyExpanded` / `policyNeedsExpand` / `visiblePolicyList` 三个状态（原逻辑：折叠时只渲染前 2 条、点「查看完整」才显示全部）
  - 改为渲染**全部**政策条目：`<PolicyList :policies="longMockData.policies" />`，卡片显隐条件由 `visiblePolicyList.length` 改为 `longMockData.policies.length`
  - 保留 `.news-toggle` / `.news-toggle-text` 样式（资讯列表的「查看全部 N 条」仍在用）

### 说明

- **后端链路（本次调研结论，未改代码）**：政策条目并非独立政策库或专门爬虫，而是 app-api `TrendScoreService.calcTrackDim`（行业赛道景气维度）里 `policyItems: extractPolicyItems(newsItems)` 用**关键词匹配个股新闻标题**得到的；无 LLM 参与

---

## [master] 2026-10-06 — 个股详情页「业绩预测」图表对齐 Web

**开发者**: Aria

### 新增

- `src/modules/favorites/components/ForecastFinancialChart.vue`（新增）：业绩预测财务图（6 序列 / 上下两块）
  - 数据源为现有 `forecastData.detailIndicators`（后端 `业绩预测详表_详细指标预测`），**零后端改动**
  - 块 1「规模与成长」：净利润 + 营业收入(剩余) 堆叠柱（左轴亿元）+ 净利润增长率折线（右轴 %）
  - 块 2「成长与估值」：营业收入增长率 / 净资产收益率（左轴 %）+ 市盈率（右轴 倍）
  - 年份轴：取「YYYY-实际值」/「预测YYYY-平均」列升序；**同年两者并存时取实际值列**（不产生重复年份）
  - 单位归一：值含「万」折算为亿（与 Web 口径一致）
  - 预测年标注：预测段起点虚线分隔 + 预测段折线虚线 + 末点空心 + 图例下方「{年} 为预测」小标
  - 缺数据：整条序列缺失则该序列与图例项都不渲染；单年份缺点则折线断开；块内无序列则该块不渲染；两块皆空则组件不渲染
  - 渲染方式：**纯 CSS/DOM**（沿用原业绩图技法），折线用「起点 + `transform: rotate` 细线段」实现；绘图区用 `padding-top: 60%` 锁宽高比，角度按 `高/宽 = 5/7` 在构建期精确换算，跨设备一致；**不引入 echarts / canvas / renderjs**
- `src/modules/favorites/components/ForecastFinancialChart.mount.spec.ts`（新增，10 例）：两块图例项数 / 年份轴升序且同年去重 / 堆叠柱归一 / 「万」折算为亿（左轴最大刻度 100）/ 缺点断线与不画点 / 预测年标注 / 缺序列不渲染 / 缺整块不渲染 / 折线段角度与长度几何 / 全空不渲染
- `vitest.config.ts`：白名单登记新 spec
- 设计文档：`docs/superpowers/specs/2026-10-06-stock-detail-forecast-chart-design.md`

### 改进

- `src/modules/favorites/pages/detail.vue`：业绩预测区块的图表调用点由 `<ForecastProfitChart :items :visible>` 换为 `<ForecastFinancialChart :detail-rows="forecastData.detailIndicators">`；**其余全部保留**（更新时间、摘要、净利润同比、年度预测 panel、详细指标折叠表、刷新按钮、空态文案）
- **续：画布尺寸调整 + 弹窗同步 + 「年度预测」改图表**
  - `components/ForecastFinancialChart.vue`（画布尺寸收口）：绘图区比例 `padding-top` 60% → **46%**（不再偏高）；左右留白 8% → **12%**（刻度文字不再贴卡片边缘）；标题下间距 10rpx → 16rpx、两块间距 20rpx → 28rpx
  - `src/shared/components/NotificationInsightModal.vue`（推送弹窗业绩预测区同步换新图）：图表由 `ForecastProfitChart` 换为 `ForecastFinancialChart`；「年度预测」列表换为 `ForecastGrowthChart`；删除随之失去引用的 `forecastChartItems`、年度预测行的 `kindClass/kindText/growthText/growthClass/progress/value` 字段与 `.ni-forecast-year-*` / `.ni-forecast-progress-*` 样式
  - `components/ForecastGrowthChart.vue`（新增，替代「年度预测」列表，方案 B）：
    - 净利润增长率柱状图：同比增长红（`$up`）/ 同比下降绿（`$down`），零基线在 0 值处，正柱向上、负柱向下
    - 柱上/柱下显示带符号的增长率（如 `+25%` / `-5%`）；柱下注脚为「年份 · 净利润额」
    - 绘图区垂直范围留白：值域映射到 **8%~92%**（上下各留 8%），保证最高柱/最低柱的数值标签仍有落脚空间；网格线与刻度同高
    - 数值标签规避重叠：正柱标签贴柱顶向上生长（`bottom` 定位），负柱标签贴柱底向下生长（`top` 定位）
    - 数据源为调用方既有的年度预测行（`{ year, netProfit, growth }`），保持原有 `predictions` 优先、详表兜底口径不变
    - **重要数据事实（本轮修正）**：`ForecastPrediction` 只有 `year / netProfit / growth`，**没有 `kind` 字段**，且 `predictions` 来自后端「预测年报净利润」，**各行均为机构预测年**。因此该图**不区分实际值/预测值**（方案图上原拟的「实际/预测」标注无数据支撑，已去掉）；预测年的标注由上方业绩预测财务图的预测段承担
  - `src/modules/favorites/pages/detail.vue`：图表尺寸与年度预测换图同上；删除失效的 `.forecast-year-*` / `.forecast-progress-*` 样式与年度预测行中已无消费方的视图模型字段
  - `components/ForecastGrowthChart.mount.spec.ts`（新增，8 例）：柱数按年份顺序 / 正负配色 / 柱高按含 0 基线归一且负柱挂零线下方 / 带符号增长率文本 / 年份与净利润额 / 缺增长率不画柱 / 字符串百分比解析 / 空数据不渲染
  - **`components/ForecastProfitChart.vue` 已于本轮删除**（detail.vue 与弹窗均已换新图；删除前 grep 全仓确认无任何引用，`dist/` 产物除外）
- **续 2：图表标题排版与刻度间距收口**——`components/ForecastFinancialChart.vue` + `components/ForecastGrowthChart.vue`（三个图表统一）：
  - 图表「标题」与「单位」由同一行改为**分行**（标题在上 `$font-size-sm`、单位在下 `$font-size-xs` 作副标题），`.ffc__block-head` / `.fgc__head` 由 `row + space-between` 改为 `column + flex-start`
  - 纵坐标刻度数值与坐标轴的距离由 8rpx 增至 **16rpx**（`.ffc__tick--left` 的 `margin-right`、`.ffc__tick--right` 的 `margin-left`、`.fgc__tick` 的 `margin-right`），数值不再贴轴

### 修复

- **续 3：补「成长与估值」横坐标 + 移除「年度预测」图表**
  - `components/ForecastFinancialChart.vue`（缺陷修复）：**「成长与估值」块缺横坐标年份轴**——该块 `columns` 为空（无柱状序列），而年份行原先遍历 `columns`，导致整行年份不渲染。现新增与柱状序列解耦的 `yearAxis` 字段，年份行改遍历 `yearAxis`，两块都有年份刻度
  - **移除「年度预测」图表（含组件在所有页面的调用）**——其数据（净利润 + 净利润增长率）与块 1「规模与成长」重复（块 1 已含净利润堆叠柱与净利润增长率折线）：
    - `src/modules/favorites/pages/detail.vue`：移除 `<ForecastGrowthChart>` 调用与 import；删除已无消费方的 `forecastYearRows` 视图模型，并从 `hasForecastCardData` 去掉 `forecastYearRows.value.length`（`predictions.length` 已在同处单独判定）
    - `src/shared/components/NotificationInsightModal.vue`：移除 `<ForecastGrowthChart>` 调用与 import；删除已无消费方的 `forecastYearRows` 视图模型
    - `components/ForecastGrowthChart.vue`、其 9 例挂载测试与 `vitest.config.ts` 白名单条目**已删除**（删前 grep 全仓确认仅剩文档提及；主图图例下方的「{年} 为预测」小标按确认**保留**）
  - `components/ForecastFinancialChart.mount.spec.ts`：新增「横坐标年份轴在两块都渲染」用例（12 例）

### 说明

- 主条目当时的备注：**未删除** `components/ForecastProfitChart.vue`——它当时仍是 `shared/components/NotificationInsightModal.vue`（推送弹窗业绩预测区）的消费方，删不删待确认（后续「续」中弹窗换图后已确认删除）。

---

## [master] 2026-10-06 — 首页特别提醒：个股情报 / 自选股洞察 卡片位置调换

**开发者**: Aria

### 改进

- `src/modules/favorites/components/AlertContent.vue`：模板中两个 `alert-module` 块顺序对调，现为「个股情报」在上、「自选股洞察」在下（原顺序相反）；数据加载与交互逻辑不变

---

## [master] 2026-10-06 — 市场洞见溯源展示口径改造 + 首页时段动态洞见卡

**开发者**: Aria

### 新增

- `modules/home/components/DynamicInsightCard.vue`：首页「时段动态洞见卡」（时段驱动头条焦点区 + 3 条跨模块次要焦点 + 四入口条带；盘后头条市场↔节奏每 5s 轮播，`onUnmounted` 清理定时器）+ `DynamicInsightCard.mount.spec.ts`（9 例）；`MorningContent.vue` 在「今日专属播报卡」与四宫格之间接入（不删改既有节点），并为消息行补 `hint`/`sectors`；`vitest.config.ts` 白名单登记新 spec。

### 改进

- **市场洞见「溯源」展示口径**：`analytics/utils/marketTraceReview.ts` 新增 `alternativeChainId`；`analytics/utils/marketInsightBrief.ts` 在 `primaryCause` 为 null 时取指定/首个 weak 候选，输出 **「可能主因（待验证）：<conclusion>」**，替代此前恒显示的「证据不足，主因待验证」（仅改展示，不动后端归因语义）。
- `modules/home/AGENTS.md`：补充 `DynamicInsightCard.vue` 组件说明。
- `modules/user/pages/profile.vue`：「关于洞见」版本号文案 0.1.3 → **0.1.4**（跟随已发布的 0.1.4 包）。

### 测试

- `marketInsightBrief.spec.ts` 新增 4 例（13/13 通过）、`DynamicInsightCard.mount.spec.ts` 9 例；`vue-tsc --noEmit` exit 0。
- 跨端：`aistock-frontend`（Web）无 `marketInsightBrief` / 该洞见卡链路，无需同步。

---

## [master] 2026-10-03 — 0.1.4 版本发布

**开发者**: 项目组

### 发布说明（App 更新文案）

- 新增「重大事件时间线」页：历史重大事件传导梳理 + 未来事件前瞻，关键事件加粗、行业红涨绿跌
- 完整洞察报告改为流式结构化输出（移除 PDF 下载），详情页逐章节渲染，异动原因展示更清晰
- 新增密码登录 / 注册与首次设置密码，账号安全体系更完善
- 首页洞见品牌统一 + 新增时段动态洞见横条（风口 / 消息 / 市场 / 节奏四模块切换）
- 个股详情页分块加载：首屏不再被长内容阻塞，慢接口独立超时，业绩预测有数据必展示
- 节奏大师改版：洞见卡时间主次分组、事件区分层折叠、可折叠双模式日历面板
- 恐贪指数页优化：温度计绿-黄-红三段、新增波段操作节奏入口卡、建议卡数据驱动
- 市场洞见与板块原因链三段（触发 / 传导 / 结果）可展开，市场洞见 / 板块详情 / 板块四环三处同源

### 版本号

- `versionName` 0.1.3 → **0.1.4**；`versionCode` 103 → **104**（manifest.json）

---

## [junliang] 2026-09-26 — 完整洞察报告改流式结构化输出（移除 PDF）+ App 端双通道 + 洞察详情页展示调整

**开发者**: 李俊良

### 新增

- `modules/favorites/utils/useInsightReportSSE.ts`：完整洞察报告流式读取 composable。**双通道按运行时能力探测**——H5 走 `fetch + ReadableStream`，App / 小程序走 `uni.request({ enableChunked: true }) + requestTask.onChunkReceived`；`fetch` 拿到响应但无 `body` 时回退分块通道。抽出共用纯函数 `createReportStreamDecoder`（`data: {...}\n\n` 分帧、`TextDecoder({stream:true})` 跨块续解、半帧缓存、累计 `rawText`）；`setCancel(cb)` 统一取消（`AbortController.abort` / `requestTask.abort`）；`active` 标志阻断 `stop()` 之后的迟到响应改写界面状态。**刻意不用条件编译 `#ifdef`**：vitest 下条件编译不会被裁剪，两条分支会同时执行、无法分端写测试。
- `modules/favorites/components/InsightReportBody.vue`：报告正文按 `block.type` 分派渲染 6 类 block（`kv` / `verdict` / `candidates` / `chain` / `evidence` / `list`）。六阶段因果链为**纵向时间轴**（序号圆点 + 竖线 + 节点卡，末节点不画线）；非 `established` 阶段走中性灰阶弱化（不用告警色）；空节渲染「暂缺」。
- 测试护栏：`pages/insight-detail-move.spec.ts`（**该页首个 spec**，标题 + 置信度徽标 4 例）、`components/InsightReportBody.spec.ts`（13 例）、`pages/insight.mount.spec.ts`（7 例）；`utils/useInsightReportSSE.spec.ts` 由 9 例增至 **25 例**。

### 变更

- 完整洞察报告**移除 PDF 下载链路**（删除 `shared/utils/downloadInsightReport.ts` 及其 spec），改为在洞察详情页点击按钮后在按钮下方**逐章节流式输出**；`insight-detail-move.vue` 的报告区下沉为 `<InsightReportBody>`（页面只留按钮/错误/提示）。
- 洞察详情页展示调整：主因卡标题「归因主因」→**「异动原因」**；置信度徽标**仅 `confidence.level === 'high'` 时显示「可信度高」**，中/低不再显示。
- `pages/monitor.vue` / `pages/insight.vue`：报告入口改为跳详情页并带 `autostart=1`（列表页不展开长报告）；`shared/utils/insightNavigation.ts` 新增第三参 `query`。
- `vitest.config.ts`：白名单登记新增 spec、移除已删除的 `downloadInsightReport.spec.ts`。

### 修复

- **报告流式读取的跨端可用性**：此前只有 H5 通道（直接用 `fetch + ReadableStream`、无平台守护），而 App 端 WebView 可能不支持 `ReadableStream` → 补齐 chunked 通道并加运行时探测。

### 测试

- 先红后绿：标题改名 RED 实测 `expected '归因主因' to be '异动原因'`；相关 spec 合计 **42 passed**；`npx vue-tsc --noEmit` **0 错误**。
- H5 实测（浏览器自动化，线上真实数据）：双通道 fetch 通道回归（6 节 / 6 链节点 / 0 报错）、维度三表格渲染、标题改名走**真实入口路径**（自选股异动页点卡片跳详情页）。

### 文档

- `modules/favorites/AGENTS.md`：新增 2026-09-25 / 2026-09-26 三批更新块、组件清单与详情页当前形态。

---

## [xusiyun] 2026-10-02 — 重大事件时间线历史段换源（事件传导 ≥4 星非纯行情 + GI 加粗 + 行业红涨绿跌）

**开发者**: xusiyun

### 新增

- `modules/chat/event/constants.ts`：纯行情判据 `MARKET_PHENOMENON_PATTERN` / `DRIVING_CAUSE_PATTERN` + `isPureMarketEvent(title)`——**现象词命中且原因词全不命中**才判纯行情（原因词豁免防误杀「广汽拟收购一汽丰田50%股权 复牌一字涨停」；对齐后端 `is_driving_event` 口径，仅看标题）。
- `modules/chat/event/types.ts`：`TimelineRow` 统一行视图模型（两源合并后的展示行）。
- `modules/chat/event/api/eventService.ts`：`buildTimelineHistoryRows(items, today)`（纯函数：≥4 星 + 非纯行情 + date ≤ 今天）、`getTimelineHistoryRows()`（翻页拉 `/agent/event/list`，判停=整页出窗 / `hasMore=false` / 5 页上限，失败降级返回 `[]`）、`getEntityRows()`（实体源行）。
- `modules/chat/event/api/eventService.spec.ts`：21 用例（准入/映射/纯行情豁免/判停含 min-max 判别性用例/异常降级）；`vitest.config.ts` 白名单注册（不注册会被静默跳过）。

### 改进

- `modules/chat/pages/event/timeline.vue` 双源合并：**历史段**（date ≤ 今天）= 事件传导列表「≥4 星且非纯行情」，按传导时间 `publishTime` 前 10 位分组；**未来段**（date > 今天）= 实体接口 `/api/agent/event/timeline`（industry 取 `impactSectors[0]`，无方向 → 灰）。
- 历史行：GI 事件（`globalImportanceRank` 非空）标题加粗（700）；行业胶囊按 `chain_summary[0].direction` 着色（bullish 红 `--ev-negative` / bearish 绿 `--ev-positive` / neutral 与无方向灰），**三种均无底色**；**不渲染摘要行**（去掉「XX行业受益，短期景气改善」这类 conclusion）。
- 点击：历史行恒跳事件详情（此类事件必有传导报告，不再 404）；未来行就地展开（原行为）。底部计数改用实际展示条数（`items.length`）。

### 文档

- `AGENTS.md`（模块表 + API 表）、`modules/chat/AGENTS.md`：同步时间线双源口径与渲染规则。

### 测试

- `vue-tsc --noEmit` 退出 0；`vitest run eventService.spec.ts` **21 passed**；判停分支经**变异验证**（改回旧 min 规则该用例即失败）。
- 全量 `pnpm test` 另有 4 个**既有基线失败**（AnalyticsCardLayout / AlertContent / insight-detail / CardRenderer），与本次无关（不引用本次文件）。

### 说明

- 零后端改动；未同步 Web 端（Web 无时间轴页）。
- 已知限制：传导报告 **7 天 TTL**，历史段实际可回溯约 7 天；未来事件无传导 chain、无方向数据，故未来行行业标签恒灰。

---

## [master] 2026-09-26 — APP 前端接入密码登录 / 注册 + 首次设置密码（含防刷松绑）

**开发者**: Aria

### 新增

- `src/shared/api/modules/auth.ts`：新增 `passwordLogin(account, password)` → `POST /api/auth/password/login`、`register(account, password, code)` → `POST /api/auth/register`（均返回 `{ token, userInfo }`）；`UserInfo` 新增 `hasPassword`。
- `src/shared/store/modules/user.ts`：新增 `passwordLogin` / `register`（成功即写 token、组装 userInfo）与 `hasPassword` 状态（`clearSession` 重置为 false；以 `fetchUserInfo()` 返回的服务端 `hasPassword` 为权威）。
- `src/modules/user/pages/login.vue`：新增「密码登录 / 注册」入口与表单（`showPasswordForm` / `passwordMode: 'login' | 'register'`）——登录模式仅账号 + 密码；注册模式按账号自动选择短信 / 邮箱验证码通道；409 弹「去登录」。
- `src/modules/user/pages/account-security.vue`：新增「设置密码」`ListCell` 入口 + 内联表单（验证码发到已绑定身份、手机号优先，复用 `scenario='bind'` 模板；两次密码一致校验；走注册接口首次写入密码，409 按「已设置」置灰）。
- `src/shared/utils/storage.ts`：新增 `PWD_HINT_SHOWN` 一次性标记键。

### 改进

- 删除「429 → 降级验证码登录」路径（含 `switchToCodeLogin`）；密码登录 429 仅提示「尝试过于频繁，请稍后再试」，不再引导降级。
- 存量账号（`password_hash IS NULL`）支持首次设置密码：复用后端 `register` upsert（已设密码返回 409）；`/users/me` 返回 `hasPassword`（服务端权威），`userStore` 由 `fetchUserInfo()` 同步。
- `login.vue` 密码表单文案改为「注册 / 首次设置密码」并新增存量账号说明行；登录成功且未设密码时一次性温和引导。
- 文档：`AGENTS.md`（前端根）`auth.ts` 行、`src/modules/user/AGENTS.md` 同步密码登录 / 注册与设置密码说明。

---

## [feat/home-insight-bar] 2026-09-26 — 首页「洞见」品牌统一 + 时段动态洞见横条

**开发者**: Aria

### 新增

- 首页四宫格入口品牌词统一为「洞见」：风口龙头→**风口洞见**、事件传导→**消息洞见**、市场洞见保留、节奏大师→**节奏洞见**。
- 新增时段动态洞见横条 `TimeSlotInsightBar`：位于早报卡与功能网格之间，按上海时间自动切换（<09:30 盘前 / 09:30–15:00 盘中 / ≥15:00 盘后），盘中只留 1 行、可点回看；复用首页既有数据源，不新增接口。

### 改进

- `src/shared/utils/tradingTime.ts` 新增纯函数 `getTradingTimeSlot()` 与 `type TradingTimeSlot`，供横条判定当前时段。

---

## [xusiyun] 2026-09-25 — 重大事件时间轴页 + 事件卡原文入口 + 不可达域名过滤

**开发者**: xusiyun

### 新增

- `modules/chat/pages/event/timeline.vue`：重大事件时间轴页（单时间轴、不区分历史/未来；标题完整可换行；核心影响板块 inline 紧跟标题文字末尾、只显示最核心 1 个、空则不渲染；左侧竖线自首个圆点起始）。
- 时间线入口：`list.vue`（「重大事件」标题行右侧淡色入口「时间轴」+ calendar-line 图标）、`analytics/pages/index.vue`（洞见页「重大事件」卡片）。
- `eventApi.ts` 新增 `getEventTimeline`（GET /api/agent/event/timeline，防御性归一 items）；`types.ts` 新增 `EventTimelineItem.impactSectors` 等类型；`pages.json` 注册 timeline 路由。

### 修复

- `eventService.ts`：GI 焦点事件 importance 恒 `major`——焦点事件即当日最大机会/最大风险，不依赖 `importance_level`（此前 rank=1 事件 level=notable 时卡片标题丢「重大」前缀）。
- `EventItemCard.vue`：新增原文链接图标（links-line，与事件时间同行同色）；标题点击由「跳原文」改为「整卡进入事件详情」。

### 改进

- `eventAdapter.ts`：新增 `UNREACHABLE_DOMAINS`（youtube.com/youtu.be）过滤——国内不可访问的海外域名只显示来源名、不暴露链接入口，避免死链。

---

## [changer] 2026-09-23 — 节奏大师 v3 极简展示（未来 3 事件 + 砍三时点 + 回退提示 + 时间行）

**开发者**: 37588

### 新增

- 事件区收敛为未来最近 3 个事件：`groupEventWindow` 纯函数（date≥targetDate 升序、跳过锚点同日期+标题重复）+ 锚点卡 + 「更远事件（共 N 条）」双向折叠；`event_window_near_end_date` 前端消费删除（后端字段保留，O1）。
- 版本选取极简：删除三时点 pill（`pickSlotByClock`/`SLOT_ORDER`/`switchSlot`/`activeSlot` 全删），`pickVersion` 单版本选取——今日=created_at 最新、历史日=after_close 优先（缺失降级最新，时间行如实标注实际版本）。
- 回退提示行三态：未来日「{日期} 节奏尚未生成，当前展示 X 数据」/ 无报告「非交易日/当日无报告，沿用前值（basis）」/ 正常无提示；`requestedDate`（用户点选日）与 `targetDate`（实际展示日，单一真源）分离。

### 改进

- 洞见卡时间行拆主/次：主行 `MM-DD · slot 标签`（无 pill 后的版本标注）+ 次行 `HH:MM 生成` 灰字（created_at 上海时区恒真展示，缺失/非法不渲染）；InsightCard 加性 `time-note` prop + 时间组容器（既有调用方零变化）。
- 色彩三色收敛（R-I）：情绪周期 chip 中性化（删五态色）、事件 importance medium 去橙改中性灰（high 保留 $up 红）。
- 空态有字（R-J）：主档位卡恒渲染，`position_band`/`score` 缺失显示「仓位建议暂缺」/「档位数据不足」占位，不留空白。
- pageTitle 统一「节奏（date）」；onShow 重拉数据（收盘后回前台自动切新版，首个 onShow 跳过防双拉）。

### 修复

- 态 2「沿用前值」提示可达性：isFallback 重置移至 onPanelPick 入口（原成功分支无条件清除会被回退链递归触发，点非交易日/无报告日回退后提示永不可达）。
- 洞见卡时间主/次行分组展示（time+timeNote 右侧紧邻，消除 head 容器 space-between 三元素割裂）。

### 测试

- node:test 基线 259→271（rhythmEventWindow +6 / RhythmCard −2+5 / rhythmInsight 改1增1 / index −2+4）；`npx vue-tsc --noEmit` 0 错误；vitest 存量红零新增。

### 文档

- `src/modules/rhythm/AGENTS.md` v3 描述同步（单一版本/pickVersion/事件区/时间行）；O2 根因落档（生产外部 cron UTC-8 触发节奏三档，服务器侧修复，前端代码零改动）。

---

## [changer] 2026-09-22 — 节奏大师·事件前瞻主体化（展示侧）

**开发者**: 37588

### 新增

- 事件日历窗口放开：事件可展示至年度覆盖上限，不再截断在 5 个交易日。
- 事件区近窗平铺 + 更远折叠：近 5 个交易日（后端下发近窗末日日期）完整平铺，更远事件折叠为「更远事件（共 M 条）」可展开；后端越年返回空时近窗全部平铺兜底。

### 改进

- 日历面板适配密集日折叠占位：不渲染无内容占位行，当日溢出显示「另有 N 条」。

---

## [changer] 2026-09-21 — 节奏大师按时点自动展示 + 洞见卡显示生成时刻 + 事件日历放开 5 日限制

**开发者**: 37588

### 新增

- 三时点自动选中：进页/onShow 按上海时刻 `pickSlotByClock()` 自动选中对应 refresh_slot（<8:30→收盘基准、8:30-12:30→盘前、12:30-16:05→午间、≥16:05→收盘基准），无需手切三 tab；tab 保留，目标 slot 缺失按 SLOT_ORDER 就近回退。
- 洞见卡右上角时间改展示**节奏生成时刻**：`MM-DD · HH:MM`（日期取 targetDate、时分取所选版本 created_at 上海时区；createdAt 缺省/非法回退 slot 标签，兼容旧数据）。

### 改进

- 节奏卡事件日历标题"未来 5 交易日事件日历"→"未来事件日历"（配合 agent-py 展示窗放开为全量，事件提前展示）。

### 测试

- 新增 `pickSlotByClock` 时段边界用例（08:30/12:30/16:05 三界）与 loadVersions 接线断言、`toRhythmInsight` createdAt 时间显示 2 例；node:test 基线 252→256。

---

## [feat/home-insight-bar] 2026-09-19 — 个股详情「AI 资讯洞见」AI 分析消失修复 + 板块预判页布局精简

**开发者**: Aria

### 修复

- 个股详情「AI 资讯洞见」AI 分析（结论徽 + 研判依据关键词 + 风险提示关键词）整块消失：H5 未登录 → 401 → `aiAnalysis=null` → 模板 `aiAnalysis.analysisDate` 空访问抛渲染错误致 AI 区块中断。修复（`src/modules/favorites/pages/detail.vue`）：模板改 `aiAnalysis?.analysisDate` 空安全（2 处）；新增 `unwrapAnalysisPayload()`（剥 1–3 层 `{code,message,data}` 包装，避免拦截器泄漏的包装对象被误当分析数据）与 `hasAnalysisFields()` 字段校验；GET 解包后无字段（含 200+null 泄漏、401）→ 继续走 POST 触发生成；最终无数据置 `{}` 而非 `null`（只展示新闻、不再崩溃）；`refreshAiAnalysis` 同步接入解包/校验。

### 改进

- 板块预判页布局精简（`src/modules/market/pages/sector-loop.vue`）：去掉行内「大盘主因」来源 tag（主因身份由红描边体现，不再重复标注）；溯源事件标题由横排改纵向布局，长标题可读性更好；新增 `firstPrimaryIdx` 使「大盘溯源 · 主因板块」分组标题只渲染一次，并同步收紧「风口板块（长线）」标题逻辑。

---

## [master] 2026-09-19 — 板块溯源/预判三处修复（溯源雷同 / 去掉「待验证」/ 溯源小卡对齐洞见卡）

**开发者**: Aria

### 修复

- 修「所有板块详情里的溯源都显示同一句大盘结论」：`SectorInsightCard.traceStructured` 渲染判据改为**真正入链**（有角色徽 `relation` 或该板块驱动句 `driver`）。根因：`buildMarketLink` 在**未命中链节点时仍填 `chain.root.summary`**，而 2026-09-18 的链只覆盖 2 个板块 → 其余板块全部显示同一句大盘结论。未入链 → 回退该板块自己的溯源文本（无则整块不渲染）。
- 板块粒度不再显示「待验证」pill：`sectorPredictionToStructured` 只保留 `hit/miss`，`pending`（含"到期后仍在验证窗口内"）归一 `null`（CFB 头部 pill 消失；折叠态由 `met` 驱动，不受影响）。口径说明：验证窗口 = [到期日, 到期+3 交易日]，**到期 ≠ 出结论**。

### 改进

- 板块预判页（`sector-loop.vue`）行内**溯源小卡**样式对齐组件库 `InsightCard` 溯源块：冷雾蓝底 `#f4f8fe` + 描边 `#dce7f8` + `$r-md` 圆角 + `16rpx 20rpx` 内边距，key `$font-size-sm`/700/字距 2rpx/`#4a6fbf`，正文 `$font-size-sm`/`#5e6673`。只改溯源小卡样式；涨跌、来源 tag、预判概要 pill、依据详情入口与展开体全部保留。

### 测试

- `npx vue-tsc --noEmit` 0 错误；全量 `npx vitest run` 476 passed / 4 failed（4 条为无关存量红，零新增）。

---

## [master] 2026-09-19 — 「大盘归因链」更名「今日驱动板块」+ 卡片视觉改向洞见卡

**开发者**: Aria

### 改进

- 用户可见标题「大盘归因链」→「**今日驱动板块**」（内容主体是「哪些板块驱动大盘」）；组件名 `AttributionChainView` 与 API `attribution-chain` 保持不变。
- 卡片视觉改向洞见卡（`InsightCard`）：卡内改为「加粗彩色 key + 正文 + 渐变分隔线」行语言；去掉原「大盘根卡浅底块 + 每分支浅蓝驱动句块」的**重复底色块**（同重量色块导致看不出哪个板块是主因）。
- 大盘行与板块分支同构（key 行 + 归因结论另起一行）；key「大盘」比板块名显眼——**同取品牌蓝**，靠字号 `$font-size-md` 28rpx / 字重 700（板块名 `$font-size-sm` 24rpx / 600）；同行指数涨跌**右对齐**。
- 展开入口文案「溯源过程」→ 洞见卡同款「**依据详情**」；板块预判页四环行（`sector-loop.vue`）同步统一，**全站洞见类展开入口文案一致**。
- 逻辑与判别口径**零改动**（弱依据标记 / 未确认驱动原因过滤 / 只展示中台事件 / 3 段展开 / |pct| 降序 / 空态 全部保留）。

### 测试

- `AttributionChainView.mount.spec.ts` 文案断言同步（「溯源过程」→「依据详情」），其余断言零改动（`.acv-sec` / `.acv-driver` 类名保留）。
- `vue-tsc` 0 错误；定向 3 spec 56 passed；全量 vitest 476 passed / 4 failed（4 条为存量红，零新增）。

---

## [master] 2026-09-18 — 大盘归因链：隐藏「检索」来源新闻条 + 撤掉「看该板块预判 →」入口

**开发者**: Aria

### 改进

- 链上事件胶囊只展示「中台」（`source === 'warehouse'`）来源；`search`（板块定向检索补漏，多为行情综述/研报观点/栏目碎片）在链上隐藏。全被过滤时事件区不渲染（不占位），旧链无 `events` 行为不变。
- 撤掉每个链分支的「看该板块预判 →」入口（`.acv-forecast` 模板块 + `defineEmits(['select-sector'])` + 页面 `goSectorDetail` 一并删除），预判改由板块详情页/风口页进入；分支只留溯源侧（关系徽 + 板块名 + 驱动句 + 事件胶囊 + 「溯源过程 ▾」）。

### 测试

- `AttributionChainView.mount.spec.ts` 原 4 例预判入口用例替换为 1 例「不挂预判入口」+ 3 例「隐藏检索来源新闻条」；`EventRefChip.mount.spec.ts` 链视图用例由「渲染 2 条（中台+检索）」改为「只渲染中台 1 条」；`traceability.mount.spec.ts` 删除预判跳转用例（余 9 例）。
- `npx vue-tsc --noEmit` 0 错误；定向 3 spec 56 passed；全量 476 passed / 4 failed（4 条为存量红：`AnalyticsCardLayout` 1 + `insight-detail` 1 + `AlertContent` 2，零新增）。

---

## [master] 2026-09-18 — 板块原因链前端展示：触发/传导/结果三字段可展开，三处同源

**开发者**: Aria

### 新增

- 板块溯源原因链（后端 4 段 `trace.stages`）前端展示为 3 字段（触发/传导/结果，丢弃现象段、保源序），`toReasonStages` 单点映射三处消费：板块详情卡（InsightCard 顶层 `traceStages` prop）、大盘归因链分支（`sectorStages` prop + 「溯源过程 ▾」展开）、板块预判页四环行。
- `traceability.vue` 首屏拉一次 sector-insight 建 `sectorStageMap`（ts_code 与板块名双键抗命名漂移），失败静默不阻断。

### 测试

- AttributionChainView.mount.spec +4 例（无数据不出入口 / 展开 3 段 / 键三级降级 / 分支独立展开）；traceability.mount.spec 负向护栏改正向（首屏恰 1 次）+2 例。

---

## [master] 2026-09-18 — 市场洞见页：删除「今日影响大盘的主要板块」区块，能力并入大盘归因链

**开发者**: Aria

### 改进

- 与大盘归因链读同一份链、显示同一批板块的主因区块删除，三个能力全部有去向：「看该板块预判 →」迁至链分支（select-sector 事件）、「归因较弱」+「全部板块 ›」并入链尾 chain-foot 行、空态取消（链树已过滤未确认节点）。
- 页面少一次 sector-insight 接口往返；清掉 primary-sector-* 死代码与候选加载链路。

### 测试

- traceability.mount.spec 重写为 8 例（区块消失 / 不再请求 sector-insight / 跳转链路）；AttributionChainView.mount.spec +4 例（分支入口 / sector_std 权威名优先 / 空白回退原始名）。

---

## [master] 2026-09-18 — 「未确认驱动原因」否定词表扩表（与 agent-py 逐字对齐）

**开发者**: Aria

### 修复

- `isUnconfirmedAttribution` 正则扩为与 agent-py `_NEGATIVE_SUMMARY_MARKERS` 逐字对齐的 15 词（未检索到/未找到/未确认/无法判断/暂无…），修复「未检索到可解释当日行情的独立触发事件」类否定句被当成驱动原因出卡；刻意不收「不足/没有/未出现」防误伤肯定归因句（如「未出现单一独立公告；催化来自…」）。

### 测试

- AttributionChainView.mount.spec +27 例（20 否定 × true + 6 易误伤样本 × false + 1 端到端 mount），TDD 先红（14 failed）后绿（29 passed）。

---

## [master] 2026-09-18 — 市场洞见主因区块改「以链 children 为准出卡」+ 未确认过滤 + 板块名标签（R17）

**开发者**: Aria

### 改进

- 出卡口径改链优先：链 `children[]` 逐个出卡 + 补链外主因候选（链不全信息不丢），链上板块无候选时合成最小候选（`source='chain_only'`）；弱归因日与有数据日可区分（「链存在」门控 + 过滤后空态一行）。
- 板块名标签：InsightCard 新增可选 `titleTag` prop（标题上方中性描边小标），主因卡标题为溯源主句时仍可辨板块。
- 未确认驱动原因过滤：`isUnconfirmedAttribution` 单点口径（驱动句空白或命中否定词不展示，不看 events 综述），主因区块与归因链树同源生效。
- 类型加性：`SectorInsightSource` 导出（含 `chain_only`）。

### 测试

- traceability.mount.spec +3 例（未确认过滤只出 1 卡 / chain_only 仍出卡 / 全未确认空态）。

---

## [master] 2026-09-17 — 溯源弱依据提示（R16 前端呈现）+ 角色徽匹配升级 ts_code/sector_std（R14）

**开发者**: Aria

### 新增

- 弱归因日中性提示（不引入新色系）：链级「归因较弱」（`root.evidence_weak`）+ 板块级「依据较弱」/「无归因依据」（`extraction.weak`，文案单点 `extractionWeakLabel`），字段缺失/正常日零标记零变化。
- 类型加性：attributionChain.ts 增 `evidence_weak`/`attribution_status`/`extraction`/`ts_code`/`sector_std`（全可选，老数据零影响）。

### 修复

- R14 匹配优先级升级：`ts_code`（去 `.TI`）→ `sector_std` → `sector` → 归一化，修复链上复盘原文名与候选 THS 权威名不匹配导致角色徽/驱动句不显示。

### 测试

- traceability.mount.spec +5 例、EventRefChip.mount.spec +2 例；组件库 InsightCard 副本同步（改动块 diff 0 行差异）。

---

## [master] 2026-09-17 — 到期未触发（condition_met=false）口径复核 + CFB mount 用例

**开发者**: Aria

### 改进

- 复核确认 CFB 组件无需改动：折叠/过滤/「未命中」一律按「当期有无 `met === true`」收口，与 met 是 false 还是缺省无关——`false` 落库后仍是折叠态 + 「未命中」（需卡级 `verification=miss`），不会落空态文案。

### 测试

- ConditionalForecastBlock.mount.spec +1 例（`met:false` ×2 + `verification=miss` → 折叠入口 + 未命中 + 0 分支）。

---

## [master] 2026-09-17 — 市场洞见主因区块改造 + 链数据提升 + 链树事件胶囊（P3' Task 4.1/4.2）

**开发者**: Aria

### 新增

- 「主因板块 · 板块研判」→「今日影响大盘的主要板块」：区块门控改「链存在 && 有候选」，卡列表按链排序（自驱动优先 → |pct| 降序，未入链排末尾）。
- 链数据提升到页面：AttributionChainView 改受控 props（`chain`/`loading`/`mock`），移除组件内 fetch。
- 两轨分离：SectorInsightCard 新增 `traceOnly`（只渲染溯源侧，不渲染 CFB 预判子卡、标题不回退预判综述）。
- 链树事件胶囊：新建 EventRefChip（来源标记 中台/检索 + 摘要单行省略；URL 可点 emit select，跳转由 wrapper 执行），接入归因链分支与 InsightCard 溯源子卡。
- 板块名匹配：`normalizeSectorName`（与 app-api 同口径）+ `findChainChild`（精确 → 归一化，不做包含匹配防「半导体」误连「半导体材料」）。

### 测试

- 新建 traceability.mount.spec（5 例）+ EventRefChip.mount.spec（8 例），登记 vitest 白名单（node:test 基线不变）。

---

## [master] 2026-09-17 — CFB 折叠/过滤按 displayMode 收口（修复节奏洞见卡零分支）+ mount 三态护栏

**开发者**: Aria

### 修复

- 三态判定改造后 `displayMode` 不再驱动 UI → 节奏大师洞见卡（未传 display-mode）100% 折叠、核心分支默认不可见。修正：折叠/过滤/隐藏标注/「未命中」标签一律以 `displayMode === 'conclusion'` 收口，`full`（rhythm 等未传调用方）恢复全量分支直显。
- 空态文案还原：sentence 形态恢复「该期暂无细分情景」原文案。

### 测试

- 新建 ConditionalForecastBlock.mount.spec（5 例三态护栏，full 模式回归经反向变异实测可捕获）。

---

## [master] 2026-09-17 — CFB 折叠态判定修正（按已成立分支判，不再依赖降级模式）+ 未命中标签去重

**开发者**: Aria

### 修复

- 后端按决策 D1 只写 `condition_met=true` 不写 false → 旧口径 `hasMetData` 为假降级 `full`，折叠态在真实数据下不可达。修正：折叠判定改「当期无 `met===true` 且有条件分支」，未触发档收为一行入口「查看条件化预判 ▾」（本地展开铺开该档全部分支，切期段归零）。
- 已触发只渲染已成立分支 + 末尾「另有 N 条条件未成立」；折叠态 `miss` 抑制头部同义 pill，只留入口行「未命中」。

---

## [master] 2026-09-17 — 洞见卡未触发折叠态 + 未命中标签 + 隐藏分支标注 + 主因卡预判入口

**开发者**: Aria

### 新增

- CFB 未触发折叠态：当前档无 `met===true`、conclusion 生效且 tags 形态 → 分支区收为一行入口「查看条件化预判 ▾/收起条件化预判 ▴」；展开后铺开该档全部分支。
- 折叠态卡级 `verification === 'miss'` → 入口旁中性灰「未命中」；已触发保留「条件成立」徽不折叠。
- 隐藏分支纯标注：「另有 N 条条件未成立」（不可点开）。
- 市场洞见主因卡后加「看该板块预判 →」入口（跳板块详情 `?name=`，溯源/预判两轨分离不变）。

---

## [master] 2026-09-16 — 洞见卡结论模式（只显示已验证结论）落地

**开发者**: Aria

### 新增

- CFB 新增 `displayMode: 'full' | 'conclusion'`（默认 full 向后兼容）：结论模式只渲染 `met === true` 分支；`resolveDisplayMode` 降级口径——整块无布尔 met（后端未回填）自动降级 full 防全空态。
- 纯函数 `selectVisibleConditions`/`hasMetData`/`resolveDisplayMode`（+8 条单测）。
- InsightCard：溯源「依据详情」展开入口 + `traceStructured.stages` 预留 + displayMode 透传；板块粒度（sector-detail/sector-loop/traceability）接入 conclusion。

### 修复

- CFB 回灌 positionAction 仓位动作徽标至组件库 + 单档守卫（`horizonSegments.length > 1` + `activeHorizon` watchEffect）使既有红测转绿，node:test 基线 237→246。

---

## [master] 2026-09-16 — condition_met 两段判定：条件点亮中间态不再误标「已验证」

**开发者**: Aria

### 修复

- 后端两段判定第①段只写 `condition_met=true` 不写 `result`，旧口径「entry 存在即 verified」把中间态误显「已验证 + 实际 --」。`predictionHistory.ts` 新增 `condition_met` 中间态分支（ConditionStage），组件显示「条件已成立 · 待验证」（pending 色），「实际 X」仅在 verified 渲染。

### 测试

- predictionHistory.spec +2 例（中间态 / 到期后转 verified）；新建 PredictionVerification.spec（3 例）登记 vitest 白名单；node:test 基线 246→248。

---

## [changer] 2026-09-18 — 节奏大师事件可见性与展示一致性修复

**开发者**: 37588

### 修复

- 事件日历空态不再断言与事实相反的"今日无事件"，改为严格三态（有事件 / 数据源未接入 / 暂无已登记事件，互斥且按优先级判定）。
- 仓位文案的多处展示统一走同一个格式化入口，消除同屏两种格式（日历格、首页节奏条、洞见卡标题此前各写一份）。
- 日历面板事件模式的标题与空态文案与新增的交割日数据对齐，不再自称仅含"宏观事件"。

### 新增

- 情绪周期补全启动与主升两态（对齐后端五态，此前永不渲染），并补齐主升阶段的标签底色。
- 事件锚点块标题改为"下一事件"，且仅对高级事件显示"重大"强度标签。

### 重构

- 移除事件分支中从未接线的状态字段；登记废止的遗留类型槽；事件日历槽类型收紧为后端实际下发的四个字段，消除类型与线上数据不符。

### 改进

- 同步 node:test 用例基线计数。

## [feat/fear-greed-node] 2026-09-12 — 恐贪指数页面 UI 优化（历史图/洞见卡/投资建议配色）

**开发者**: Aria

### 改进
- `modules/fear-greed/pages/index.vue`：历史走势图移除冰点/沸点标记点及对应图例，替换为 20/80 分割线图例项；20/80 分割线加粗（透明度 0.15→0.4、线宽 0.6→1.0）并添加数值标注。
- `modules/fear-greed/pages/index.vue`：InsightCard 去掉「预判」行（与冰点反弹统计描述文字重复），保留「情绪洞见 + 溯源」；冰点反弹统计加卡片框（浅灰背景 + 边框）。
- `modules/fear-greed/pages/index.vue`：冰点反弹统计背景改中性透明，冰点次数/反弹概率改中性墨色，平均反弹幅度按增红减绿规则着色。
- `modules/fear-greed/pages/index.vue`：投资建议模块整体改中性色（仓位条、配置方向标签、操作要点圆点、弹窗标题），仅保留分档徽章（冰点/寒冷/常温/温热/沸点）原始配色。

---

## [master] 2026-09-10 — 首页卡片微调 + 组件库版本号对齐 0.1.3

**开发者**: Aria

### 改进
- `modules/favorites/components/AlertContent.vue`：自选股洞察列表行数 6 → 4（`CAPTURE_ROW_COUNT`），与个股情报 4 行对齐，卡片整体收窄变矮。
- `modules/favorites/components/AlertContent.vue`：个股情报侧「全部/利好/利空」切换整体收窄（`.intel-tabs` scale 0.85 → 0.75，右对齐缩放），不挤压模块标题。
- `modules/home/components/MorningContent.vue`：节奏大师副标题「近 3 个交易日 · 收盘基准」→「近 3 日 · 收盘基准」，精简文案。
- `modules/user/pages/profile.vue`：「关于洞见」弹窗版本号 v0.1.2 → v0.1.3，与 `src/manifest.json`（versionName 0.1.3 / versionCode 103）对齐。

---

## [changer] 2026-09-04 — 节奏大师预判结论结构化 + 日历改 iOS 样式（含周末）

**开发者**: 37588

### 新增
- `shared/api/modules/agent.ts`：`RhythmBranch` 契约新增 `position_action`（direction=add/reduce/hold + change 成数 + band）、`anchor`（metric/threshold/direction）、`touch_strength`；新增 `RhythmPositionAction`/`RhythmAnchor` 接口（均可选，向后兼容）
- `shared/components/ConditionalForecastBlock.vue`：`StructuredCondition` 补 `positionAction`/`anchor`，渲染结构化仓位动作徽标（加仓/减仓/观望 + 成数）与验证锚点 chip
- `modules/rhythm/utils/rhythmInsight.ts`：`RhythmInsightCondition` 补 `direction`/`positionAction`/`anchor`；`toCondition` 透传后端 `position_action`/`anchor`

### 改进
- `modules/rhythm/components/RhythmCalendarPanel.vue`：展开态从"60 交易日自然周网格"改为 **iOS 日历样式**（按月铺满全部自然日含周末/节假日，可翻页上月/下月/今天，标题"YYYY年M月"）；周末/节假日格 `level=null` 灰格如实展示但仍可选中查看该日 macro 事件；折叠态近 7 交易日紧凑条保持交易日数据源（周末不混入）；`selectedEvents` 对周末格回退到自然日源查找事件
- `shared/api/modules/agent.ts`：`getRhythmMasterCalendar(days, naturalDays)` 支持 `naturalDays` 参数（展开态走自然日模式、折叠态走交易日模式，两数据源独立）

### 文档
- `modules/rhythm/AGENTS.md`：补充 RhythmBranch v2 预判分支契约与日历面板双数据源说明

---

## [master] 2026-09-03 — 预判句关键词化（scenario_keywords 生成链路 + 若·则展示）

**开发者**: Aria

### 新增字段链路
- `shared/api/modules/agent.ts`：`SectorInsightCondition` 补 `scenario_keywords`（2026-09-03 起新数据携带）
- `shared/utils/sectorInsight.ts` / `conditionalForecast.ts`：结构化映射透传 `scenario_keywords`；对冲拆分分支置空（对齐 label/keywords 清理）
- `modules/analytics/utils/marketTraceReview.ts`：`PredictionConditionPresentation` 补 `keywords`/`scenario_keywords` 并透传（大盘记录，sentence 模式暂未消费）

### UI（ConditionalForecastBlock，与组件库同步）
- 每支条件默认两行：行1 `方向徽 + 路径名`（右侧纯文字"详情 ▾"右对齐）；行2 `若[触发条件关键词] 则[预判标签]`——预判标签优先 LLM `scenario_keywords`，旧记录回退从 scenario 提取幅度段
- 点行1"详情"→ 行3 展开完整预判句（浅块、幅度灰），再点收起；命中态右上角"条件成立"徽时行1让出右侧空间
- 兜底：sentence 模式 / 无 label / 无预判标签 → 整句原文直显不失真

## [master] 2026-09-03 — 风口榜排序统一为"上榜次数 → 持续时间"

**开发者**: Aria

### 改进
- `modules/market/pages/leaders.vue`：长线/短线两档榜单排序统一为**先按上榜次数降序**（长线=近120日 `frequency`、短线=`freq20`）**再按该档持续时间降序**（长线 `long_term_days` / 短线 `short_term_days`）；此前长线按持续天数优先、短线次级按热度，与"先上榜次数"诉求相反

---

## [feat/fear-greed-node] 2026-09-03 — 恐贪建议引擎修复：操作要点恒 3 条去重 + 温热警示文案防自相矛盾

**开发者**: 林晓研

### 修复
- `utils/fgAdvice.ts` `buildActions`：修复要点数量不恒 3 条与去重失效——原逻辑检查的原始命中文案均不含"仓位"子串导致 `hitHasPosCtrl` 恒 false，纪律条恒追加，且零命中时拼出仅 2 条、寒冷档两条均以"控制仓位"开头语义重复。现改为：档位前缀 + 指标命中整体去重后不足 3 条时，用通用要点池（严格执行止损纪律 / 关注量能与换手变化 / 等待方向明朗再出手）按序补足，**任何输入恒返回恰好 3 条全文互不重复**的操作要点
- `utils/fgAdvice.ts` `buildSectorTags`：温热档警示文案按来源参数化——净流出榜无高位股、回退当日涨幅榜补位时，reason 由"高位资金流出"改为"当日涨幅已高、偏离成本区，追高风险大"，不再与"主力净流入"同现自相矛盾
- `utils/fgAdvice.ts` `tagOf`：净额措辞按符号区分——负净额输出"主力净流出 N亿"（绝对值）、正净额"主力净流入 N亿"，杜绝"主力净流入 -9亿"式表述
- 清理：删除未引用的 `DECENT` 常量及 `buildAdvice` 内 `tagNames` 自赋值死代码段

### 测试
- `utils/fgAdvice.spec.ts` 新增用例：零命中（常温 50 / 寒冷 30 / 沸点 90）恒 3 条且无重复全文；≥2 命中仍恒 3 条；温热档净流出警示用"净流出 + 绝对金额"措辞；温热档回退涨幅榜警示不与净流入冲突
- `vitest` 全绿（10 passed）；`vue-tsc --noEmit` 0 错误

---

## [feat/fear-greed-node] 2026-09-03 — 恐贪「投资建议」动态化：配置方向接真实板块行情 + 建议引擎

**开发者**: 林晓研

### 新增
- `utils/fgAdvice.ts` 建议引擎（纯函数 + vitest）：按"温度档 × 9 指标结构 × 当日板块榜"生成 配置方向(3)/操作要点(3)/advice/AI 洞见"今日主因"
- 配置方向板块来自当日真实净流入榜（恐惧期选逆势流入、过热期警示高位流出），行情不可用自动回退静态档位

### 改进
- 恐贪页建议卡由静态 ZONES 改数据驱动渲染；AI 洞见句首补当日主导因子

---

## [feat/fear-greed-node] 2026-09-03 — 恐贪历史走势图：冰点日改绿点 + 新增沸点日红点与图例

**开发者**: 林晓研

### 改进
- `src/modules/fear-greed/pages/index.vue` 历史走势图：冰点日（恐贪<20，超卖机会区）圆点由红改**绿**（#00C853，A股习惯绿=低吸机会）；新增**沸点日**（恐贪>=80，超买风险区）**红**点（#FF3B30）标记
- 图例区新增"沸点日"条目（红点，样式 `fg-chart__legend-dot--hot`），**常显**作为图例说明；出现 >=80 数据时图中自动标红点（标记为数据驱动，图例为常显）；"冰点日"图例保持原有条件显示
- 同时将图表曲线 / 5/20/60 均线 / 冰点反弹统计的数据源由「DB `historySnapshots` 日均值优先、回退 `history.scores`」统一为仅用 `history.scores`（calculator 日级序列，覆盖近 3 个月）——因 `historySnapshots` 为日内粒度、DB 仅当天数据时图表曾只显示当日；`historySnapshots` 字段保留给其他日内消费方，不再被本页图表引用

---

## [master] 2026-09-03 — 板块洞见卡标题改用 LLM 一句话研判（去板块名+涨跌幅）

**开发者**: Aria

### 改进
- `shared/components/SectorInsightCard.vue`：洞见卡"一句话"标题不再用"板块名+涨跌幅"（行情由页面统计卡展示，洞见标题应与大盘溯源"现象一句话"同构取 LLM 生成句）：
  - 优先 `prediction.attribution_summary`（板块预判综述一句话，agent 30~40 字产出，app-api 已透传）；
  - 回退 `trace.summary`（仅溯源无预判时标题即溯源主句，溯源行不再重复展示）；
  - 回退首档基准走势生成"短/中/长期预计 {label}"；
  - 兜底板块名
- 增加合规占位句守卫：`attribution_summary` 为"（点位表述已按合规要求移除）"（红线下架整句替换、无研判信息）时跳过，走后续回退
- `shared/api/modules/agent.ts`：`SectorInsightPrediction` 补可选 `attribution_summary`

## [master] 2026-09-03 — 板块详情洞见卡空壳修复（无溯源/预判不再只渲染行情标题）

**开发者**: Aria

### 修复
- `shared/components/SectorInsightCard.vue`：候选命中但既无溯源结论、也无预判分支（今日未产预判的风口板块）时，此前只渲染"板块名+涨跌幅"标题的空壳洞见卡 → 改为展示"暂无板块研判 · 该板块今日无溯源/预判记录"占位，避免把行情误当洞察内容

## [master] 2026-09-03 — 预判卡情景行换行优化（灰幅度段与黑字粘连）

**开发者**: Aria

### 改进
- `shared/components/ConditionalForecastBlock.vue`：情景正文由 flex-chip 拆分改**整句内联文本流**——灰色幅度段（+3%~+5% 等）不再以独立 chip 强拆导致前后黑字频繁孤立换行；幅度段首尾插入零宽连字符 U+2060 与前后文字粘连，行内自然换行
- 幅度识别正则补 `±`（如 `波幅小于±1%` 此前只灰化 `1%`、`±` 残留黑色）

## [master] 2026-09-03 — 预测历史页只显示大盘 + 板块预判 label 展示链路就绪

**开发者**: Aria

### 改进
- `modules/analytics/pages/prediction-history.vue`（大盘溯源预测历史 B2.1）：调用 `predictionApi.list` 显式传 `source_type: 'market_trace'`——板块预判记录（sector_prediction）不再混入大盘历史页（板块预判在板块四环聚合页查看）
- `shared/api/modules/prediction.ts`：`list` 参数补可选 `source_type`（market_trace | sector_prediction），与后端 `/api/predictions` 白名单过滤对齐

### 备注
- 板块四环预判卡 label/互斥路径展示所需字段已由后端 sector-insight 透传（app-api d34ee17），前端类型/映射此前已就绪

## [master] 2026-09-03 — 洞见卡去金重构同步：溯源/预判同构双子卡 + label 字段链路

**开发者**: Aria

### 改进
- 镜像同步组件库洞见卡重构：`shared/components/InsightCard.vue`、`ConditionalForecastBlock.vue`（同构双子卡、互斥路径“或”分隔、命中“条件成立”徽、label 缺失回退长句）

### 字段链路
- `shared/api/modules/agent.ts`：`SectorInsight`/`MarketTrace` 的 Horizon/Condition 类型补可选 `label?: string` 注解
- `shared/utils/sectorInsight.ts`：`sectorPredictionToStructured` 透传 `horizons[].label` 与 `conditions[].label`（旧数据缺省回退）
- `shared/utils/conditionalForecast.ts`：对冲分支对象清理时 label 一并置 `undefined`，防主支 label 泄漏
- `modules/analytics/utils/marketTraceReview.ts` + `MarketTracePrediction.vue`：大盘预判映射透传 label

### 测试
- `vue-tsc --noEmit` 零错误

## \[changer] 2026-09-03 — 节奏大师详情页内嵌可折叠双模式日历面板 + 洞见摘要卡

**开发者**: 37588

### 新增
- 节奏详情页 `rhythm/pages/index.vue`：移除独立日历页与顶部 7 日条，改为内嵌可折叠双模式日历面板 `RhythmCalendarPanel.vue`（折叠 7 日条 / 展开 60 日网格，仓位/事件双模式切换，点击选日联动三时点版本）
- 新增节奏洞见摘要卡：`utils/rhythmInsight.ts` 将 `rhythm_card` 映射为统一 `InsightCard` 结构（level/建议仓位/title/trace/分支 structured），详情页顶部展示
- `agent.ts`：`RhythmCalendarDay` 补可选 `events`（macro 事件子集，后端每行恒下发，无事件为空数组）

### 修复
- `RhythmCalendarPanel.vue`：网格按周一锚点断行（长假跨周不并入同一视觉行）；事件角标仅在当日有 macro 事件时渲染（无事件日无灰点）
- `ConditionalForecastBlock.vue`：单段（只有一个 horizon）隐藏 Tab 栏并正确初始化唯一档

### 重构
- `RhythmCard.vue`：洞见卡承载后去掉重复内容（仓位文本/分支明细），卡片瘦身去重

### 文档
- `modules/rhythm/AGENTS.md`：新增日历面板/洞见卡/去重清单说明

---

## [master] 2026-08-31 — 登录页恢复「手机号验证码登录」入口（阿里云短信认证）

**开发者**: Aria

### 新增
- `login.vue`：登录方式增加「手机号验证码登录」入口按钮（`phone-line` 图标）；新增手机号表单（phone + smsCode，`handleSendSms`/`handlePhoneLogin`，手机号格式校验 `^1[3-9]\d{9}$`，60s 倒计时），与邮箱表单共享 `smsCode`/`countdown`
- `user.ts` store：新增 `smsLogin(phone, code)`（复用 `authApi.smsLogin`，存 token/userInfo 后 `fetchUserInfo`）并导出

### 说明
- 仅 App 端（aistock-app-frontend）；Web 端登录方式不变。`vue-tsc --noEmit` 通过

---

## [master] 2026-08-31 — 洞见卡标签统一 + VIP 弹窗/会员页优化 + 登录验证码可读性修复

**开发者**: Aria

### 修复
- `AiEventReport.vue` + `insight-detail.vue` + `insight-detail-move.vue`：移除三处自定义洞见标签（动因/展望、依据/展望、依据/跟踪），统一使用 InsightCard 默认「溯源/预判」，与全局洞见卡契约一致
- `login.vue` + `account-security.vue`：验证码按钮禁用态整体 opacity 导致白字变浅灰看不清，改为取消整体透明度、背景手动淡化 + 文字固定纯白
- `MarketInsightCard.vue`：通过 `:deep()` 覆盖子组件 section padding 为 0，并移除"溯源"外层白卡包装，使现象/溯源/预判卡外边界与洞见卡对齐（消除卡中卡）

### 改进
- `vip.vue`：会员身份卡由纵向居中改为横向布局——皇冠标识左对齐（渐变金色圆底），权益勾选标识加浅绿圆底，提升页面质感
- `agent-report.vue` + `ConfirmModal.vue`：非会员引导开通弹窗统一为 ConfirmModal（560rpx + 等宽 secondary/primary 双按钮）；ConfirmModal 新增 `maskClosable` prop 透传（VIP 弹窗点遮罩不可关闭）

---

## [junliang] 2026-08-30 — 涨停雷达并入 stock-trace：洞察列表统一 movements

**开发者**: Aria

### 变更
- 涨停雷达事件并入 stock-trace 链路后，自选股洞察卡片/列表统一只消费 `stockTraceApi.list`（movements）：
  - `AlertContent.vue`（首页特别提醒）：移除并行拉取 `watchlistInsightApi.getInsights()` 与 `fromInsight`，`goTrace` 统一跳 `insight-detail-move`。
  - `pages/insight.vue`（自选股洞察列表）：移除 `limit_up_radar` 卡片渲染与 insight-detail 跳转，统一 price 展示。
- `insight-detail.vue`（涨停雷达详情）停用为入口，文件保留兼容历史链接；watchlist_insight_events 存量保留在库、不再展示。

---

## [junliang] 2026-08-28 — 修复异动详情页渲染崩溃（suggestedActions 残留引用）

**开发者**: Aria

### 修复
- `src/modules/favorites/pages/insight-detail-move.vue`：洞见卡 computed 中 `forecast` 引用已删除的 `suggestedActions`（2026-08-25 移除"建议跟踪"时漏删）→ `ReferenceError` 导致详情页渲染崩溃白屏。修复为 `forecast` 恒为空（与移除建议跟踪的决策一致），并同步注释

## [changer] 2026-08-30 — 节奏大师语义修正 + 日历热力图总览（design-debate）

**开发者**: changer-collab

### 新增
- 节奏日历热力图总览页 `pages/calendar.vue`：近 60 交易日网格（7 列按周），独立五档色板 + 图例，灰格=无报告/沿用前值，点格跳详情（带 date），H5 直开兜底
- `agentApi.getRhythmMasterCalendar(days)` API（契约 #7）

### 修复
- `RhythmCard.vue` 分支语义：拆分"触发条件 / 目标参考区间"标签、点位来源脚注、`conflict=true` 隐藏仓位建议（G2 背离纪律）、空区间"结果待公布"占位
- 详情页返回按钮 H5 直接 URL 打开时 `reLaunch` 回首页兜底
- `vite.config.ts` 新增 `/api/agent/trading-calendar` 显式代理规则（修复本地 H5 节奏大师 fallbackDate 500）

### 文档
- `src/modules/rhythm/AGENTS.md` 更新（日历页/接口/分支语义/契约 #7）

---

## [master] 2026-08-28 — 洞见卡片体系统一：横幅卡配色 + 板块洞见蓝卡 + 修复市场洞见预判

**开发者**: Aria

### 新增
- 全局 SCSS mixin `insight-banner`（洞见 key+text 卡片化：顶部小字关键词 + 底部正文，底色由 `--banner-bg` 指定）与 `insight-line`（左 key 右 text 统一排版），一处调整全站生效
- 趋势洞见独立紫色 token（`$insight-trend` 系列）与 `InsightCard`/`InsightTag` 的 `trend` 类型，与市场蓝脱色区隔

### 改进
- 洞见 key+text 全部升级为彩色横幅卡（同「归因结论」样式）：溯源=实底蓝、预判=浅金柔底（`$gold-soft-bg` #fff4de + 深金字 + 细描边）、优势=绿、风险=红；覆盖 `InsightCard`、个股综合决策（重点/机会/风险）、板块洞见等
- 板块洞见：持续原因/传递方向/传递判断 合入**同一蓝色卡片**（分隔线分开、行距优化），风险提示独立红色横幅；AI 分析卡上移至板块 K 线上方
- 全站接入统一洞见卡片（事件页/情报页/异动页/业绩洞见/趋势详情），溯源/预判 与 lines（优势/风险/建议）字段契约稳定
- 洞见解 line 统一排版抽离（key=22rpx/600/$primary，text=26rpx/$ink-soft/400），个股详情与板块页同步生效

### 修复
- 市场洞见页预判恒显示"暂无预判"：预测记录改为按**报告真实日期**关联（后端 review 查询会回退返回最近可用报告），回退场景也能命中预测；日期标签同步显示真实报告日期
- `InsightCard` 的 `trace`/`forecast` 声明为可选，修复 report-detail 传 `lines` 时的类型报错

### 文档
- AGENTS / README / LLM prompt 改造建议（字段契约、横幅卡语义色、板块洞见关键词）同步

---

## [changer] 2026-08-28 — 市场洞见展开详情渲染修复

---

## \[changer] 2026-09-03 — 午间报「午后前瞻 → 机会/风险对位」（schema 2.1）

**开发者**: 37588

### 新增

- 早点听午间报卡「午后前瞻」由长段落改为**机会提示/风险提示左右双栏**（`briefing/index.vue`）：机会 = `午后前瞻.opportunities`（4-5 个 ≤8 字 pill，蓝），风险 = `display_report.risks`（短词 pill，红）；LLM 无明确机会（空数组）时卡保留、仅渲染风险栏全宽；opportunities 与 risks 双空整卡隐藏；老数据（无 opportunities 键）回退段落流 + 底部独立风险卡

### 改进

- `shared/utils/middayReport.ts`：`MiddaySection.opportunities?` 可选字段；`normalizeSections` 保留条件放宽（opportunities 键存在即对位，空数组兼容）；`normalizeKeywords` 防御归一（trim/去空/最多 5 个/每项 ≤8 字截断）；risks 不做内容截断（老数据长句原样保留）

- `shared/api/modules/agent.ts`：`MiddayReportRecord.content.display_report` 补可选 `sections[{ title?, conclusion?, opportunities? }]`

### 测试

- 新增 `shared/utils/middayReport.spec.ts`：新结构保留 / 空 opportunities 兼容 / 防御归一 / 老数据兼容（opportunities undefined）/ risks 不截断

- `pages-sub-app/briefing/index.spec.ts`：追加双栏对位 / displaySections 过滤 / 空机会守卫 source 断言

- `vue-tsc --noEmit` 零错误

### 文档
- 根 `AGENTS.md`：分包表「早点听」行与 §6.2 `agent.ts` 行补充 schema 2.1 对位契约（`content.display_report.sections[].opportunities` 可选）

## [changer] 2026-09-03 — App 更新「已是最新」假阳真机排障与修复 + 0.1.3 发布

**开发者**: NanyuDeer

### 修复
- **正式包读版本号 = 0 假阳根因（多轮排障收敛）**：`plus.android` 反射读 `getPackageInfo` 在正式包返回 null（flags=0/matchAll/getAttribute/longVersionCode 均不可靠），且 `importClass` 取 `PACKAGE_MATCH_ALL` 返回 null 被误判成功 → **弃用原生反射**，改官方 `plus.runtime.version` 读 versionName + `compareVersion` 逐段字符串比较（`getCurrentVersionName`/`parseVersion`/`compareVersion`）；`checkAppUpdate` 由 versionCode 数值比较改为 versionName 比较，`isNeverUpdate` 存储 key 仍用 `info.versionCode`
- **version.json 缓存命中旧版本号**：`fetchLatestVersion` 请求追加 `?t=${Date.now()}` cache-busting（带 Etag/Last-Modified 的 version.json 会命中 HTTP/App 缓存旧 versionCode 导致「已最新」）
- 真机验证通过后移除全部诊断代码：`updateDiag` 快照、profile「版本检测诊断」弹窗、`[appUpdate-diag]` console 日志

### 发布
- `src/manifest.json`：versionName 0.1.2 → 0.1.3、versionCode 102 → 103（供正式打包）；配套 `aistock-frontend public/download/version.json` 0.1.3/103（fileSize 待打包后修正）
- 语义说明：版本比较改用 versionName 字符串；线上 version.json 的 versionName 需与 App 打包 versionName 保持一致

## [changer] 2026-09-02 — 板块四环与条件化预判块（sector-loop + ConditionalForecastBlock 全粒度共用）

**开发者**: NanyuDeer

### 新增
- `src/modules/market/pages/sector-loop.vue` 板块四环页（SubPageCard 白卡容器；大盘归因链「上证 涨/跌 → 主因板块（±x%）」；行=板块名+来源 tag(风口/大盘主因/风口·主因)+溯源短句+当日行情+预判概要；空态「收盘后数据更全」）；`pages.json` 注册；leaders.vue 加「板块预判 · 今日 ›」入口；traceability.vue MarketInsightCard 后加「主因板块 · 板块研判」区块
- `src/shared/components/ConditionalForecastBlock.vue`（新，同步组件库）：从 InsightCard structured 抽取的通用条件化预判块——期段 Tab + 每期基准方向/置信/剩余时长 + 互斥分支 + met 触发点亮/置灰 + 验证 pill + 验证锚点 chip（anchor.threshold/metric 透传）；凡有条件化预判的粒度（大盘/板块/个股）一律渲染
- `src/shared/components/SectorInsightCard.vue`（新）：板块洞见卡 wrapper（candidate 命中渲染 InsightCard，null 严格占位 D4）
- `src/shared/api/modules/agent.ts`：`agentApi.getSectorInsight(date)` + SectorInsight 类型族（direction/confidence 窄联合）；InsightCard 新增 `structured` prop + `tag-text` 覆盖（文本形态零破坏兼容）
- `src/shared/utils/sectorInsight.ts`（新）：`sectorPredictionToStructured`（单一映射源）/`findSectorCandidate`（code/.TI/name）/`todayDateStr`
- `src/shared/utils/conditionalForecast.ts`（新）：`expandConditionalBranches`——scenario 内嵌“；若X则Y”情形拆为独立条件条目（方向/锚点随主卡置空）
- sector-detail.vue AI 分析卡洞见化回退 + 板块洞见卡嵌入（最近交易日匹配 candidate，位于 AI 分析后、K线前）

### 改进
- 条件化预判条件行双模式：`conditionDisplay='tags'`（默认，有 keywords 显示标签流、无则长句兜底）/ `'sentence'`（强制原文，大盘详细报告用）；`keywords?: string[]` 透传（板块洞见卡/四环列表标签化）
- 板块四环列表主因置顶分组（review_primary/both 红强调 + “大盘溯源·主因板块”标题）+ 行内预判详情区复用共享预判块
- 日期回看由横向胶囊 →「‹ 日期 › 步进 + 浮层列表（20 交易日一键回今天）」→ 下拉面板，最终默认显示前前交易日（今日/昨日数据常未完成）
- 大盘条件化预判按期段分组分支卡（MarketTracePrediction 嵌入 ConditionalForecastBlock）；对冲分支方向取主条件反向（主 bullish→bearish）
- 弱溯源还原原文为溯源横幅样式展示；无明确触发时精简为「当日无单一明确触发事件（溯源证据不足）」

### 修复
- H5 dev 板块四环「加载失败」：`vite.config.ts` 补 `/api/agent/sector-insight` 代理 → Node app-api（此前落入 Python 兜底 404）

### 文档
- modules/market/AGENTS.md、modules/analytics/AGENTS.md、根 AGENTS.md §7 组件表同步（InsightCard 升级 + SectorInsightCard 新增）

## [changer] 2026-08-31 — 账号安全页补全手机号关联

**开发者**: NanyuDeer

### 新增/改进
- `src/modules/user/pages/account-security.vue`：当前绑定新增「手机号」状态行（脱敏 138\*\*\*\*0000）；新增「绑定手机号」入口；绑定表单三模式（phone/email/wechat）——绑定手机号/邮箱输入新身份，绑定微信改用**当前账户已绑定身份证明归属**（邮箱优先、手机号次之，只读展示脱敏身份）；说明文案更新为三者互绑 + 冲突自动合并
- `src/shared/api/modules/auth.ts`：`sendSmsCode` 新增可选 `scenario`（bind → 100004 模板）；新增 `bindWechatByPhone`（手机号账户绑定微信）
- 配套后端（aistock-app-api）：`/api/auth/bind/wechat` 泛化支持 `email|phone` 双身份证明（手机号账户可绑微信）；删除 SmsAuthController.bindWechat 重复实现

## [changer] 2026-09-02 — 节奏大师页通用子页化 + 顶部日期条 + 首页近5日摘要卡

**开发者**: changer-collab

### 改进

- 节奏详情页 `rhythm/pages/index.vue` 与日历页 `pages/calendar.vue` 由自绘 nav + `.page{height:100%}` 迁移到通用子页容器 `SubPageCard2`（fixed 布局 + 原生滚动 + 白底导航），根治 H5 固定 9:16 视口下页面"翻不动"；底部随容器恢复全局 AI 对话栏 GlobalChatBar（报告|AI 对话胶囊|自选 + 免责声明）

- 节奏详情页内容区顶部新增**近 7 交易日紧凑日期条**（收盘基准档位色 + 短码 + 建议仓位文本，点格切换目标日并重拉三时点版本）；右上 header-right 新增"日历"入口（此前 60 日总览页无任何入口）

- 首页节奏大师卡由"仅最近 1 天摘要"改为**近 5 交易日摘要行**（MM-DD + 档位色 chip + 建议仓位，点行进该日详情），一次 `getRhythmMasterCalendar(5)` 取数，不再逐日 `getRhythmMaster`（避免放大首页 onShow 刷新成本）

- `agent.ts`：新增 `RhythmCalendarDay`/`RhythmPositionBand`/`RhythmCalendarResponse` 类型，`getRhythmMasterCalendar` 类型化（含 `position_band`）

- 修复 `chat/event/components/EventHeadlineCard.vue` `sourceInfo: () => undefined` 冗余默认值导致的 TS2322（基线遗留，挡 vue-tsc）

### 测试

- `MorningContent.spec.ts`：节奏卡近 5 日摘要相关用例更新（getRhythmMasterCalendar / goRhythmDate / 失败兜底 / onShow 接入）；`rhythm/pages/index.spec.ts`、`RhythmCard.spec.ts` 保持通过；`vue-tsc --noEmit` 零错误

### 文档

- `src/modules/rhythm/AGENTS.md`：页面容器变更、顶部日期条、首页近 5 日摘要、`position_band` 契约

## \[changer] 2026-09-02 — 节奏大师下一重大事件锚点 + 洞察详情引用修复

**开发者**: changer-collab

### 新增

- `RhythmCard` 事件日历区块新增「下一重大事件」锚点条：渲染 `rhythm_card.next_event_anchor`（首条 high 事件 + 距运行日 N 天），`v-if` 控制无锚点整块不渲染（`components/RhythmCard.vue`）

- `RhythmCard` 类型加可选字段 `next_event_anchor?: { title, event_date, days_until, note } | null`（旧报告零破坏）（`shared/api/modules/agent.ts`）

### 修复

- `insight-detail-move.vue`：删除残留 `suggestedActions` 引用（建议跟踪 2026-08-25 已移除，定义删除时漏删引用），修复 TS2304

### 测试

- `RhythmCard.spec.ts`：P1 锚点渲染源码断言（next\_event\_anchor / v-if / 下一重大事件 / rc-anchor）

### 文档

- `src/modules/rhythm/AGENTS.md`：渲染契约表追加 next\_event\_anchor 字段行

## \[master] 2026-09-01 — 条件化预判改造前端（Spec A，三端全量收尾）

**开发者**: Aria

### 新增

- `src/shared/api/modules/agent.ts` + `prediction.ts`：新增 `MarketTracePredictionAnchor`/`MarketTracePredictionCondition`/`PredictionCondition`/`PredictionConditionAnchor`；`MarketTracePrediction` 增加可选 `conditions`，`PredictionVerificationEntry` 扩展 `condition_index/condition_met/threshold/target_type`

- `marketTraceReview.ts`：`PredictionPresentation` 增加 `conditions`，`toPredictionPresentation` 映射后端 conditions

- `predictionHistory.ts`：新增 `ConditionStage` 与 `conditionStage(record, index)` 按 `c{i}` key 读取条件验证（独立于 horizon）

- `MarketTracePrediction.vue`：新增条件化预判块（condition+scenario+anchor 芯片），2.0 旧记录 conditions 空不渲染

- `PredictionVerification.vue`：新增条件化预判验证渲染（按 c{i}），融合 A1 early\_exit 失效信号，horizon 验证保持兼容

### 测试

- `predictionHistory.spec.ts` 新增 `conditionStage` 用例；`marketTraceReview.spec.ts` 新增 conditions 映射与空兜底；`marketInsightBrief.spec.ts` 补 `conditions` 字段；node:test 28 通过，Spec A 相关 `vue-tsc --noEmit` 通过

***

## \[master] 2026-08-31 — 登录页恢复「手机号验证码登录」入口（阿里云短信认证）

**开发者**: Aria

### 新增

- `login.vue`：登录方式增加「手机号验证码登录」入口按钮（`phone-line` 图标）；新增手机号表单（phone + smsCode，`handleSendSms`/`handlePhoneLogin`，手机号格式校验 `^1[3-9]\d{9}$`，60s 倒计时），与邮箱表单共享 `smsCode`/`countdown`

- `user.ts` store：新增 `smsLogin(phone, code)`（复用 `authApi.smsLogin`，存 token/userInfo 后 `fetchUserInfo`）并导出

### 说明

- 仅 App 端（aistock-app-frontend）；Web 端登录方式不变。`vue-tsc --noEmit` 通过

***

## \[master] 2026-08-31 — 洞见卡标签统一 + VIP 弹窗/会员页优化 + 登录验证码可读性修复

**开发者**: Aria

### 修复

- `AiEventReport.vue` + `insight-detail.vue` + `insight-detail-move.vue`：移除三处自定义洞见标签（动因/展望、依据/展望、依据/跟踪），统一使用 InsightCard 默认「溯源/预判」，与全局洞见卡契约一致

- `login.vue` + `account-security.vue`：验证码按钮禁用态整体 opacity 导致白字变浅灰看不清，改为取消整体透明度、背景手动淡化 + 文字固定纯白

- `MarketInsightCard.vue`：通过 `:deep()` 覆盖子组件 section padding 为 0，并移除"溯源"外层白卡包装，使现象/溯源/预判卡外边界与洞见卡对齐（消除卡中卡）

### 改进

- `vip.vue`：会员身份卡由纵向居中改为横向布局——皇冠标识左对齐（渐变金色圆底），权益勾选标识加浅绿圆底，提升页面质感

- `agent-report.vue` + `ConfirmModal.vue`：非会员引导开通弹窗统一为 ConfirmModal（560rpx + 等宽 secondary/primary 双按钮）；ConfirmModal 新增 `maskClosable` prop 透传（VIP 弹窗点遮罩不可关闭）

***

## \[junliang] 2026-08-28 — 修复异动详情页渲染崩溃（suggestedActions 残留引用）

**开发者**: Aria

### 修复

- `src/modules/favorites/pages/insight-detail-move.vue`：洞见卡 computed 中 `forecast` 引用已删除的 `suggestedActions`（2026-08-25 移除"建议跟踪"时漏删）→ `ReferenceError` 导致详情页渲染崩溃白屏。修复为 `forecast` 恒为空（与移除建议跟踪的决策一致），并同步注释

## \[changer] 2026-08-30 — 节奏大师语义修正 + 日历热力图总览（design-debate）

**开发者**: changer-collab

### 新增

- 节奏日历热力图总览页 `pages/calendar.vue`：近 60 交易日网格（7 列按周），独立五档色板 + 图例，灰格=无报告/沿用前值，点格跳详情（带 date），H5 直开兜底

- `agentApi.getRhythmMasterCalendar(days)` API（契约 #7）

### 修复

- `RhythmCard.vue` 分支语义：拆分"触发条件 / 目标参考区间"标签、点位来源脚注、`conflict=true` 隐藏仓位建议（G2 背离纪律）、空区间"结果待公布"占位

- 详情页返回按钮 H5 直接 URL 打开时 `reLaunch` 回首页兜底

- `vite.config.ts` 新增 `/api/agent/trading-calendar` 显式代理规则（修复本地 H5 节奏大师 fallbackDate 500）

### 文档

- `src/modules/rhythm/AGENTS.md` 更新（日历页/接口/分支语义/契约 #7）

***

## \[master] 2026-08-28 — 洞见卡片体系统一：横幅卡配色 + 板块洞见蓝卡 + 修复市场洞见预判

**开发者**: Aria

### 新增

- 全局 SCSS mixin `insight-banner`（洞见 key+text 卡片化：顶部小字关键词 + 底部正文，底色由 `--banner-bg` 指定）与 `insight-line`（左 key 右 text 统一排版），一处调整全站生效

- 趋势洞见独立紫色 token（`$insight-trend` 系列）与 `InsightCard`/`InsightTag` 的 `trend` 类型，与市场蓝脱色区隔

### 改进

- 洞见 key+text 全部升级为彩色横幅卡（同「归因结论」样式）：溯源=实底蓝、预判=浅金柔底（`$gold-soft-bg` #fff4de + 深金字 + 细描边）、优势=绿、风险=红；覆盖 `InsightCard`、个股综合决策（重点/机会/风险）、板块洞见等

- 板块洞见：持续原因/传递方向/传递判断 合入**同一蓝色卡片**（分隔线分开、行距优化），风险提示独立红色横幅；AI 分析卡上移至板块 K 线上方

- 全站接入统一洞见卡片（事件页/情报页/异动页/业绩洞见/趋势详情），溯源/预判 与 lines（优势/风险/建议）字段契约稳定

- 洞见解 line 统一排版抽离（key=22rpx/600/$primary，text=26rpx/$ink-soft/400），个股详情与板块页同步生效

### 修复

- 市场洞见页预判恒显示"暂无预判"：预测记录改为按**报告真实日期**关联（后端 review 查询会回退返回最近可用报告），回退场景也能命中预测；日期标签同步显示真实报告日期

- `InsightCard` 的 `trace`/`forecast` 声明为可选，修复 report-detail 传 `lines` 时的类型报错

### 文档

- AGENTS / README / LLM prompt 改造建议（字段契约、横幅卡语义色、板块洞见关键词）同步

***

## \[changer] 2026-08-28 — 市场洞见展开详情渲染修复

**开发者**: 37588

### 重构

- 展开详情现象块复用 MarketTracePhenomenon 完整卡片（严重度标签 + 指数表现/领涨领跌网格），移除手写现象块与领涨领跌代码，清理 detail computed / sectorNames 等无引用代码与样式

- 溯源块删除冗余「主因」标题，结构收敛为「溯源 → 归因结论」；预判去掉外层「预判」标题，三块统一单层标题（核心现象 / 溯源 / 影响持续性预判）

***

## \[changer] 2026-08-27 — 市场洞见页改造：完整归因报告改为简短洞察卡

**开发者**: 37588

### 改进

- 市场洞见页（原大盘溯源报告页）由完整归因报告改版为「简短洞察卡 + 展开详情」：卡片完整呈现现象/溯源/预判与置信度（不截断省略），展开后按现象/溯源/预判三块展示详情

- 移除备选链、被拒候选、待确认风险与「完整报告（原始）」折叠区块，信息更聚焦

- 无预判记录时不再显示"预判生成中/今日暂无预判"空态占位，改为卡片内兜底提示

### 文档

- README/AGENTS/分析模块说明同步（简短洞察卡改版）

***

## \[master] 2026-08-27 — 午间报切换修复 + 盘中要点从 details 解析 + 卡片样式统一

**开发者**: Aria

### 修复

- 晨/晚报切换后路由不更新（URL 停在进入时类型）→ `switchType` 状态切换 + H5 `history.replaceState` 同步 URL 类型参数（不重建页面）

- 切回午间报后残留晨报 Agent 洞见 → `fetchReportFor` 午间报分支先清空 items/report/eveningViewModel，杜绝类型间数据串扰

- 晚报切回午间报盘中要点卡片消失 → 根因：后端 `display_report` 只返回 `details`（markdown），不返回结构化 `sections` 字段，前端只消费 `sections`（恒空）→ 盘中要点从未渲染。修复：`middayReport.ts` 新增 `parseSectionsFromDetails` 从 details「## 第N部分：标题」解析分段摘要（标题去前缀、结论为要点合并），`parseMiddayReport` 在 sections 为空时兜底；结论加 `-webkit-line-clamp: 3` 截断；保留 loadSeq 竞态守卫

### 改进

- 盘中研判标题方标「盘」→ 早报同款 ★ 星标；盘中要点分段卡片改洞见卡同款布局（左侧方标 + 右侧标题/结论随 body 缩进）；风险提示标题字号/字重统一 28rpx/600（红色保留）；风险编号列表项加 20rpx 左缩进

### 验证

- `npx tsc --noEmit` 通过；`parseSectionsFromDetails` 用真实后端 details 解析出「上午盘面回顾/午后前瞻」2 个分段

***

## \[xusiyun] 2026-08-27 — 修复事件原文详情页顶部状态栏遮挡

**开发者**: xusiyun

### 修复

- `src/pages-sub-app/event-article/index.vue`：页面配置 `navigationStyle: custom` 后自绘导航栏从屏幕最顶渲染，返回按钮与「原文详情」标题被系统状态栏/摄像头/刘海遮挡。修复：页面根容器增加 `paddingTop: statusBarHeight`（`uni.getSystemInfoSync().statusBarHeight`，APP 端除以 zoom 1.2 补偿，与 SubPageCard2 同款方案），兼容 iOS 刘海 / Android 状态栏 / 普通设备 / H5（H5 statusBarHeight=0，无额外顶部空白）。

- 验证：`npm run type-check` 通过；`npm run build:app` 构建通过且产物含修复；H5 实测 statusBarHeight=0、导航栏紧贴视口顶端、正文正常从导航栏下方开始；真机待验证。

## \[changer] 2026-08-26 — AI 投顾追问面板（回答后底部建议追问 + 输入框）

**开发者**: 37588

### 新增

- 追问面板：回答打字机完成后底部弹出建议追问胶囊 + 输入框；点胶囊发送追问 → 面板收起、输入栏恢复；无 questions（deep 降级/闸门/澄清）不弹面板；× 收起恢复 quick-skills 行，消息 footer「查看追问」弱入口可恢复；上滑（followPaused）不自动弹、弱入口可恢复

- ChatMessage 增加 `questions?: string[]`（WS/HTTP 容缺消费，`[]` 与 `undefined` 均视为无建议）；FollowupSuggestChips 组件自组件库复制接入；面板状态机 + 打字机完成信号触发（typingMsgKey → null 才展示，F2 守卫）

### 改进

- 新发送轮/发送追问收起面板；立即展示路径保留 pending（× 收起后 footer 弱入口可恢复）；删除气泡胶囊与 parseFollowupQuestions 解析器（单一追问面板范式）

### 验证

- vitest useChatStream 48/48 + node:test chat/index 49/49 + tsc/vue-tsc 0 错误

***

## \[master] 2026-08-26 — 悬浮播报 App 端面板定位修复

**开发者**: Aria

### 修复

- `FloatingPodcast.vue`：展开面板右缘出屏 + 面板头部最右侧「关闭」按钮落在屏外点不到（用户反馈"× 叉不掉"、"右偏移到屏幕外"）。根因：App 内核整页缩放时 `right` 定位推算右缘溢出屏外（与既有注释记载的 App rpx 基准不一致问题一致）。修复：App/小程序分支静止/吸附/展开统一改为 `left` px 计算定位并 clamp（右缘恒为 winW - margin），面板与悬浮球完全落在屏内，关闭按钮回到可点击区域。

- 验证：`FloatingPodcast.spec.ts` 2 个用例通过；`npx tsc --noEmit` 通过。

***

## \[master] 2026-08-26 — 文档：部署 Web 前端流程补充

**开发者**: Aria

### 文档

- `docs/app-update-release-process.md`：补充「部署 Web 前端」章节警告（`npm run build -- --dest` 无效，`scripts/build.js` 忽略 `--dest`，须用 rm+cp 方案）并新增常见问题条目「部署后网页没更新」（2026-08-26，0.1.2 重发时实测踩坑）

***

## \[master] 2026-08-26 — 我的页 UI 完善 + 统一确认弹窗 + Modal 隐形拦截修复 + 多端适配

**开发者**: Aria

### 新增

- 统一确认弹窗 `src/shared/components/ConfirmModal.vue`：基于 Modal 组件（白色圆角卡片 + 标题 + 关闭叉号 + 内容区 + footer 等宽按钮），样式与版本更新弹窗（UpdateModal）一致；支持 `v-model:visible`、title/content、confirmText/cancelText、showCancel（信息弹窗）、danger（删除等危险操作红字确认）；替换原生 `uni.showModal`（H5 浏览器原生样式不统一）：

  - `profile.vue`：确认退出、确认删除（danger）、确认重置、关于洞见（单按钮）

  - `favorites.vue`：删除自选股（单个/批量，danger）

- 多端适配（方案 B 中等自适应，平板/折叠屏/横屏大屏）：

  - `src/pages.json` globalStyle 配置 rpx 收敛参数（`rpxCalcMaxDeviceWidth: 1024` 等，平板/折叠屏展开时 rpx 放大不再失控）

  - 新增 `src/shared/utils/useAdaptiveScreen.ts`：宽屏判断（阈值 700px）+ `uni.onWindowResize` 监听窗口变化（折叠屏展开/收起、平板旋转实时响应）

  - `src/shared/utils/h5-scale.ts` 支持画布模式切换（手机 390×693 / 平板竖屏 860×900 / 平板横屏 1194×834 / 大屏 1024×768）：切换时同步 html font-size（rpx 基准）与 #app 尺寸，仅 H5 开发环境显示右下角切换按钮（localStorage 持久化）

  - 宽屏布局：MainTabs/SubPageCard/SubPageCard2 宽屏内容限宽 1200px 居中；首页 feature-grid 宽屏 3 列

### 修复

- Modal.vue 隐藏态隐形拦截：`.as-modal:not(.is-visible) .as-modal__dialog { pointer-events: none }`——弹窗隐藏时（opacity:0）dialog 不再占据 DOM 捕获指针事件，修复首页「机构推荐热门股」整卡点不开（CDP 实证：居中的不可见版本更新弹窗恰好盖住屏幕中央卡片）；一并解决所有使用 Modal/UpdateModal 页面屏幕中央区域被隐形拦截的同类问题

- 账号与安全页双顶栏：`src/pages.json` 为 `account-security`/`vip` 页补 `"navigationStyle": "custom"`（此前原生导航栏与 SubPageCard2 自带白色导航栏同时渲染）

- ListCell 可点击列表项 H5 光标：`.as-list-cell.is-clickable` 补 `cursor: pointer; user-select: none`（与 Card 组件一致）

- 首页白色卡片与提醒模块卡片按压动效：MorningContent.vue（feature-card/track-card）与 AlertContent.vue（module-card）复用 briefing-card 点击动效（`:active { transform: scale(0.98); box-shadow: $shadow-sm }`），与「今日专属」卡片一致

### 改进

- 账号与安全页改用 SubPageCard2（v2 白色导航栏，与 vip/insight/monitor 等新子页面视觉统一）：`account-security.vue` 由 SubPageCard v1 迁移，`noChatBar` → `no-chat-bar`，内容区顶部加 32rpx 间距

- profile.vue「对话引导」重置先弹确认窗：确认后才清除 `chat_empty_guide_closed` 标记并提示，取消无操作

- profile.vue「关于」入口修正：由仅弹 toast（版本号过期 v2.1）改为弹关于对话框（洞见 v0.1.2 + 简介 + 免责声明），菜单项移到「版本更新」下方；最终菜单顺序：自选股 → 账号与安全 → 对话引导 → 版本更新 → 关于

- 文档：`src/modules/user/AGENTS.md` 补充 account-security/vip 页面登记，注明 SubPageCard2 容器使用情况

### 验证

- CDP 实证：Modal 隐形拦截根因（`document.elementFromPoint` 命中 um-footer）+ 修复后真实鼠标点击卡片跳转成功；多端画布切换（尺寸/rpx 基准/缩放）、首页 is-wide 类、宽屏 3 列均正常

- 多端适配经 5 轮验收修正收敛（平板按宽缩放/完整显示、画布模式 4 个、宽屏限宽 1200px、平板竖屏 860×900 等）

***

## \[master] 2026-08-26 — 午间报展示与播报 + 邮箱登录 App 联调 + 请求 scheme 修复

**开发者**: Aria

### 新增

- 首页「今日专属」报卡补充午间报：`src/modules/home/components/MorningContent.vue` 按时间自动切换晨报/午间报/晚报（12:00–15:30 显示午间报，摘要+短关键词标签与晨/晚报样式统一）；`src/shared/utils/useBriefingCard.ts` 扩展支持 `midday` 类型（走 `/agent/report/midday/:date` 的 display\_report 结构，晨/晚报仍走 `/agent/brief/:type/:date`）；`briefingTypeAtShanghaiTime` 时段划分：15:30+ 晚报 / 12:00–15:30 午间报 / 早间晨报

- agent-report 概览加入「午间报」入口：`src/modules/chat/pages/agent-report.vue` 概览卡片在「收盘复盘」正上方新增午间报卡片（`OVERVIEW_ORDER` 增加 `midday`），走统一 `/agent/report/:intent/:date` 读取，点击 `selectAgent('midday')` 原地加载详情；`AGENT_META`/`titleMap` 新增 midday 配置

- `src/shared/utils/middayReport.ts`：新增 `MiddaySection` 接口与 `normalizeSections` 归一化多分段摘要（仅保留含非空 conclusion 的项，容忍 LLM 字段缺漏/顺序变化）

- `src/shared/utils/briefingNavigation.ts`：`buildBriefingUrl` 类型扩展支持 `midday`

- 邮箱登录 App 前端联调打通：`Input.vue` 修复输入框高度塌缩为 0px 无法点击（`.as-input__inner` 固定 `height: 88rpx; box-sizing: border-box`）与 v-model 失效（`handleInput` 优先读 uni-app 标准 `event.detail.value`，保留 `target.value` 兜底）；邮箱登录表单验证码发送、60s 倒计时与登录落盘正常

### 修复

- App 调试请求 scheme 错误导致首页无数据：`src/shared/utils/constants.ts` 新增 `isExternalUrl()`（仅接受绝对且非回环地址），`API_BASE_URL`/`WS_BASE_URL`/`AGENT_WS_BASE_URL` 在 APP-PLUS 下仅接受外部绝对地址、否则兜底线上，不再被 dev 注入的相对 `/api` 或 `localhost` 覆盖（真机/基座调试不再报 `request:fail Expected URL scheme 'http' or 'https'`）；`src/shared/api/request.ts` baseURL 直接复用 constants 的 `API_BASE_URL`，删除重复的 `|| /api` 判定

- 早点听午间报格式对齐晨/晚报（精简）：`src/pages-sub-app/briefing/index.vue` 午间报页由「完整长报告」改为与晨/晚报一致的精简结构——播报器 + 「盘中研判」结论卡 + 风险提示洞见卡，移除 `details` 全文渲染，新增「查看完整报告」入口 `openMiddayFullReport()` 跳转 agent-report 查看完整 Markdown

- 邮箱绑定报错透传 + 空壳账户自动接管：`src/shared/api/request.ts` 非 2xx 错误归一化时把原始响应体挂到 `error.data`；`src/modules/user/pages/account-security.vue` `handleBind` 失败 toast 优先取 `e.data.message`，绑定被空账户占用的邮箱时自动释放旧账户并绑定成功

- `src/shared/components/MainTabs.vue`：移除 `touch-action: none`（H5 端预览 App 会禁用浏览器原生触摸滚动与点击识别，导致「划很多次才动」、卡片点击无反应）

### 验证

- `vue-tsc --noEmit` 退出码 0；`node --import tsx --test` 相关用例全过（含午间报入口/格式新增用例）

***

## \[master] 2026-08-25 — App 手机号短信验证码登录 + 账号与安全绑定

**开发者**: Aria

### 变更

- `src/shared/api/modules/auth.ts`：新增 `sendSmsCode` / `smsLogin` / `bindPhone` / `bindWechat` 接口

- `src/shared/store/modules/user.ts`：新增短信登录、手机/微信绑定 actions，维护 `phoneBound` / `wechatBound` 绑定态

- `src/modules/user/pages/login.vue`：登录页新增「手机号验证码登录」入口与表单（手机号/验证码输入、60s 倒计时、dev 固定测试码 123456），可切回微信登录

- `src/modules/user/pages/account-security.vue`（新增）：账号与安全页——展示并绑定/解绑手机号与微信，归属冲突 409 时展示引导文案

- `src/modules/user/pages/profile.vue`：新增「账号与安全」入口

- `src/pages.json`：注册 `modules/user/pages/account-security` 路由

### 说明

- 微信老用户数据保留：手机号登录后可在账号与安全页绑回原微信；微信用户也可绑定手机号，两渠道数据归属同一账户

***

## \[master] 2026-08-25 — AI 报告详情改 VIP 会员专属 + 移除导出（renderjs 导出实现一并清理）

**开发者**: Aria

### 背景

- 手机端导出 PDF 体验差、renderjs 视图层生成不稳定（预生成/导出超时），且在手机上阅读/截图即可满足需求 → 移除「导出报告」，报告改为 App 内纯阅读；同时报告详情设为 VIP 会员专属，非会员进入详情前弹窗引导开通

### 变更

- `src/modules/chat/pages/agent-report.vue`：移除导出入口（右上角「导出报告」按钮）与全部导出实现（renderjs `pdfExporter` 模块、预生成缓存、`savePdfAndShare`、`onPdfBase64/onPdfError` 等）；新增 VIP 门禁 `vipModalVisible` 弹窗，概览→详情与深层链接两条路径均校验 `userInfo.isVip`，非会员回退展示概览并引导跳转 VIP 页

- `src/modules/user/pages/vip.vue`（新增）：会员中心占位页（SubPageCard2 容器，含「开通会员」底栏与开发中提示；`isVip` 时切换为已开通态）

- `src/pages.json`：注册 `modules/user/pages/vip` 路由

- `src/shared/components/FloatingPodcast.vue`：连续播放开关改用 uni-app 原生 `<switch>`（消除「Failed to resolve component: Switch」构建警告）

### 说明

- VIP 判定沿用 `userInfo.isVip`（后端 `/users/me` 的 `is_vip` 归一化）；未登录按非会员处理

## \[junliang] 2026-08-27 — 统一午尾盘异动与涨停雷达详情展示逻辑 + 候选归因板块调整

**开发者**: Aria

### 改进

- `src/modules/favorites/pages/insight-detail.vue`（涨停雷达详情）：归因明细（次要因素行）改为候选归因卡片列表，与午尾盘异动详情页同款 cand-card——统一两端展示逻辑；"主因判定"标签改为"支持性主因"；`.section-title` 与价格异动页样式对齐

- `src/modules/favorites/pages/insight-detail-move.vue`（午尾盘异动详情）：板块名称调整——"主因"→"支持性主因"、原"支持性主因"区→"候选归因"；候选归因过滤由仅 supported 扩为 supported+weak（证据不足/反向排除不展示）；移除"建议跟踪"区块（2026-08-25 决策）

***

## \[master] 2026-08-25 — 发布流程文档补全 + 修复「已装 0.1.1 仍反复弹更新」

**开发者**: Aria

### 修复

- `src/shared/utils/useAppUpdate.ts`：本机 versionCode 读取改走 `plus.android.invoke(pkgInfo,'get','versionCode')`（不可直接 `pkgInfo.versionCode` 属性访问，否则读不到返回 0 被误判比线上旧而反复弹更新）；`current<=0`（读取失败）保守视为已最新，避免反复误弹

### 文档

- `docs/app-update-release-process.md`：补全第 0 节「前置条件与权限」（HBuilderX 开发版 / DCloud 云打包权限 / 正式签名证书 / SSH / 仓库访问）、第 2.0 节「打包前 git pull 最新主干」、第 3 节正式证书注意事项、第 5 节 `export PATH` 前置、自检清单与 10 步流程速览、FAQ 补充

***

## \[master] 2026-08-25 — 首页简报卡片：大盘无归因时改用市场异象关键词标签

**开发者**: 协作

### 修复

- `src/modules/home/components/MorningContent.vue`：`summaryTags` 当头条为「归因结论」且结论命中降级文案（`证据不足|未确认主因|暂无明确主因`）时，改从市场异象条目（收盘复盘/市场快照）取结论切标签；新增 `isDowngradedAttribution` / `marketAnomalyText` 辅助函数

- `src/modules/home/components/MorningContent.spec.ts`：新增静态断言校验降级判定与市场异象回退逻辑

***

## \[changer] 2026-08-25 — AI 投顾对话页长按菜单优化（滑动误触 + 原位浮动菜单 + 圈选复制）

**开发者**: 37588

### 改进

- 修复消息列表滑动时仍计算长按导致误弹出菜单的问题：改为手动触摸判定（按住 350ms 触发 + 位移超过 10px 取消），滚动过程不弹出。

- 底部 ActionSheet 替换为长按原位浮动菜单，无遮罩、无模糊、不跳页，贴视口边缘自动内收。

### 新增

- 长按菜单新增「选中文字」，点击后启用系统原生拖拽手柄圈选，浮出「复制已选」按钮，复制优先取选中片段、未圈选则整条复制；仅 App 生效。

***

## \[changer] 2026-08-24 — 早点听新增午间报（盘中报）展示与播报

**开发者**: 37588

### 新增

- 早点听由晨报/晚报两个入口扩展为晨报/午间报/晚报三个入口，新增午间报（盘中报）入口。

- 午间报展示盘中摘要、详细解读与风险提示；当日未生成时自动回退最近可用报告并标注日期。

- 午间报音频就绪时支持播报播放，音频未生成时仅展示文字内容。

## \[junliang] 2026-08-24 — 洞察页异动按最近触发时间排序 + 详情只展示支撑性主因

**开发者**: Aria

### 改进

- `src/modules/favorites/pages/insight.vue`：异动列表排序由首次触发时间改为最近触发时间（`window_end_at` 兜底 `triggered_at`），长窗口事件不再沉底

- `src/modules/favorites/pages/insight-detail-move.vue`：异动详情页候选只展示支撑性主因（supported），隐藏证据不足/偏弱候选，标题改"支撑性主因"

- `src/shared/api/modules/stockTrace.ts`：`StockTraceEvent` 新增 `window_end_at` 字段（最近触发/窗口更新时间）

## \[master] 2026-08-24 — 0.1.1 发版：修复 APP 启动白屏 + 版本号保持 0.1.1（修复开发版 bug）

**开发者**: Aria

### 修复

- App 启动白屏（部分老旧 Android WebView 缺少 `TextEncoder`，PDF 导出链 fast-png 在模块顶层 `new TextEncoder()` 抛 ReferenceError）：

  - `vite.config.ts`：新增 `prependGlobalPolyfill` 插件，在发行打包时把 TextEncoder/TextDecoder polyfill 字面前插到 bundle 开头，先于 fast-png 执行。

  - `src/shared/utils/global-polyfills.ts`（新增）：TextEncoder/TextDecoder 兜底实现，作为 `main.ts` 首条 import，保障 dev（HBuilder 运行）场景按 import 顺序先定义。

  - `src/main.ts`：首行导入 `global-polyfills`。

- 循环依赖导致的分块执行顺序损坏：

  - `src/shared/components/KLineChart.vue`：`EmptyState` 从 barrel `index.ts` 改为直接导入 `./EmptyState.vue`，切断 `KLineChart → index.ts → KLineChart` 回环。

- App 端 `performance-now` 被当外部依赖导致 `require$$0$1 is not defined`：

  - `package.json`/`pnpm-lock.yaml`：显式新增 `performance-now ^2.1.0`（raf 的运行依赖），让 Rollup 能解析并打包。

### 变更

- `src/manifest.json`：`versionName` 保持 0.1.1，`versionCode` 保持 101（修复开发版 bug，正式版仍为 0.1.1）。

- `public/download/version.json`（Web 端）：`versionName` 0.1.1/`versionCode` 101，`downloadUrl` 指向 `aistock-0.1.1.apk`，文案由 APP 介绍改为本次更新内容。

***

## \[master] 2026-08-24 — 0.1.1 发版：修复 HBuilder/App 打包失败 + 应用内更新弹窗 + 版本号升至 0.1.1

**开发者**: Aria

### 修复

- HBuilder/App 打包失败（`Rollup failed to resolve import "@babel/runtime/helpers/typeof"` 与 `iife ... not supported for code-splitting`）：

  - `src/modules/chat/pages/agent-report.vue`：PDF 导出 `html2canvas`/`jspdf` 改为文件顶部静态 import，移除函数内动态 `import()`（动态导入触发 code-splitting，与 App 的 iife 输出冲突）。

  - `vite.config.ts`：App(app-plus) 平台将 `jspdf` alias 到自包含的 UMD 构建（`jspdf/dist/jspdf.umd.min.js`，无动态 import）；删除与 uni `manualChunks` 冲突的 `forceInlineDynamicImports` 插件。

  - `package.json`/`pnpm-lock.yaml`：补齐 `@babel/runtime`、`fflate`、`fast-png`、`dompurify`、`canvg`、`core-js`、`stackblur-canvas`、`svg-pathdata`、`text-segmentation`、`raf`、`rgbcolor`、`iobuffer`、`pako` 到顶层依赖。

### 新增

- 应用内版本更新弹窗（更新操作入口 + 永久关闭版本标记）：

  - `src/shared/utils/useAppUpdate.ts`：启动检查移除 24h 节流，写入全局 `updatePromptState`；新增「永久关闭」标记（`app_update_never_v{versionCode}`）与 `neverUpdateStorageKey`/`isNeverUpdate`/`downloadAndInstall`。

  - `src/shared/components/UpdateModal.vue`：复用 `Modal`+`Button` 的更新弹窗，「立即更新」/「永久关闭」/仅叉掉下次仍提示。

  - `src/shared/components/MainTabs.vue`、`src/modules/user/pages/profile.vue`、`src/shared/components/index.ts`：挂载 `<UpdateModal />`。

### 变更

- `src/manifest.json`：`versionName` 0.1.0→0.1.1，`versionCode` 100→101（触发存量用户自动更新）。

***

## \[master] 2026-08-24 — 恐贪指数悬浮温度计改为首页晨报头部入口按钮

**开发者**: 林晓研

### 重构

- `src/shared/components/FearGreedIndex.vue`：恐贪指数从「悬浮可拖拽温度计」重构为「头部紧凑按钮」（情绪色点 + 恐贪前缀 + 数值 + 分档标签 + 右箭头），点击跳转恐贪指数页；拉取失败保留默认值，不阻塞首页渲染

- `src/shared/components/MainTabs.vue`：`FearGreedIndex` 从 MainTabs 底部悬浮改为嵌入晨报 Tab 头部（`activeTab === 'morning'` 时显示）

***

## \[master] 2026-08-24 — 投资建议仓位改为数据驱动动态计算

**开发者**: 林晓研

### 变更

- `src/modules/fear-greed/pages/index.vue`：新增 `positionRange` 计算属性，建议总仓位由「静态分档区间」改为**数据驱动动态仓位**：

  - **基准曲线**：按当前恐贪指数在各温度档锚点（各档预设区间中心）间线性插值，指数越接近中性(50)仓位越高、两端防守低仓，随指数连续变化、无跳档

  - **动态修正**：冰点区域且历史次日反弹概率 ≥70% 加 8%（超跌布局）；5日均线高于20日均线 +3、低于 -3（趋势修正）

  - 钳制在 10%-90% 区间

- `src/modules/fear-greed/pages/index.vue`：仓位条与文字改读 `positionRange.min/max`；`positionMin/positionMax` 保留为各档锚点数据

***

## \[master] 2026-08-24 — 历史走势图改为每日单点折线（去掉盘中3次路径与K线影线）

**开发者**: 林晓研

### 变更

- `src/modules/fear-greed/pages/index.vue`：历史走势图主线由「每日 3 次 intraday 快照（pre→noon→post）连续路径」改为**每日单点折线**——每天一个恐贪指数值（DB 快照日均值优先，回退 `history.scores` 日级序列），数据更干净、趋势更直观

- `src/modules/fear-greed/pages/index.vue`：删除 K 线式当日区间影线（涨绿跌红）及其「日内上涨/日内下跌」图例与样式（`.fg-chart__line-wick-*`），不再展示盘中粒度

- `src/modules/fear-greed/pages/index.vue`：tooltip 简化为「日期 + 恐贪指数」两项，去掉盘前/正午/盘后三行；`chartData` / `activeDayData` 相应移除 snapshots 依赖

***

## \[master] 2026-08-24 — AI 洞见字体与页面正文对齐

**开发者**: 林晓研

### 变更

- `src/modules/fear-greed/pages/index.vue`：AI 洞见正文字号/颜色对齐卡片正文风格（`$font-size-sm` + `$ink-soft`，与「投资建议」段落一致），避免 md+ink 过重破坏页面协调

***

## \[master] 2026-08-24 — AI 洞见样式调整（去底色、去标签、加大加深字体）

**开发者**: 林晓研

### 变更

- `src/modules/fear-greed/pages/index.vue`：AI 洞见文本去掉「为什么：」「后续预判：」字面标签，仅保留两句式结构（第一句市场情绪总结 + 第二句后续预判）

- `src/modules/fear-greed/pages/index.vue`：删除 `fg-insight--trend` 的淡蓝底色 + 左边框样式，洞见正文不再有底色

- `src/modules/fear-greed/pages/index.vue`：`.fg-insight` 字号由 `$font-size-sm` 提升到 `$font-size-md`，颜色由 `$ink-soft`（灰）改为 `$ink`（正文深色），提升可读性

***

## \[master] 2026-08-24 — 恐贪指数页删除历史参照 + AI 洞见改为"为什么+后续预判"

**开发者**: 林晓研

### 变更

- `src/modules/fear-greed/pages/index.vue`：AI 情绪洞见卡片删除「历史参照」（上次到达当前水平约 X 天前）提示条

- `src/modules/fear-greed/pages/index.vue`：历史走势图例「恐贪指数(盘中3次)」简化为「恐贪指数」（不再赘述盘中3次）

- `src/modules/fear-greed/pages/index.vue`：AI 情绪洞见逻辑重构为\*\*「为什么 + 后续预判」一句话/两句话格式\*\*——「为什么」由情绪档位 + 情绪总结话语 + 5/20日均线关系构成，「后续预判」基于历史走势图数据（冰点反弹概率优先，其次均线排列）；替换原静态 `zone.insight` + `trendInsight` 两段文本

- `src/modules/fear-greed/pages/index.vue`：`ZoneDef` 的 `insight`（长段静态解读）字段改为 `summary`（精炼情绪总结话语，供 AI 洞见"为什么"部分使用）

- 同步删除废弃的 `zoneStats` 计算属性及 `fg-ref` 样式

***

## \[master] 2026-08-24 — 恐贪指数页删除趋势对比/关键信号/指数名展示

**开发者**: 林晓研

### 变更

- `src/modules/fear-greed/pages/index.vue`：AI 情绪洞见卡片删除「趋势对比」（较昨日/较上周/近30天同区间）区块——信息与历史走势图重复，图表已能直观呈现变化

- `src/modules/fear-greed/pages/index.vue`：AI 情绪洞见卡片删除「关键信号」（北上资金/升贴水率/避险天堂/指数波动）卡片网格，洞见区聚焦文字解读

- `src/modules/fear-greed/pages/index.vue`：hero 区删除「韭圈儿恐贪指数」名称展示，右侧仅保留更新时间

- 同步删除废弃的 `trend` / `keySignals` 计算属性及对应 `fg-trend` / `fg-signals` / `fg-hero__name` 样式

***

## \[master] 2026-08-24 — 恐贪指数历史走势图新增交互 tooltip（悬停/点击查看每日数据）

**开发者**: 林晓研

### 新增

- `src/modules/fear-greed/pages/index.vue`：历史走势图新增交互热区层——每日一列透明热区（对齐 SVG 点位），H5 端 `mousemove` 悬停、App/H5 `tap`/`touchstart` 点击均可选中当日；选中日显示竖向十字线 + 高亮圆点，热区列淡蓝高亮

- `src/modules/fear-greed/pages/index.vue`：新增悬浮 tooltip——显示选中日日期、综合指数、盘前/正午/盘后三次快照值（缺失项隐藏），靠近左右边缘时自动调整对齐方向避免溢出；未选中时默认显示最新一日数据

- 配套 `fg-chart__hotzone-container` / `fg-chart__hotzone` / `fg-chart__tooltip` 系列样式（`touch-action: none` 防止热区拦截页面滚动）

### 变更

- `src/modules/fear-greed/pages/index.vue`：历史走势卡片标题提示语更新为「近 3 个月 · 滑动查看每日」，引导用户交互

***

## \[master] 2026-08-24 — 恐贪指数图表改为单线+K线影线 + 卡片顺序调整

**开发者**: 林晓研

### 变更

- `src/modules/fear-greed/pages/index.vue`：历史走势图去掉中热度线（20日MA），改为单线展示每日 3 次 intraday 快照（pre→noon→post→次日pre 连续路径）；新增 K 线式当日区间影线（每日 min\~max 垂直线，涨绿跌红），让每个点直观显示当日波动范围

- `src/modules/fear-greed/pages/index.vue`：图例更新——移除「短热度/中热度」双线图例，新增「恐贪指数(盘中3次)」+「日内上涨/下跌」影线图例 +「冰点日」

- `src/modules/fear-greed/pages/index.vue`：卡片顺序调整——「AI 情绪洞见」移到「投资建议」前面，让用户先看数据驱动的情绪分析再看操作建议

***

## \[master] 2026-08-24 — 恐贪指数图表短线改为 intraday 3次/日 + AI 趋势研判

**开发者**: 林晓研

### 新增

- `src/shared/api/modules/fear-greed.ts`：新增 `FearGreedSnapshot` / `FearGreedHistorySnapshots` 接口；`FearGreedDashboard` 新增可选 `historySnapshots` 字段，承载后端每日 3 次（pre/noon/post）intraday 快照

- `src/modules/fear-greed/pages/index.vue`：AI 情绪洞见新增「趋势研判」——基于图表均线（5/20/60日）多空排列、当前值 vs 5日均线偏离、冰点反弹概率生成数据驱动洞见文字，蓝色左边框样式区分静态 insight

### 变更

- `src/modules/fear-greed/pages/index.vue`：历史走势图短热度线由「5日 MA」改为「每日 3 次 intraday 快照」（pre/noon/post 各一点，跨日不连接），更敏锐反映盘中情绪波动；中热度线保持 20日 MA（基于日级 composite 均值）

- `src/modules/fear-greed/pages/index.vue`：`historyChartSrc` / `movingAverages` / `icePointStats` 数据源优先使用 `historySnapshots.composite`（与图表口径一致），无 DB 快照时回退到 `history.scores`

- `src/modules/fear-greed/pages/index.vue`：图例标签更新——「短热度(5日)」→「短热度(盘中3次)」、「中热度(20日)」→「中热度(20日均线)」

***

## \[master] 2026-08-24 — 恐贪指数页新增历史走势图 + 冰点反弹统计

**开发者**: 林晓研

### 新增

- `src/modules/fear-greed/pages/index.vue`：仪表盘卡片后新增「历史走势」卡片——SVG 双线折线图（短热度5日MA蓝色 + 中热度20日MA橙色）+ 五色色带背景，取近 60 交易日数据，冰点位置标记红圆点，含双线图例

- `src/modules/fear-greed/pages/index.vue`：图表下方新增均线数值区——5日/20日/60日均线当前值，颜色随热度区间变化

- `src/modules/fear-greed/pages/index.vue`：AI 情绪洞见卡片新增「冰点反弹统计」——从历史数据计算冰点出现次数、次日反弹概率、平均反弹幅度，配套数据驱动洞见文字（≥70% 高概率 / ≥50% 中等 / <50% 趋势性下跌三档解读）

***

## \[master] 2026-08-24 — 自选分时图盘中实时刷新 + mini 分时视觉优化

**开发者**: Aria

### 新增

- `favorites` 分时图模式盘中实时刷新：`fenshiMode` 开启且处于 A 股交易时段内，每分钟轮询拉取全部分时覆盖缓存（`refreshMinuteData`/`syncMinuteRefresh`）；定时器由 `watch(fenshiMode)`/`onShow`/`onUnmounted` 管理，非交易时段自动停止。

### 改进

- `MiniKLine` 分时折线视觉：折线/均价线/蜡烛影线加 `vector-effect=non-scaling-stroke`，消除 `preserveAspectRatio=none` 非等比拉伸导致的线宽不均；分时不画成交量时价格区扩展至画布底部，消除底部空白带；`buildScale` 支持下边界参数。

- `favorites` 分时图尺寸：mini 高度收敛至 82rpx（与行高一致）、宽度加宽至 320rpx；新增 `showVolume`/`showAvg`/`maxLinePoints` 控制项。

- `favorites-grid` 分时图开启成交量柱。

***

## \[master] 2026-08-24 — 应用内版本更新 + 报告导出 PDF + 分时图优化

**开发者**: NanyuDeer

### 新增

- 报告导出：`agent-report` 详情页"概览"按钮替换为"导出 PDF"（`isVip` 会员解锁，非会员 toast 提示）；`jspdf` + `html2canvas` 生成多页 A4 PDF，修复多页分片截断并优化单次编码性能；`UserInfo`/store 接入 `isVip`。

- 分时图：`favorites` 表头"三横线"按钮开启每行 mini 分时图（懒加载缓存、涨红跌绿、图标高亮）；`MiniKLine` 分时折线修复（面积基线修正 + 纯逻辑抽离 `miniKLineLogic.ts` + TDD 7 用例）。

### 改进

- 应用内版本更新：更新弹窗展示版本号+文件大小、安装失败引导开启"安装未知应用"、`plus.runtime.install` 失败兜底 `openFile`；记录发布 SOP。

### 文档

- 修正分时 mini 图修复范围表述，标注需真机实证。

***

## \[master] 2026-08-21 — 修复温度计首帧出现在左上角后跳变到左侧中间的闪烁

**开发者**: Aria

### 修复

- `src/shared/components/FearGreedIndex.vue`：`posX/posY` 初始值由 `0,0`（左上角）改为声明时即初始化到「左侧贴边、屏幕纵向中部」（`EDGE_MARGIN_PX`、`(DESIGN_HEIGHT-240)/2`），首帧直接渲染在目标位置，消除先左上角再移动的闪烁；H5 端 winH 恒为 `DESIGN_HEIGHT` 故 onMounted 不再移动，App 端用真实窗口高度同步重算一次。

***

## \[master] 2026-08-21 — 恐贪指数温度计默认位置改为界面左侧中间

**开发者**: Aria

### 改进

- `src/shared/components/FearGreedIndex.vue`：`onMounted` 初始定位改为**左侧贴边、屏幕纵向中部**（`posX = EDGE_MARGIN_PX`），替代原右侧贴边（视觉"悬空飘动"）；保留可拖拽 + 磁吸左右边缘 + 点击跳恐贪页。

- 恒显示默认值12、点击无页面的根因不在前端：后端 `/api/fear-greed` 路由漏挂，已由 aistock-app-api 侧修复（见该仓库 CHANGELOG）。

***

## \[changer] 2026-08-20 — 批次4：消息长按操作菜单（复制/删除/重发）+ 引导追问胶囊升级

**开发者**: 37588

### 新增

- `src/pages-sub-app/chat/index.vue`：消息项接入 `@longpress` 长按，弹出 ActionSheet 操作菜单（复制 / 重发 / 删除，删除为危险项）；复制走 `uni.setClipboardData`，重发回填输入框（可编辑后走正常 send，规避加性历史截断），删除走 `chatStore.removeMessage`；流式生成中禁用长按。

- `src/shared/store/modules/chat.ts`：新增 `removeMessage(messageId)` 本地隐藏删除——从 `messagesBySession` 移除该条并持久化；assistant 消息反算扣减 `sessionUsage`（钳到 0）、清理对应 `feedbackRecords`；删除首条 user 消息时用剩余消息重算会话标题并同步 sessions。后端 LangGraph 加性历史不可单条删，服务端线程保持不变。

- 引导追问按钮升级为浅色胶囊（`border-radius: 999rpx` + `:active` 反馈），对齐豆包。

### 测试

- `tests/chatRemoveMessage.test.ts`（新增）：覆盖 user/assistant 消息删除、tokenUsage 反算扣减、标题重算、反馈记录清理、无副作用用例。

- `src/pages-sub-app/chat/index.spec.ts`：补充批次4长按/复制/重发/删除/胶囊按钮接线断言。

***

## \[junliang] 2026-08-20 — 价格异动详情迁移 insight-detail-move + 相对昨收涨跌幅展示

**开发者**: Aria

### 重构

- `src/modules/favorites/pages/insight-detail-move.vue`：重写为 stocktrace 五层归因详情页（company/sector/market/capital/technical 候选 + 证据包 + 置信度），替代原 movement-detail 页；`movement-detail.vue` / `movement.vue` 删除

- `src/shared/utils/insightNavigation.ts`：价格异动/stocktrace mv 事件导航从 movement-detail 切到 insight-detail-move；涨停雷达保持 insight-detail

- `src/pages.json`：删除 movement/movement-detail 路由；insight / insight-detail / insight-detail-move 页改为 custom 导航样式 + disableScroll

### 改进

- `src/modules/favorites/components/AlertContent.vue`：异动卡片适配（方向/相对昨收涨跌幅/归因短语展示）

- `src/modules/favorites/pages/insight.vue` / `insight-detail.vue` / `monitor.vue`：归因状态与 primary\_cause 展示适配

- `src/shared/api/modules/insight.ts`：`WatchlistInsight` 新增 `change_pct`（相对昨收涨跌幅，主判定口径）

- `src/shared/api/modules/stockTrace.ts`：`StockTraceEvent` 新增 `primary_cause`（归因短语，LLM 生成）

### 测试

- `insight-detail.spec.ts` / `monitor.spec.ts` / `AlertContent.spec.ts`：适配新增字段与详情页逻辑

### 文档

- `AGENTS.md` / `src/modules/favorites/AGENTS.md` / `src/modules/home/AGENTS.md`：详情页路由与归因展示更新

### 验证

- vitest 相关用例通过；vue-tsc 0 错误

***

## \[junliang] 2026-08-15 — 自选股价格异动归因：movement 列表页/详情页与首页卡片

**开发者**: Aria

### 新增

- `src/modules/favorites/pages/movement-list.vue`：自选股尾盘价格异动列表页（展示五层归因候选列表，含股票/涨跌/归因摘要/置信度）

- `src/modules/favorites/pages/movement-detail.vue`：异动详情页（五层候选详情 tab，含 evidence 证据包展示）

- `src/modules/home/components/MovementCard.vue`：首页"异动捕手"卡片（Top5 异动事件入口，点击跳转 movement 列表页）

### 改进

- `src/shared/utils/insightNavigation.ts`：insightNavigation 分流逻辑——价格异动类型从 insight-detail 改为 movement-detail 跳转，涨停雷达保持 insight 路径

### 验证

- vitest 相关用例通过；vue-tsc 0 错误；build:h5 成功

***

## \[master] 2026-08-19 — App 录音改回 amr+8k（HTML5+ 原生；后端转码 PCM 16k 送火山 V3）

**开发者**: Aria

### 修复

- `src/shared/utils/speechInput.ts`：`manager.start({ format: 'pcm', sampleRate: 16000 })` → `{ format: 'amr', sampleRate: 8000 }`。线上魔数取证 `format:'pcm'` 在 HTML5+ Android 产出「假 .pcm 实为 AMR-WB」（Android 录音只原生支持 amr/aac/3gp），V3 只支持 pcm/opus/mp3 识别为空 →「未识别到语音」；改回两端原生支持的 amr，由后端 asrController 用 ffmpeg-static 转码后识别（见 aistock-app-api）。

- `src/shared/utils/speechInput.spec.ts`：录音格式断言 pcm+16000 → amr+8000。29/29 通过。

***

## \[master] 2026-08-19 — App 录音格式升级 PCM 16kHz（配合后端火山 V3 豆包流式 ASR）

**开发者**: Aria

### 变更

- `src/shared/utils/speechInput.ts`：App 录音 `manager.start({ format: 'amr', sampleRate: 8000 })` → `{ format: 'pcm', sampleRate: 16000 }`。后端 ASR 升级 V3「豆包流式语音识别大模型」（见 aistock-app-api）：V3 仅支持 pcm/wav/ogg/mp3（不支持 amr）、rate 必须 16000。

- `src/shared/utils/speechInput.spec.ts`：「录音以 amr + 8kHz 启动」用例同步改为 pcm + 16kHz；「start 同步抛错」用例错误文案 amr → pcm。29/29 通过。

***

## \[master] 2026-08-19 — 修复 App 语音「语音识别服务异常」误报（res.data 未 parse 吞真实错误）

**开发者**: Aria

### 修复

- `src/shared/utils/speechInput.ts`：新增导出纯函数 `parseAsrUploadResult(data, statusCode)`——App 真机 `uni.uploadFile` success 的 `res.data` 是字符串，此前直接当对象读 `body?.message` 得到 undefined → 吞成「语音识别服务异常」笼统文案；统一 JSON.parse 兜底后透出后端真实 message。`uploadAudioFile` success 回调改走该函数。

***

## \[master] 2026-08-19 — App 语音 ASR 直传文件路径（uni.uploadFile 根治真机 WebSocket is not defined）

**开发者**: Aria

### 修复

- `src/shared/utils/speechInput.ts`：App 分支 `readFileAsArrayBuffer`（plus.io.FileReader 全链路）+ `uploadAudio` 替换为 `uploadAudioFile(tempFilePath)`（`uni.uploadFile` 直传路径，底层 plus.uploader 原生上传，绕开 readFile 引擎缺陷）。

- 契约变更：`AppSpeechDeps` 由 `readFileAsArrayBuffer + uploadAudio` 改为 `uploadAudioFile(tempFilePath)`；配套后端 `/api/agent/asr` 改 multer multipart（见 aistock-app-api）。

***

## \[changer] 2026-08-19 — App 语音 readFile 真机 `WebSocket is not defined`：plus.io 读取子步骤全量 try/catch + 阶段透出

**开发者**: 37588

### 修复

- `src/shared/utils/speechInput.ts`：App-PLUS 的 `readFileAsArrayBuffer` 把 `plus.io` 读取每个子步骤（`新建 FileReader` / `readAsDataURL` / `base64 转 ArrayBuffer` / `resolveLocalFileSystemURL` / `entry.file` 等）独立 try/catch + 阶段前缀透出。`new plus.io.FileReader()`/`readAsDataURL()` 属同步调用、原本跑在 plus 回调、不在 Promise 自动捕获范围，真机内核在此裸读缺失的 `WebSocket` 全局时 ReferenceError 会直抛页面；现改为受控 reject（toast 显示「读取录音文件失败（<阶段>）：<原因>」），既不崩页面又精确定位炸点。

- **硬约束不变**：App 读文件仍只用 `plus.io.FileReader.readAsDataURL`（未用标准 FileReader / getFileSystemManager）。

### 文档

- `docs/2026-08-18-app-voice-asr-troubleshooting.md`：新增第 6 轮排查记录——真机在「录音结束」页面报 `WebSocket is not defined`，判定为 plus 回调内未捕获的同步 ReferenceError，已分阶段透出、待真机复验后靶向修复。

***

## \[master] 2026-08-19 — App 真机 KLineChart 改用 uCharts canvas（renderjs 真机不渲染）

**开发者**: Aria

### 修复

- `src/shared/components/KLineChart.vue`：K 线渲染分支从「H5 || APP-PLUS → renderjs+klinecharts」改为「H5 → renderjs、APP-PLUS || MP-WEIXIN → uCharts canvas」；修复 App 真机（APP-PLUS）WebView 中 renderjs+klinecharts 不渲染导致 K 线空白；H5 保留 klinecharts 交互。

***

## \[master] 2026-08-19 — 风口龙头板块「净流入」展示位改为「成交额」（同花顺实时，元）

**开发者**: Aria

### 改进

- `src/shared/api/modules/stock.ts`：`WindLeaderSector` 类型 `net_inflow` → `amount`（板块当日成交额·元）。

- `src/modules/market/pages/leaders.vue`、`src/modules/market/pages/sector-detail.vue`：统计格「净流入/formatNetInflow」→「成交额/formatAmount」（元→亿/万）。

***

## \[master] 2026-08-19 — 自选股编辑态 + 多股同列 + 语音输入/图标修复

**开发者**: Aria

### 新增

- 自选股编辑态（`src/modules/favorites/pages/favorites.vue`）：

  - 点击表头编辑图标进入编辑态，右上角"完成"退出；编辑态隐藏统计栏与行情列，行展示勾选框 + 名称代码 + 右侧拖拽手柄。

  - 批量删除：勾选多只（支持全选）后点底部"删除(n)"，`removeMany` 一次提交，删除后同步编辑列表。

  - 拖拽排序：右侧手柄触摸相邻交换实现排序，点"完成"时若顺序变化则 `saveOrder` 统一保存到后端。

  - 左滑删除仅普通态生效（编辑态手势被勾选/拖拽接管）。

- 多股同列（新增 `src/modules/favorites/pages/favorites-grid.vue`）：自选页表头网格图标进入，2 列宫格卡片，
  每格显示 名称+代码 / 最新价 / 涨跌幅 / 涨跌额 + 迷你 K 线图（含成交量）；顶部切换 分时/五日/日K/周K/月K，
  切换后全部卡片同步刷新；点击卡片跳个股详情；行情复用 favoritesStore，K 线按周期全部加载 + 前端 Map 缓存。

- 迷你 K 线组件（新增 `src/modules/favorites/components/MiniKLine.vue`）：纯 SVG 跨端，分时/五日折线图，
  日/周/月蜡烛图 + 成交量，涨跌色与自选页一致（涨红跌绿）。

- `src/shared/store/modules/favorites.ts`：新增 `removeMany`（批量删除）、`saveOrder`（保存排序）。

- `src/shared/api/modules/stock.ts`：

  - 新增 `saveFavoritesOrder`，调 `PUT /users/me/favorites/order`。

  - `getKLine` 扩展支持 `minute`/`five` 周期（klt=1），自动带 `startDate`（分时近 3 自然日、五日近 9 自然日）
    限定分钟数据范围，避免拉全量历史分钟数据导致超时。

- `src/pages.json`：注册 `modules/favorites/pages/favorites-grid` 路由。

- `src/modules/favorites/AGENTS.md`：补充编辑态、多股同列、MiniKLine 组件及周期加载说明。

### 改进

- `src/pages-sub-app/chat/index.vue`：麦克风图标由输入框外部内嵌到输入框右侧（绝对定位），常态灰色、录音激活蓝色圆底白图标。

### 修复

- `src/shared/components/SvgIcon.vue`：H5 下图标路径改用 `import.meta.env.BASE_URL` 拼接，解决 base `/h5/` 下硬编码 `/static` 导致 404、图标不显示。

- `src/shared/api/request.ts`：`delete` 方法修正为 luch-request 三参数签名（请求体放第二参数），解决 DELETE 请求体解析为空导致自选移除失败。

- `MiniKLine.vue` 样式 `stroke: $AVG` 修正为字面量 `#2563eb`（`$AVG` 非 SCSS 变量，原写法触发 sass 编译错误导致页面点击报错）。

### 验证

- `vue-tsc --noEmit`：新文件零错误（仅剩 event-chain 既有错误，与本次改动无关）；H5 页面模块编译通过。

***

## \[feat/fear-greed-node] 2026-08-18 — 恐贪指数模块接入 Node 后端 + 情绪温度页/首页悬浮温度计

**开发者**: 林晓研

### 新增

- `src/modules/fear-greed/pages/index.vue`：情绪温度主面板（当前情绪 + 垂直圆柱温度计 + 投资建议 + AI 情绪洞见，沸点/冰点分档）

- `src/modules/fear-greed/AGENTS.md`：模块文档

- `src/shared/components/FearGreedIndex.vue`：首页悬浮温度计（沸点/冰点分档，onMounted 拉真实 API）

- `src/shared/api/modules/fear-greed.ts`：恐贪指数 API 封装（dashboard/history/refresh）

### 改进

- `vite.config.ts`：`/api/fear-greed` 代理 target 由 Python 8001 改为 Node app-api（apiTarget 3000），2026-08-15 起恐贪服务随 app-api 提供服务

***

## \[changer] 2026-08-18 — 修复 App 语音输入「录音失败」根因（诊断透出 + plus.io 读取）

**开发者**: 37588

### 修复

- App 端语音输入（右侧点击麦克风 / 按住说话）真机「录音失败，请重试」跨设备复现：`start()` 同步抛错 与 录音临时文件 `readFile` 失败 两处此前把真实异常吞成固定文案，无法定位根因

- 现于两处失败分支透出真实原因（`录音启动失败：<err>` / `读取录音文件失败：<err>`）+ `console.error('[asr] …')`

- 真机确根因一：readFile 抛 `ReferenceError: nativeFileManager is not defined` —— 系 `uni.getFileSystemManager().readFile` 的 uni App 引擎框架缺陷（补 `manifest.json` 的 `FileSystem` 模块已验证无效），改用 HTML5+ `plus.io` 读取

- 真机确根因二：`plus.io` 读取首版误用标准 Web `FileReader.readAsArrayBuffer` → 报 `FileReader is not defined`（App 端无标准 FileReader）→ 改 `plus.io.FileReader.readAsDataURL`（返回 base64 DataURL）剥前缀，抽 `dataUrlToArrayBuffer` 纯函数（有单测）

- 排查经验沉淀：`docs/2026-08-18-app-voice-asr-troubleshooting.md`（4 轮失败链 + 硬约束）

### 验证

- speechInput.spec.ts 21/21 通过；vue-tsc 无新增错误（剩余 event-chain 为既有基线）

- 需重新云打包真机验证 App 端 readFile 不再报 nativeFileManager

***

## \[changer] 2026-08-17 — 对话体验批次 5：深度分析降级渲染 + 滚动交互优化 + 股票卡片优化

**开发者**: 37588

### 新增

- 深度分析降级渲染：WebSocket 不可用走 HTTP 非流式时，深度分析摘要卡与结构化卡片正常展示（与 WS 主路径对齐）

- 滚动交互优化：AI 生成期间上滑翻看历史不强制钉底；发新消息统一复位跟随；从个股详情页返回对话时恢复原阅读位置

- 股票卡片优化：卡片头部信息拆两行分层（名称+代码 / 价格+涨跌幅）；点击卡片跳转个股详情页

### 修复

- 滚动贴底误判缺陷：内容高度未知（测量失败）时不再误判贴底、也不再强制拉回底部，保持当前跟随状态

### 验证

- 类型检查 0 错误；相关单测通过（含一轮发送仅触发一次贴底滚动的运行时回归断言）

***

## \[master] 2026-08-18 — App 端应用内版本更新（全量 APK）

**开发者**: Aria

### 新增

- `src/shared/utils/constants.ts`：新增 `DOWNLOAD_BASE_URL`（默认 `https://gupiao.yaozhineng.com/download`，可用 `VITE_DOWNLOAD_BASE_URL` 覆盖）——Web 端 public/download/ 托管的静态资源地址，非 API 域

- `src/shared/api/modules/appUpdate.ts`：`fetchLatestVersion()` 拉取 version.json（静默降级返回 null）、`resolveDownloadUrl()` 拼接 APK 下载地址

- `src/shared/utils/useAppUpdate.ts`：`checkAppUpdate({ manual })` 版本检查——非 Android App 环境返回 not\_supported；启动自动检查 24h 节流（storage key `app_update_last_check`）；有新版本弹窗 → `uni.downloadFile` 下载 → `plus.runtime.install` 安装；本机 versionCode 经 `plus.android` 原生 PackageManager 读取

- `src/App.vue`：APP-PLUS 端启动后 3s 静默执行 `checkAppUpdate()`（自动更新检查）

- `src/modules/user/pages/profile.vue`：菜单新增「版本更新」项 → `checkAppUpdate({ manual: true })` 手动检查（latest/not\_supported/error 分别 toast）

### 发布新版本流程

- 打包新版 APK → 上传至 Web 端 `public/download/` + 递增 version.json 的 versionCode/versionName → 部署 Web；用户在应用内启动/手动检查即可收到更新提示

### 验证

- `npx vue-tsc --noEmit` 通过（残留 event-chain/index.vue 报错为改动前已存在，与本改动无关）

## \[master] 2026-08-17 — 非交易日过滤 + 悬浮播报全局持续播放

**开发者**: Aria

### 新增（非交易日过滤）

- `src/shared/api/modules/agent.ts`：新增交易日历 API `getPreviousTradingDay` / `getNextTradingDay` / `getRecentTradingDays`

- `pages-sub-app/briefing/index.vue`、`pages-sub-app/briefing-detail/index.vue`、`modules/chat/pages/agent-report.vue`：`changeDate` 改为按交易日历跳档（跳过周末/法定节假日），接口异常回退自然日加减；早报列表页手动切换同时清除"回退最近可用报告"提示态

- `modules/home/components/MorningContent.vue`：市场洞见日期由"今天 + 前 2 自然日"改为最近 3 个交易日

### 改进（悬浮播报全局持续播放 + 贴右缘出屏修复）

- 新增 `src/shared/utils/floatingEngine.ts`（模块级全局音频引擎单例：同 src 复用不重播、切页仅解绑事件不销毁、关停真正停机）+ `floatingEngine.spec.ts`

- `src/shared/components/AudioPlayer.vue`：新增 `persist` 模式；`src/shared/components/FloatingPodcast.vue`：贴右缘出屏修复（App/小程序渲染基准改用 `uni.upx2px(750)`）并承载持久化播放；`src/shared/store/modules/podcast.ts` 在 resetPlayer/startPlayback/open/close 调用 `destroyPersistent`

- `MainTabs.vue` / `SubPageCard.vue` / `SubPageCard2.vue`：维护 activePage、移除 FP-DEBUG 探针；`vitest.config.ts` 纳入 floatingEngine.spec 与 switch 自定义元素

### 同批随带

- 其余遗留改动（favorites 自选/异动、chat 卡片与对话、AlertContent、leaders/sector-detail、Modal/PodcastCard、request/briefing/stock api 与 constants、vite.config、manifest.json、AGENTS.md）随本 commit 一并提交

### 验证

- 非交易日过滤与悬浮播报相关改动：vue-tsc 无新增错误（event-chain/index.vue 既有 placeholder 报错与本批无关）

- 测试：floatingEngine.spec 4 项 + podcast.spec 13 项 + FloatingPodcast.spec 通过

***

## \[changer] 2026-08-17 — App 语音输入录音格式 wav → amr（Android 真机「录音失败」根因修复）

**开发者**: 37588

### 背景

App 真机语音输入反复「录音失败，请重试」。systematic-debugging 定位：该文案只来自设备侧 `readFile` 失败（`uploadAudio` 内部吃掉异常，不产生此文案）；「录完才报错」排除 `start()` 抛错与 `onError`。根因：uni-app App 端底层是 HTML5+ `plus.audio.getRecorder`，**Android 不真正支持** **`wav`** **录音**，传 wav 生成「假 .wav 实为 amr」的无效文件 → `fs.readFile(tempFilePath)` 失败。（前次 mp3→wav 修复仅过 H5 build、未真机验证 Android，方向自身错了。）

### 修复

- `src/shared/utils/speechInput.ts`：`appRecognize` 启动录音 `{ format: 'wav', sampleRate: 16000 }` → `{ format: 'amr', sampleRate: 8000 }`（AMR-NB 窄带固定 8k，Android/iOS HTML5+ 原生支持）；`uploadAudio` `Content-Type: audio/wav` → `audio/amr`；同步注释与 `AppRecorderManagerLike` 格式说明

### 验证

- `speechInput.spec.ts` 定向 19/19 通过（RED→GREEN：断言 `{format:'amr',sampleRate:8000}`），全量 vitest 相关无新增失败；vue-tsc 改动文件 0 错误（`event-chain/index.vue` 为既存无关类型错误）

### 配套（后端 app-api，同批）

- `VolcAsrService` 音频协议 `format:'wav',rate:16000` → `'amr',rate:8000`；`index.ts`/`asrController` `express.raw` 消费 `audio/amr`（见 app-api changelog）

### 待真机验证

- 重新打包 App，Android 真机语音输入应成功回填文本；后端 `/agent/asr` 收到 amr 请求并识别

***

## \[master] 2026-08-17 — 风口龙头 leaders 页：短线榜改为"上榜次数-热度"排序 + 净流入 0 显示为 --

**开发者**: Aria

### 修复

- `src/modules/market/pages/leaders.vue`：

  - 短线风口榜排序由「短线持续天数 short\_term\_days → freq20」改为**上榜次数（近10日 freq20）→ 热度（short\_heat）降序**（长线榜保持 long\_term\_days → frequency 不变），与后端 `applyDualRankings` 短线口径统一；修复短线档原按 AI 天数排序与"上榜次数-热度"预期不符的问题

  - `formatNetInflow`：净流入为 0 时显示 `--`（与 Web 前端一致，moneyflow 缺失时后端回填 0，避免显示误导性的"0万"）

### 验证

- vue-tsc 零新增错误（event-chain 8 个既有错误与本次无关）；用线上数据模拟新排序，顺序符合上榜次数→热度降序

### 配套（后端 app-api，同批）

- `applyDualRankings` 短线榜排序对齐 + `getLatestDailyMap` 最近交易日窗口 3→10 天（修复周一凌晨 moneyflow 取空导致净流入全 0，见 app-api changelog）

***

## \[changer] 2026-08-16 — 对话卡死恢复止血（问题 20 R3）：WS 发送 idle 超时兜底

**开发者**: 37588

### 修复

- `src/shared/utils/useChatStream.ts`：WS 发送后 idle 静默段超时兜底——`_STALL_TIMEOUT_MS=1800_000`（30min 校准期，正式值按首周 P95）+ `_STALL_CHECK_INTERVAL_MS=10_000` 间隔检查 `lastActivityAt`；超时落 assistant「生成超时，请稍后重试」+ 复位 streaming + 发 `{type:"stop"}` 联动后端 finalizing 护栏（不误杀将成之轮）+ 结算 send promise；`finishRun`/`abortPendingSend`/`_testReset` 清理定时器

- `src/shared/utils/useChatStream.spec.ts`：新增 stall 超时 describe 4 用例（超阈值落超时消息/事件刷新不误触发/done 清理定时器/校准期常量断言 1800000）

### 验证

- spec 46/46 + 全量 vitest 无新增失败（8 既有=基线）+ vue-tsc 改动文件 0 错误

### 配套（后端 agent-py，同批）

- ws.py RuntimeError 捕获 + ChatTaskManager finalizing 护栏/660s 兜底（见 agent-py changelog）

***

## \[changer] 2026-08-15 — App 语音输入录音格式 mp3 → wav（修复真机 start 抛错「录音失败」）

**开发者**: 37588

### 背景

云打包真机复测：点击麦克风显示「正在聆听」后立即弹「录音失败，请重试」——`manager.start({format:'mp3'})` 同步抛错（部分 Android ROM 缺 libmp3lame 编码器，mp3 录音不可靠）。

### 修复

- `src/shared/utils/speechInput.ts`：App 端录音 `format: 'mp3'` → `format: 'wav', sampleRate: 16000`（uni-app App 官方支持 wav 免额外插件；与后端火山 ASR format/rate 对齐）；上传 `Content-Type: audio/mpeg` → `audio/wav`；`AppRecorderManagerLike.start` 签名支持 `sampleRate`

### 验证

- `speechInput.spec.ts` 19/19（新增「wav + 16kHz 启动」断言）

- vue-tsc 无新增错误、`uni build -p h5` 通过

### 配套（后端 aistock-app-api，同 PR 窗口）

- `VolcAsrService` `audio.format` 'mp3' → 'wav'；`/api/agent/asr` express.raw type 'audio/mpeg' → 'audio/wav'；asrController/测试同步

***

## \[changer] 2026-08-15 — 修复 App 真机语音输入不可用：manifest 补录音能力 + 壳层同步异常防护

**开发者**: 37588

### 背景

App 云打包真机测试发现：点击语音输入按钮弹系统提示后无法录音回填。正反辩论定位为两条链路叠加：

1. `manifest.json` 未配置录音能力（`modules` 缺 Record、Android permissions 缺 `RECORD_AUDIO`、iOS 缺 `NSMicrophoneUsageDescription`）→ 云打包 APK 运行时录音模块缺失弹原生提示；
2. 代码级缺陷：`handleMicTap` 在 try 外同步调用 `startSpeechRecognition()`，壳层 `getAppDeps`/`bridgeRecorder` 无异常防护 → 录音管理器抛错时按钮卡死无提示。

### 修复

- `src/manifest.json`：

  - `app-plus.modules` 新增 `"Record"`（录音模块，云打包必需）

  - Android `permissions` 新增 `android.permission.RECORD_AUDIO`

  - iOS `distribute.ios.privacyDescription` 新增 `NSMicrophoneUsageDescription`（"用于语音输入"，防 iOS 无描述直接崩溃）

- `src/shared/utils/speechInput.ts`：

  - `appRecognize` 对 `deps.getRecorderManager()` 增加 try/catch 防护（同步异常转错误态，Promise 永不 reject，不炸穿调用方）

  - `getAppDeps` 壳层整体 try/catch（`uni.getRecorderManager()` 异常时返回 null 走错误降级）

### 验证

- `speechInput.spec.ts` 18/18 通过（新增 1 个 G2 防护测试：getRecorderManager 同步抛错 → 错误态，不 reject）

- 全量 vitest 与 vue-tsc 无新增失败（insight-detail/TraceabilityPage 8 个失败为既有基线，stash 验证）

- `uni build -p h5` 构建通过

### 待办（组长）

- 重新云打包 APK（含 Record 模块 + RECORD\_AUDIO）

- 后端配置 `VOLC_ASR_APPID/TOKEN/CLUSTER` 火山凭证（否则录音后上传 503）

***

## \[master] 2026-08-15 — 打包 App 无后端数据修复：API/WS 地址 App 端兜底线上（条件编译）

**开发者**: Aria

### 修复

- `src/shared/utils/constants.ts`：`API_BASE_URL` / `WS_BASE_URL` / `AGENT_WS_BASE_URL` 改为条件编译——App 端（APP-PLUS）env 缺失时兜底线上地址（`https://gupiao-api.yaozhineng.com`），H5/小程序保持相对路径/本地兜底；修复 HBuilderX 云打包时 env/.env.production 未注入导致 App 内请求退化相对路径 `/api`、全部接口无数据

- `src/shared/api/request.ts`：请求 baseURL 同上加条件编译，App 端兜底线上

- `src/shared/components/FloatingPodcast.vue` / `PodcastCard.vue`：播报音频完整 URL 拼接由 `import.meta.env.VITE_API_BASE_URL || '/api'` 改为引用 `API_BASE_URL`（App 端不再拼出相对路径导致音频无法播放）

- `src/modules/favorites/pages/monitor.vue`：异动提醒 WebSocket 地址改用 `WS_BASE_URL`（App 端连线上而非 localhost）

- `src/shared/api/modules/agent.ts`：异动 AI 解读 SSE URL base 改用 `API_BASE_URL`

***

## \[master] 2026-08-14 — 风口详情页层级流向图：行业板块无 related 节点布局修复（补记 05b2b7b）

**开发者**: changelog

### 修复

- `src/modules/market/pages/sector-detail.vue`：行业板块（881 前缀）经 `mapIndustryToChain` 取上下游，`flow_data` 无 related 节点时旧布局不分配节点位置导致流向图只剩主节点——`flowChartSvg` 对齐 Web 端 WindLeaderPanel：`hasRelated` 分流，无 related 时以主节点为枢纽（hubIds=`[mainNode.id]`），upstream/downstream 从主节点下方居中排列

***

## \[changer] 2026-08-14 — 大盘溯源页预判卡片数据源切换为预判记录 + 已跳过状态展示

**开发者**: changelog

### 修复

- 大盘溯源页预判卡片空态（数据源从复盘报告内嵌字段切换为预判记录，按溯源报告定向查询）

### 新增

- 预判卡片空态占位（生成中提示/今日暂无预判数据）

- 预判详情页与历史列表支持"已跳过"状态展示（已跳过标签，不渲染到期档位结果）

### 改进

- 预测接口失败降级：不影响复盘报告主内容展示

- 历史列表本地统计与后端口径对齐（已跳过记录单独计数）

***

## \[master] 2026-08-14 — 风口龙头：统计格 3 列（去领涨股）+ 龙头股分档展示（长线=趋势龙头/短线=短线领涨）

**开发者**: Aria

### 改进

- `src/modules/market/pages/leaders.vue`：

  - 统计格 `:columns` 4→3（今日涨幅/均涨幅/净流入），移除"领涨股"格及对应 `:deep` 第四格样式

  - 龙头股行新增档位标签 `.leader-mini-tag`（长线=「趋势龙头」/短线=「短线领涨」）

  - `getTopStocks` 分档数据源：长线档优先 `long_leader` → `leading_stock_info` → `main_stocks`（评分降序去重）；短线档优先 `leading_stock_info` → `long_leader` → `main_stocks`

- `src/modules/market/pages/sector-detail.vue`：统计格 `:columns` 4→3，移除"领涨股"格

- `src/shared/api/modules/stock.ts`：`WindLeaderSector` 接口新增 `long_leader?: WindLeaderStock | null`

***

## \[changer] 2026-08-13 — 对话体验优化：回答流式显示与报告详情

**开发者**: 37588

### 新增

- 回答内容流式显示：AI 回答按内容分节渐进呈现（配合打字机动画）；生成中断时保留已生成内容并追加「已停止生成」提示

- 深度分析报告详情页：点击对话中的深度分析摘要卡「查看详情」或深度分析结果卡，进入完整报告详情（结论 + 全文 + 风险提示）；报告缺失/过期展示对应空态

### 改进

- 深度分析摘要卡保留展开/收起，新增「查看详情」入口；深度分析结果卡支持整卡点击跳转

- 生成中断后的重试入口与操作栏显示保持正确

> 代码验收通过（待生产验证）。

***

## \[changer] 2026-08-13 — 对话体验优化：空态引导 / 快捷追问 / 滚动交互

**开发者**: 37588

### 新增

- 新会话空态欢迎页：进入对话时展示 AI 能力范围与示例问题（大盘/个股/资金/对比/新闻/科普），点击即发送，可一键关闭（关闭状态本地持久化）

### 改进

- 引导追问按钮化：AI 回复末尾的「你可以问我：…」引导句渲染为可点击快捷追问，点击直接发送；无法可靠解析时保持纯文本展示

- 对话滚动交互优化：AI 生成期间用户上滑可自由翻看历史（自动暂停滚动跟随），底部「回到最新」按钮一键回到最新内容并恢复跟随

***

## \[junliang] 2026-08-06 — pages.json 路由重构回滚：恢复被删页面路由 + 删除死文件

**开发者**: Aria

### 修复

- `src/pages.json`：回滚非自选股洞察相关的路由重构——恢复被误删的页面路由（trend-score 系列 / reports / report-detail / traceability / sector-detail / hot-burst-report / briefing-detail）及原 style 配置，修复这些页面的跳转失效（如洞察页趋势股评分卡片、业绩页 redirectTo reports、长线风口板块详情、首页大盘溯源）；仅保留洞察改动（stock-trace 路由替换为 insight、新增 insight-detail）

### 清理

- 删除死文件：`src/modules/favorites/pages/stock-trace.vue`（路由已替换为 insight、无跳转引用）、`src/modules/user/pages/icon-gallery.vue`（无路由注册、无跳转引用）

***

## \[junliang] 2026-08-06 — 异动监控接入自选股洞察 + 提醒tab更名"自选股洞察"

**开发者**: Aria

### 改进

- `src/modules/favorites/pages/monitor.vue`：异动监控数据源从已停用的 stock\_trace 切换到自选股洞察 API，卡片展示主因 / 置信度（高置信/待验证）/ 日期，点击进入洞察详情页；移除"全部/大涨/大跌"筛选分栏，所有异动事件直接平铺展示；"立即检测"改为刷新列表（洞察由后端 cron 周期采集）

- `src/modules/favorites/components/AlertContent.vue`：底部"提醒"tab 的"异动捕手"模块更名为"自选股洞察"，数据源切换为洞察 API，列表展示自选股涨停雷达归因事件（股票 + 主因 + 日期），点击事件进洞察详情、点击模块标题进异动监控页

***

## \[master] 2026-08-06 — 风口龙头 leaders 页面修复（短线板块截断/次数口径/移除 cycle 标签）

**开发者**: Aria

### 修复

- `leaders.vue`：`getWindLeaders(10)`→`(20)`——后端双榜（长线榜 top8 + 短线榜 top8）长线在前，limit=10 截断导致短线档只剩 2-3 个板块

- `leaders.vue`：上榜次数按档位显示（新增 `boardCount`）——短线档显示近 20 日 `freq20`、长线档显示近 60 日 `frequency`（原先统一显示 60 日 frequency，短线次数超 30 次）

### 改进

- `leaders.vue`：删除 cycle 三态标签展示（长线风口/短线风口/长线+短线 Tag），`cycle` 字段仍用于双榜分流

***

## \[changer] 2026-08-06 — ChatAgent 会话用量徽标 + 单轮用量进气泡 + 气泡消失修复 + HTTP 降级 token\_usage + WS 端口对齐 8080

**开发者**: Aria

### 新增

- 会话列表 token 用量徽标（`sessions.vue`）：本地 `sessionUsage` 优先 + 服务端 `getChatSessionUsage` 补足（未登录也显示本地用量）；`sessionUsageMerge.ts` 纯函数合并（本地优先，服务端仅补缺失会话，不数值相加避免翻倍）

- 聊天气泡底部单轮用量文本（`index.vue`）：左侧 N tokens · 右侧深度分析按钮；移除底部 `<UsageBar />`

- `ChatMessage` 类型扩展 `tokenUsage?`/`cards?`；`agentApi.getTokenUsageSummary()`

### 修复

- 气泡消失根因（`useChatStream.ts`）：Pinia store 实例上访问 computed 被自动解包成普通值 → 消费方单获陈旧数组快照 → v-for 永不更新；改用 `storeToRefs(chatStore)` 暴露响应式 ref

- HTTP 降级路径 token\_usage 透出（`useChatStream.ts`）：降级分支 `appendMessage` 透出 `tokenUsage: result.token_usage`（此前恒 undefined）

- `sendMessage` 超时 15s→20s（非流式跑完整 graph \~50s 会超时无回复）

- `deleteSession` 同步清理 `sessionUsage` 残留（防幽灵徽标）

### 改进

- `env/.env.development` + `env/.env.example`：`VITE_AGENT_WS_BASE` 端口 `8000`→`8080` 对齐 agent-py 新端口

### 验证

- vitest 19 文件 98+ 用例全绿；vue-tsc 0 错误

- 浏览器实测气泡用量 + 会话徽标均正常显示

***

## \[changer] 2026-08-12 — 语音容错输入侧（Phase 4-2 Task 2）

**开发者**: 37588

### 新增

- `src/shared/utils/speechInput.ts`：语音识别平台分流封装——H5=Web Speech API（Chrome/Edge 启用，Firefox/Safari 降级「语音输入仅支持 Chrome 浏览器」）；小程序=微信同声传译插件 WechatSI（`requirePlugin` 不可用时降级不崩溃）；App=v1 降级「当前版本暂不支持语音输入」；状态机 idle/recording/recognizing/error；`startSpeechRecognition()`（可编辑回填、不自动发送）+ `isSpeechInputSupported()` + `stopSpeechRecognition()`

- `src/pages-sub-app/chat/index.vue`：输入栏麦克风按钮（仅支持平台显示，SvgIcon mic-line）；tap 切换录制（点击开始聆听/再点结束）；识别文本回填 `inputText`（可编辑），失败 toast 轻提示不阻塞文本输入；聆听中按钮 active 高亮 + toast 指示

- 单测：`speechInput.spec.ts`（12 例，依赖注入核心：H5 成功/不支持/onerror/空文本/提前结束、MP 成功/插件缺失/tap 切换/onError/空文本、APP 降级）；`index.spec.ts` 新增 3 例源码守卫（麦克风按钮仅支持平台显示、回填不自动发送、失败提示无 TTS）

### 待办（部署）

- 小程序真机验证需在微信公众平台「设置→第三方服务→插件管理」添加 WechatSI 插件 + `manifest.json` `mp-weixin.plugins.WechatSI` 声明（version 与后台一致，社区反馈 0.3.x 较稳）；本任务不改 manifest（代码已做插件缺失降级）

- 后续增强：后端 ASR（腾讯云 0.017 元/分/讯飞 0.0133-0.0825 元/分）替代 App 端降级

> 验证：speechInput.spec 12/12 + index.spec 16/16 + vue-tsc 0 + build:h5 / build:mp-weixin 通过。

***

## \[changer] 2026-08-11 — Phase 2 断点续传（问题 15）+ 打断/停止/重试 + 遗留补丁

**开发者**: 37588

### 新增

- `src/shared/utils/useChatStream.ts`：socket 模块级单例（页面 onUnmounted 不再 disconnect，后台生成继续）；`hasPendingRun()` / `resume()` / `isConnected()`（onShow 回页自动续跑，resume\_status none 自动重发最后一条 user 消息兜底）；`stop()` / `retry()` / `hasStoppedRun()`；handleWsMessage 新增 resume\_status / stop\_status / cancelled 分支（本地兜底落消息 + 去重）

- 遗留补丁：stop\_status 置 doneReceived（防后端 stop 后迟发残留 text/done）；resume 轮断连结算（模块级 resumeInFlight 标记——断连只结算 streaming、不落错误消息，保留 pending 供 onShow 再 resume）

### 改进

- `src/pages-sub-app/chat/index.vue`：onShow 自动 resume 续跑；生成中「发送」替换为「停止」（isStreaming 联动）；error/cancelled 终态气泡显示「重试」；deep-btn 守卫排除 '已停止生成'（cancelled 不渲染深度分析按钮）

- 跨仓库契约：agent-py 同批新增 resume/stop 控制消息（WS 事件协议/DONE 负载字节不变，纯增量）

### 文档

- AGENTS.md / src/modules/chat/AGENTS.md：useChatStream 断点续传 + 打断/停止/重试说明

> 验证：useChatStream.spec 24/24 + vue-tsc 0 + build:h5 ok；vitest 全量回归失败集一致（FloatingPodcast flake 重跑 2/2）；整分支 review Ready to merge。

***

## \[changer] 2026-08-11 — P0 身份鉴权（Phase 1a）

**开发者**: 37588

### 改进

- `src/shared/api/modules/agent.ts`：`createAgentWebSocket` URL 追加 `?token=`（app-api 桥接握手鉴权）；`sendMessage` 删除 user\_id 字段（服务端注入）；删除未使用的 useUserStore import

- `src/shared/utils/useChatStream.ts`：`send` 删除 user\_id 字段；新增断连结算（4401/连接断开时结算挂起 send，走错误提示，不挂起 streaming）

### 文档

- AGENTS.md / src/modules/chat/AGENTS.md：user\_id 服务端注入约束更新

> 发版约束：须在网关 WS 路由已指向 app-api 之后发布；此前前端 WS 仍直连 agent-py，删除 user\_id 会导致登录态 WS 不落库不计费。

***

## \[changer] 2026-08-10 — 市场洞见页新增影响持续性预判卡片

**开发者**: 37588

### 新增

- `src/modules/analytics/components/MarketTracePrediction.vue`：影响持续性预判卡片（预测状态 → 三档预判气泡标签 → 演化路径时间轴 → 风险因素），样式对齐同页 MarketTracePredictionValidation.vue

- `src/shared/api/modules/agent.ts`：`MarketTracePredictionHorizon/Risk/Step/Prediction` 类型 + `MarketTraceTrace.prediction`

- `src/modules/analytics/utils/marketTraceReview.ts`：`toPredictionPresentation` 防御性提取（prediction/evolutionSteps/horizons 校验，非法返回 null）

### 改进

- `src/modules/analytics/pages/traceability.vue`：预判对照卡片后插入预测卡片（prediction 为 null 时不渲染，兼容旧报告）

- 演化路径时间轴优先后端结构化 `evolution_steps`（含档位标签），旧记录回退 narrative 按标点拆分

- 三档预判气泡化：方向（看多红/看空绿/中性蓝）+ 置信度（置信高/中/低）胶囊标签，对齐个股详情关键词气泡

### 测试

- `marketTraceReview.spec.ts` 新增 5 用例（prediction 提取三态 + evolution\_steps 映射 + 旧记录兼容），15 通过

***

## \[changer] 2026-08-10 — B2.1 历史预测跟踪页面（列表/详情/入口）

**开发者**: 37588

### 新增

- `src/shared/api/modules/prediction.ts`：`predictionApi.list/detail` + `PredictionRecord/PredictionStats/PredictionListResponse` 等类型

- `src/modules/analytics/utils/predictionHistory.ts` + `predictionHistory.spec.ts`：状态纯函数（单档/整体/命中率口径，6 测试）

- `src/modules/analytics/pages/prediction-history.vue`：预测验证列表页（命中率统计栏 + 全部/进行中/已结束筛选 + 预测卡片含 prediction\_status 与三档进度）

- `src/modules/analytics/pages/prediction-detail.vue`：预测详情页（复用 MarketTracePrediction + 新增验证结果区）

- `src/modules/analytics/components/PredictionVerification.vue`：逐档位验证结果组件

### 改进

- `src/modules/analytics/pages/traceability.vue`：右上角「预测验证」入口（#header-right 插槽）

- `src/pages.json`：注册 prediction-history / prediction-detail 路由

- `src/modules/analytics/utils/marketTraceReview.ts`：导出 `toPredictionPresentation`（详情页复用）

### 测试

- analytics node:test 38/38；tsc/vue-tsc 0 错误；build:h5 成功

***

## \[master] 2026-08-08 — 首页异动捕手模块恢复列表展示（日期并入描述行）

**开发者**: Aria

### 改进

- `src/modules/favorites/components/AlertContent.vue`：异动捕手列表由 `InsightAlertCard compact` 卡片换回 `ListCell` 列表（与个股情报模块同款）：标题=股票名、描述=主因归因文案、prefix=涨跌 Tag（涨红/跌绿）

- 日期（MM-DD）并入描述行（"主因：xxx · 08-07"），移除右侧独立 value 与 `.capture-time` 样式；`.capture-list` 与 `.intel-list` 样式合并统一（紧凑行距 + 单行截断 + 空行占位等高）

### 测试

- `src/modules/favorites/components/AlertContent.spec.ts`：断言由 InsightAlertCard 改为 ListCell（标题/描述/涨跌 Tag type/点击跳转），4 用例通过

