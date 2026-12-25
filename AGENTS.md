# AGENTS.md - aistock-app-frontend

> 本文档是 **AI 开发助手的入口地图**，开发时 AI 必读。
>
> **与 README.md 的分工**：
> - `README.md` 面向人类开发者，介绍项目全貌、快速开始、技术栈（"是什么、怎么跑起来"）
> - `AGENTS.md`（本文件）面向 AI 开发助手，聚焦模块架构地图、开发规范、硬约束、扩展流程和 API 契约（"怎么开发、开发时必须遵守什么"）
>
> **新增模块 / 页面 / API 时必读**：本文件第 4 节（开发规范）和第 5 节（关键约束）。
> 各子模块有独立的 `AGENTS.md`（`src/modules/<模块>/AGENTS.md`），说明该模块的功能、页面、组件和依赖。

## 开发智能体行为规范（跨工具通用，最高优先）

> 本规范约束所有开发智能体（Trae Work / WorkBuddy / Codex 等），工具配置各异，但以本文件为唯一事实源。完整规划见 aistock-agent-py 仓库《架构可观测与开发规范规划》。

### 流程铁律（spec-driven：先画图再动手）

1. **spec 触发门槛**：大任务（新页面/跨模块/跨仓库/新功能/改契约）写完整 spec（目标+阶段+验收+依赖+红线）→ 人审 → 拆 plan → 逐 phase 执行；中任务（新组件/接口/单模块重构/涉及≥3文件或跨层）写轻量 spec（目标+验收+影响面）→ 人审；小任务（改文案/配置/单文件 bug）免 spec，做完说明。判定：≥3 文件 或 跨层 或 改契约/flag → 至少按中任务。
2. **spec 必须人审**：中/大任务的 spec 写完须人工 review 通过后才能进入 plan/编码。禁止跳过 spec 直接编码；禁止「分析完直接给最容易实现的改动」。
3. **一次只改一个维度**：prompt / 工具集 / 预算 / 循环策略 / 契约 分开改，一次一个可归因维度。

### 改动影响矩阵（牵一发同步动哪里）

按变更类型的必查项：
- 改契约 → contracts + registry.lock 重生成 + TS 类型 + 消费端 + 回放 fixture + 版本号
- 改数据源 → data_client + 上游接口 + 降级 + 缓存 key + 时间口径
- 改 flag → config + 回放是否受影响 + 灰度 + env.example
- 改接口/路由 → app-api internal/public + data_client + 前端 api 模块 + 本文件接口表
- 改前端组件 → 组件库优先 + 两端(app-frontend/frontend)是否同步 + Design Token
- 改 DB 迁移 → 脚本 + owner 权限 + 回滚 + 两侧读写
- 移动文件/改层归属 → import 路径 + 分层适应度测试 + 目录树 + 红区守卫

### 强制人审清单

以下改动必须人工 review 后才能合并：认证鉴权(JWT/登录) / DB 迁移·改表·删数据 / 红区契约 / 删除类改动 / 生产配置(.env.production·pm2·deploy) / 支付·PII·隐私 / 跨仓库契约变更。

### 验证与完成

- 每个 phase 结束先跑验证再进入下一个；声称「完成/通过/修复」前必须贴真实命令输出或 CI 绿，禁止「我这边通过」。
- 禁止删除/跳过/放宽测试来变绿。小任务用 git diff 作证；中/大任务跑 tsc/pytest/lint。

### 文档完成状态标记（spec / plan 强制）

> 目的：让后续会话一眼区分「已完成 / 进行中 / 未开始」的 spec，避免重复做或漏做。

1. **文件头状态块**：spec / plan / 执行包 / 未接线清单 / 盘点报告等任务型文档，标题下方必须写：
   - `> 状态：✅ 已完成（YYYY-MM-DD，证据：<测试命令/commit/PR>）`
   - `> 状态：🚧 进行中（已完成 X/Y；下一步：<...>）`
   - `> 状态：⏳ 未开始`
2. **完成即打勾**：每完成一个任务/阶段/清单项，立即在对应标题或列表项后加 `✅`，并补完成日期与证据（命令输出 / commit / PR）。
3. **部分完成**：文件头标 `🚧 部分完成`，正文分「已完成 / 未完成」两段；禁止只改正文不更新文件头。
4. **证据门槛**：没有验证命令输出或可观察状态，不得打 ✅（遵循 `verification-before-completion`）。
5. **废弃项**：标 `❌ 已废弃` + 一行原因，保留历史，禁止直接删除让文档「看起来完成」。
6. **同步**：状态变化时同步更新 `docs/00-文档地图.md` / `CHANGELOG.md`（若该仓库存在）。

### 机器门禁 vs 提示词

- 机器硬卡（绕不过）：红区无 packet 拒绝、lint/type/test 必过、secret 扫描、禁 `git add .`、PR 必贴验证输出、`verify_change_scope` 超 allowlist 拒绝。
- 提示词规范（靠人审，不硬卡）：spec 流程、优先级、大白话总结、遇阻决策；不能机器卡的靠模板+检查清单兜底。

### 优先级与遇阻

- 优先级：P0 阻断故障 > P1 证据/正确性 > P2 体验 > P3 技术债；一个 PR 只做一件事。
- 遇阻：停下 + 报告 + 给选项；禁止自行降级/绕过/反复硬跑同一失败；拿不到证据标「未核实」。

### 依赖规则

新增第三方依赖需人批准 + 锁版本 + 记录用途；优先用已有；不引不审计的包。

### 分支与合并

feature 分支开发；合并前 CI 绿 + 至少 1 人 review；敏感改动走「强制人审清单」。

### 收尾总结五段式

每次任务收尾用大白话 + 打比方讲清：做了什么 / 为什么 / 影响哪层 / 打个比方 / 待你确认的。

### 反模式（禁止）

- 禁止猜：拿不到代码/数据证据就标「未核实」，不编造。
- 禁止降级目标：实现与目标冲突时改架构，不改目标。
- 禁止堆砌字段行话而不解释；必须让人看得懂在做什么。

## 1. 项目概述

AiStock App 前端，基于 uni-app + Vue 3 + TypeScript，一套代码覆盖 App / H5 / 小程序三端。后端为 aistock-app-api。H5 用于 App 预览，必须具备完整的 App 功能（无功能阉割）。

## 2. 模块架构地图

### 三层结构 + 分包

| 层 | 目录 | 职责 | 维护规则 |
|----|------|------|---------|
| 共享层 | `src/shared/` | API 接口、Pinia Store、全局组件、工具 hooks、类型定义、全局样式 | 组长维护，模块只读引用 |
| 业务模块层 | `src/modules/` | 各业务功能模块，每人负责一个 | 模块间解耦，禁止互相引用 |
| App 分包 | `src/pages-sub-app/` | App 专属功能（早点听、持仓、事件链、估值、复盘、晨报、AI 对话） | `#ifdef APP-PLUS` 包裹 |
| 小程序分包 | `src/pages-sub-mp/` | 小程序专属功能（微信智能体） | `#ifdef MP-WEIXIN` 包裹 |

### 业务模块

| 模块 | 目录 | 功能范围 | 子模块 AGENTS.md |
|------|------|---------|-----------------|
| 首页 | `modules/home` | 早点听、市场概览、长线风口、异动捕手 | [home/AGENTS.md](./src/modules/home/AGENTS.md) |
| 自选股 | `modules/favorites` | 自选股列表、特别提醒、股票详情、搜索、异动监控 | [favorites/AGENTS.md](./src/modules/favorites/AGENTS.md) |
| AI 对话 | `modules/chat` | 聊天页、Skill 按钮、流式对话、分析报告展示、会话管理（P9 多会话）、深度分析报告详情页（批次 2，2026-08-13：`pages/chat-report-detail.vue`，对话内深度卡跳转查看完整报告）、**追问面板（回答后底部建议追问 + 输入框，questions 结构化下发，2026-08-26）**、**重大事件时间线（`pages/event/timeline.vue`：单一时间轴不分 tab；**历史段**=事件传导列表「≥4 星且非纯行情」按传导时间 `publishTime` 分组、**未来段**=实体接口 `/api/agent/event/timeline`（date > 今天），双源合并，2026-10-02）** | [chat/AGENTS.md](./src/modules/chat/AGENTS.md) |
| 行情 | `modules/market` | 龙头股、重磅消息、板块标签、异动捕手、长线风口 | [market/AGENTS.md](./src/modules/market/AGENTS.md) |
| 业绩分析 | `modules/analytics` | 业绩预测、业绩报告列表、财报详情 | — |
| 用户 | `modules/user` | 个人中心、登录设置、更新日志 | [user/AGENTS.md](./src/modules/user/AGENTS.md) |
| 资讯 | `modules/news` | 公告、新闻详情 | [news/AGENTS.md](./src/modules/news/AGENTS.md) |
| 节奏大师 | `modules/rhythm` | 节奏状态卡详情页 + 首页入口卡片 | [rhythm/AGENTS.md](./src/modules/rhythm/AGENTS.md) |
| 恐贪指数 | `modules/fear-greed` | 情绪温度面板（半圆仪表盘 + 历史走势）+ 波段操作节奏入口卡 | [fear-greed/AGENTS.md](./src/modules/fear-greed/AGENTS.md) |

### App 专属分包（pages-sub-app/）

| 页面 | 文件 | 说明 |
|------|------|------|
| 早点听 / 简报 | `briefing/index.vue` / `briefing/prototype.vue` | 晨报/午间报/晚报三 Tab（午间报=盘中报，2026-08-24）。三时段统一消费 `briefing.v1` 信封：`agentApi.getBriefing(slot,date)`（`/api/agent/briefing/:slot/:date`，无 mock 分支）+ `components/BriefingView.vue` 渲染，共享壳 `BriefingAudioBar|BriefingHighlightCard|BriefingSectionList`，晚报专属 `EveningMarketIndexCard|EveningSectorsCard` 由信封 `evening_extras` 驱动。晨/晚报：音频入口 + 结构化洞见，点击音频条进详情页；午间报：盘中研判 summary + 机会/风险对位（schema 2.1；老数据回退段落流），「查看完整报告」跳 agent-report。非交易日/当日无报告自动向前回退最近可用报告（最多 7 天）并标注日期。音频纳入全局播报互斥（podcast store acquireExternal）。`briefing/prototype.vue` 为三 Tab 预览页，同样读真实接口。 |
| 持仓管理 | `portfolio/index.vue` | 持仓分析 |
| 事件传导链 | `event-chain/index.vue` | 事件传导链路可视化 |
| 估值分析 | `valuation/index.vue` | 个股估值 |
| 交易复盘 | `review/index.vue` | 新旧链回放对照（G13，只读 `review_rerun`）：日期、现象变化、旧链/新链 status/主因/候选数/证据数/回改次数/摘要；入口在个人中心「交易复盘」。**不得读/覆盖当日生产 review 行**。每张卡片底部「查看研判详情」→ `uni.navigateTo('/pages-sub-app/review/judgment?date=...')`（任务 7，2026-12-19） |
| 研判详情 | `review/judgment.vue` + `review/judgmentDisplay.ts` + `review/components/FiveQuestionsPanel.vue` + `review/components/JudgmentRefutationBlock.vue` | 任务 7 前端研判详情页（FB-1~FB-8 + 反对意见）：读 `reviewReportApi.getByDate(date)`（`GET /agent/report/review/:date`）的 `content.five_questions`；固定五问（缺失补占位）/Q3 主动不答（过滤 `official_release_proof_unavailable` 机器码）/Q2 链条（仅确定性 `transmission_depth.chain` 画节点+箭头，无 chain 不编造、仅 1-2 环才提示不足 3 环）与深度三档（fact 提示「分析较浅」）/Q4 固定三小块 + Q4 的 claims 同样拦截精确百分比（FB-6）/来源与 `parent_judgment_ids` 血缘/五问分歧；反对意见块四态 + 覆盖范围 + 逐条反证 + 替代解释（无绿勾），`invalid_if.verify_at` 转上海时间；旧报告无 `five_questions` 显示「该日研判暂无五问数据」空态；`date` 入参校验 `YYYY-MM-DD`，`payload.date` 与请求日不一致时显示「当日暂无研判，当前展示最近一份：{date}」提示条（2026-12-19 审查修复：Q4 claims 拦截 / 无 chain 不画箭头 / 日期错配提示 + excluded `time`/verify_at 格式化） |
| AI 对话 | `chat/index.vue` | App 专属 AI 对话（含 AI 思考过程卡片 ReasoningCard，P3-fix；流式过程实时思考链渲染 `streamingReasoning`，P3-fix-2；标题旁「会话」入口 + onLoad 自动建会话 + 首次用户消息 fire-and-forget upsert，P9） |
| 会话管理 | `chat/sessions.vue` | 会话列表页（P9，pages.json 注册于 chat/index 后）：新建/切换/删除 + 相对时间 + 当前会话高亮 + 空态；仅登录时 onShow 拉 server 列表合并（`syncSessionsFromServer`） |

> 分包页面除 `briefing/index.vue`（已实现）外，其余为占位实现，待后端 Agent/Skills 完成后对接。
> 主包 `modules/chat/pages/agent-report.vue` 为通用分析报告展示页，被 leaders.vue 和 hot-burst.vue 跳转调用。

## 3. 目录结构速览

```
src/
├── main.ts              # 入口文件
├── App.vue              # 根组件
├── env.d.ts             # 环境变量类型声明
├── pages.json           # uni-app 页面路由配置（主包 + 分包）
├── shared/              # 共享层（组长维护）
│   ├── api/
│   │   ├── request.ts   # HTTP 请求封装（基于 luch-request，兼容 axios API）
│   │   └── modules/     # API 模块（按功能拆分）
│   │       ├── agent.ts    # Agent 反代（/api/agent/*）
│   │       ├── auth.ts     # 认证
│   │       ├── briefing.ts # 早晚报结构化
│   │       ├── event.ts    # 事件传导链
│   │       ├── news.ts     # 新闻资讯
│   │       ├── portfolio.ts # 持仓
│   │       ├── prediction.ts # 历史预测跟踪（B2.1）
│   │       ├── push.ts     # 推送
│   │       ├── stock.ts    # 股票行情
│   │       └── valuation.ts # 估值
│   ├── store/           # Pinia 状态管理
│   │   ├── index.ts     # Store 入口
│   │   └── modules/     # Store 模块（按功能拆分）
│   │       ├── app.ts       # 应用状态
│   │       ├── chat.ts      # 对话状态（P9 多会话：sessions 列表 + messagesBySession 分桶）
│   │       ├── favorites.ts # 自选股状态
│   │       ├── market.ts    # 行情状态
│   │       ├── portfolio.ts # 持仓状态
│   │       └── user.ts      # 用户状态
│   ├── components/      # 全局组件
│   │   ├── SvgIcon.vue     # SVG 图标组件（统一图标方案）
│   │   ├── PageCard.vue    # 页面卡片容器（主tab页用）
│   │   ├── SubPageCard.vue # 子页面卡片容器（子页用，含返回+scroll+ChatBar）
│   │   ├── GlobalChatBar.vue # 全局聊天栏
│   │   ├── AppBottomBar.vue # 底部导航栏
│   │   ├── Card.vue / Button.vue / Avatar.vue # 基础组件
│   │   ├── RadarChart.vue  # 雷达图
│   │   ├── RelationGraph.vue # 关系图谱
│   │   ├── LoadingState.vue / EmptyState.vue # 状态组件
│   │   └── svg-cache.ts    # SVG 缓存
│   ├── utils/           # 工具函数和 hooks
│   │   ├── layout.ts        # 布局工具（底部固定栏高度计算，含安全区补偿）
│   │   ├── useAuth.ts         # 认证 hook
│   │   ├── useFavorites.ts    # 自选股 hook
│   │   ├── useChatStream.ts  # 对话流 hook（WS 为主，HTTP 降级；send 支持 forceDeep，DONE 重组 execSteps/lastDeepReport，P3；订阅 reasoning 事件按节点聚合为 reasoningSteps，P3-fix；currentRunReasoning 改 ref + return 新增 streamingReasoning 流式实时思考链，P3-fix-2）
│   │   ├── buildExecTree.ts  # WS 事件流 → 执行细节层级树纯函数（D21，P3）
│   │   ├── useStockCycle.ts   # 股票周期 hook
│   │   ├── useWebSocket.ts    # WebSocket hook
│   │   ├── useTimer.ts        # 定时器 hook
│   │   ├── usePushNotification.ts # 推送通知 hook
│   │   ├── useStockAlerts.ts  # 首页自选股消息卡 composable（stock-trace 异动 + 通知 5 类消息两源合成，按股票聚合为卡片；叉掉记录 symbol→时刻 持久化，出现更新消息后卡片重现）。**仅当前登录用户自选股才弹（2026-12-24）**：未登录 / 自选股数据未就绪（favoritesStore.hasCurrentData() 为 false）/ symbol 不在 favoritesStore.stocks → 不弹；未登录时 fetchRecent 直接跳过（后端 /cn/favorites/movements 对未登录会降级返回全市场异动 200，不能靠它兜登录态）
│   │   ├── constants.ts       # 常量（AGENT_WS_BASE_URL 本地开发 fallback，P3-fix-2）
│   │   ├── stock.ts           # 股票工具
│   │   ├── tradingTime.ts     # 交易时间
│   │   ├── datetime.ts        # 日期时间
│   │   ├── platform.ts        # 平台判断
│   │   ├── cardStackSwipe.ts  # 堆叠卡滑动手势纯逻辑（主轴锁定 / 跟手进度 / 切换判定 / 跟手倾斜 / 循环轮转）
│   │   ├── cache.ts           # 缓存
│   │   └── storage.ts         # 存储
│   ├── types/           # 全局类型定义
│   └── styles/          # 全局样式变量和主题
├── modules/             # 业务模块层（每人负责一个）
│   ├── home/            # 首页（pages/ + components/）
│   ├── favorites/       # 自选股
│   ├── chat/            # AI 对话
│   ├── market/          # 行情
│   ├── user/            # 用户
│   ├── news/            # 资讯
│   ├── fear-greed/      # 恐贪指数（情绪温度面板 + 波段操作节奏入口卡）
│   ├── rhythm/          # 节奏大师（节奏状态卡详情页 + 首页入口卡片）
├── pages-sub-app/       # App 专属分包
├── pages-sub-mp/        # 小程序专属分包
├── assets/icons/        # SVG 图标库（大量预置图标）
└── static/              # 静态资源
```

## 4. 开发规范

### 4.1 模块依赖规则

- ✅ `modules/*` → `shared/`（允许，通过共享层通信）
- ❌ `modules/A` → `modules/B`（禁止，模块间零直接依赖）
- ✅ 共享层由组长维护，模块负责人只修改自己的模块目录

### 4.2 新增模块流程

1. 在 `src/modules/` 下新建目录，包含 `pages/` 和 `components/`（如需要）
2. 创建 `src/modules/<模块名>/AGENTS.md`，说明功能、页面、组件、依赖
3. 在 `src/pages.json` 中添加页面路由
4. 更新本文件第 2 节的模块表

### 4.3 新增页面流程

1. 在对应模块的 `pages/` 下新建 `.vue` 文件
2. 在 `src/pages.json` 中注册页面路径
3. 更新对应模块的 `AGENTS.md`
4. App 专属页面放到 `pages-sub-app/`，小程序专属页面放到 `pages-sub-mp/`

### 4.4 新增 API 流程

1. 在 `src/shared/api/modules/` 下新增或修改 `.ts` 文件
2. 通过 `shared/api/request.ts` 的 http 实例发送请求
3. 禁止直接在组件中写请求代码，必须通过 `shared/api/modules/*.ts`
4. 更新对应模块的 `AGENTS.md`

### 4.5 新增 Pinia Store 流程

1. 在 `src/shared/store/modules/` 下新增 `.ts` 文件
2. 在 `src/shared/store/index.ts` 中注册
3. 使用 `pinia-plugin-unistorage` 实现持久化（如需要）

### 4.6 条件编译

| 指令 | 说明 |
|------|------|
| `#ifdef APP-PLUS` | App 专属代码 |
| `#ifdef H5` | H5 专属代码 |
| `#ifdef MP-WEIXIN` | 微信小程序专属代码 |
| `#ifndef APP-PLUS` | 非App环境 |

> App 专属功能用 `#ifdef APP-PLUS` 包裹，放在 `pages-sub-app/`，不能影响 H5/小程序编译。

### 4.7 页面路由配置

- 所有页面路由在 `src/pages.json` 中配置（uni-app 标准）
- 主包页面在 `pages` 数组中
- 分包页面在 `subPackages` 数组中
- 页面路径对应 `src/modules/<模块>/pages/<页面>.vue`

### 4.8 组件库优先原则（重要）

> **组件库位置**：`../aistock-component-lib/`（与本项目同级目录，仅开发时参考）
>
> **组件库定位**：设计系统参考 + 组件开发沙盒 + 预览环境。**App 前端不依赖组件库目录，可独立编译和部署。**
>
> **组件清单**：见 `aistock-component-lib/README.md`，当前 41 个组件，涵盖基础、反馈、交互、导航布局、金融业务、数据可视化、金融数据展示、AI 对话与媒体 8 大类。
>
> **设计系统**：`aistock-component-lib/design/FinDesign System · 蓝白金融设计系统.html`
>
> **Design Token**：以组件库 `src/tokens/tokens.json` 为设计真源，`pnpm sync` 会自动同步 `variables.scss` 到 app 前端 `shared/styles/variables.scss`

#### 开发新页面或新组件时的强制流程

```
1. 先查组件库 → 2. 有则复制使用 → 3. 无则先建组件库组件 → 4. 复制到前端使用
```

**Step 1 — 查组件库**：开发任何新页面前，先查看 `aistock-component-lib/README.md` 的组件清单，确认所需 UI 组件是否已存在于组件库中。

**Step 2 — 有则复制使用**：如果组件库中有对应组件，将 `.vue` 文件从组件库**复制**到 app 前端 `shared/components/`（或模块 `components/`），然后通过 `@/shared/components` 引入使用。**禁止在 app 前端重复造轮子。**

```vue
<script setup lang="ts">
// ✅ 正确：从 app 前端 shared/components 引入（组件已从组件库复制过来）
import Button from '@/shared/components/Button.vue'
import Card from '@/shared/components/Card.vue'
// 或从统一入口引入（index.ts 导出后可用）
// import { Button, Card } from '@/shared/components'
</script>
```

> **注意**：复制组件时需处理 SCSS 变量引用。推荐在 `vite.config.ts` 中配置 `css.preprocessorOptions.scss.additionalData` 全局注入 `variables.scss`，这样复制过来的组件无需逐个修改 `@import` 路径。

**Step 3 — 无则先建组件库组件**：如果组件库中没有所需组件，**必须先在组件库中创建**，按设计系统规范设计，在组件库预览环境中验证通过后，再复制到 app 前端使用。**禁止跳过组件库直接在 app 前端创建通用组件。**

创建组件库组件的规范（见 `aistock-component-lib/AGENTS.md`）：
- 标签用 `view`/`text`/`image`/`scroll-view`，禁用 `div`/`span`/`img`
- 单位用 `rpx`，禁用 `px`
- 事件用 `@tap`，禁用 `@click`
- 类名统一 `as-` 前缀
- Props 用 `withDefaults(defineProps<{}>(), {})` 写法
- 样式用 `<style lang="scss" scoped>`，首行 `@import '@/styles/variables.scss';`
- 颜色必须用 variables.scss 变量，禁用硬编码
- 图标用 SvgIcon 组件，禁用 emoji
- 组件必须是**纯 UI 组件**（props/events/slots），不含业务逻辑

**Step 4 — 复制到前端使用**：组件库组件验证通过后，通过同步脚本自动复制到 app 前端 `shared/components/`。同步脚本会自动处理文件重命名、import 路径改写和 variables.scss 同步。

#### 组件同步流程（自动化）

```
1. 在组件库中设计/修改组件
2. 运行 `pnpm sync:dry-run` 预览变更（不实际写入）
3. 运行 `pnpm sync` 执行同步（自动重命名 + 路径改写 + variables.scss 同步）
4. 在 App 前端运行 `npx tsc --noEmit` 验证类型
```

- 同步方式为「复制」而非「引用」，同步后 App 前端可独立编译部署，不依赖组件库目录
- 同步配置由组件库 `scripts/sync.config.json` 统一管理（重命名映射、排除列表、路径改写）
- Wrapper 组件（AppBottomBar/MainTabs/PageCard/SubPageCard/SubPageCard2/GlobalChatBar）和 SvgIcon 不参与自动同步，需手动维护
- 设计令牌变更时，`sync` 会自动同步 `variables.scss` 到 `shared/styles/variables.scss`
- 也可在 App 前端直接运行 `pnpm sync` / `pnpm sync:dry-run`（内部 cd 到组件库执行）

#### 组件库 vs App 前端组件的职责划分

| 层级 | 位置 | 职责 | 可含业务逻辑 |
|------|------|------|------------|
| 组件库组件 | `aistock-component-lib/src/components/` | 纯 UI 组件，可跨项目复用 | ❌ 禁止 |
| App wrapper 组件 | `shared/components/` | 包裹组件库组件 + 注入业务逻辑 | ✅ 允许 |
| 模块业务组件 | `modules/*/components/` | 模块专属业务组件 | ✅ 允许 |

#### 何时在组件库建组件 vs 在 App 前端建组件

| 场景 | 建在哪里 | 示例 |
|------|---------|------|
| 可跨项目复用的纯 UI 组件 | 组件库 | Button、Card、Modal、Tag |
| 需要跨模块复用但含 app 业务逻辑 | App shared wrapper | PageCard、GlobalChatBar |
| 仅单个模块使用的业务组件 | 模块 components | MorningCard、StockCardList |
| 特定页面的布局片段 | 页面内联 | 无需独立组件 |

#### 现有组件迁移说明

本项目正在将自定义组件逐步对齐组件库设计系统（迁移计划见 `aistock-component-lib/docs/app-frontend-migration-plan.md`）。迁移期间：
- 旧组件保持可用，不做破坏性删除
- 新页面/新功能必须使用从组件库复制过来的组件
- 修改旧页面时，顺手将引用的旧组件替换为组件库对应组件（复制到 `shared/components/` 后引用）
- **App 前端独立性**：组件库仅作为设计参考和开发沙盒，app 前端通过复制组件（非引用）保持完全独立，可脱离组件库目录独立编译和部署

## 5. 关键约束（硬约束）

| 约束 | 说明 |
|------|------|
| 股票数据获取 | 必须通过后端 API，禁止前端直连第三方 |
| A 股涨跌色 | 红涨绿跌（红色 `#f43f5e` / 绿色 `#22c55e`） |
| 禁用 emoji | 禁止使用 emoji 图标，统一用 SvgIcon 组件 |
| App 专属功能 | 不能影响 H5/小程序编译，用条件编译包裹 |
| H5 完整性 | H5 用于 App 预览，必须具备完整 App 功能（无阉割） |
| 布局 | 用 `position:fixed`，禁止 `100vh` |
| 样式单位 | 使用 SCSS + rpx 单位 |
| 多端适配 | 宽屏（平板/折叠屏展开/横屏，windowWidth>700px）用 `useAdaptiveScreen` 的 `isWide` 做布局切换；页面根容器（MainTabs/SubPageCard/SubPageCard2）宽屏限宽 1200px 居中；H5 开发环境右下角有画布切换按钮（手机 390×693 → 平板竖屏 860×900 → 平板横屏 1194×834 → 大屏 1024×768），调 H5 大屏布局时先切换画布 |
| 浅色主题 | 背景 `#f5f7fb`，卡片白色 `#ffffff` |
| Design Token | 所有颜色/字号/圆角必须用 `shared/styles/variables.scss` 中的变量，禁止硬编码（如 `#4d7cfe` 用 `$brand-color`） |
| App 端 envDir | `vite.config.ts` 必须配置 `envDir: 'env'`，否则 App 打包时 env 文件不加载，所有 API 请求失败 |
| App 端错误对象 | catch 块中读取错误信息用 `e?.errMsg || e?.message`，因为 uni-app 网络错误对象是 `{ errMsg }` 格式，没有 `message` 属性 |
| App 端状态栏 | 自定义导航栏的页面必须设置 `paddingTop: statusBarHeight + 'px'`，否则顶部内容被状态栏遮挡 |
| 类型安全 | 所有 .ts 文件需有类型注解，禁止 any（用 unknown） |
| 模块解耦 | 模块间零直接依赖，组件解耦可插拔 |
| 组件库优先 | 新页面/新组件必须先查组件库，有则复制到 `shared/components/` 使用，无则先在组件库建好再复制过来。禁止在 app 前端重复造通用组件。App 前端不依赖组件库目录，可独立编译部署 |
| 登录非必须 | 未登录用户可看核心功能，仅自选股需登录 |
| 未登录 Mock | 未登录用户展示 Mock 股票数据（贵州茅台、宁德时代、平安银行、中国平安、五粮液） |
| App 打包 | 需要 HBuilderX App 开发版 + DCloud 账号云打包 |

## 6. API 契约（与后端 aistock-app-api）

### 6.1 HTTP 请求封装

- 基于 `luch-request`（uni-app 生态标准请求库），提供兼容 axios 的 API
- 封装在 `shared/api/request.ts`
- baseURL 来自环境变量 `VITE_API_BASE_URL`（默认 `/api`）
- 请求拦截器自动注入 `Authorization: Bearer <token>`
- 响应拦截器统一错误处理

### 6.2 API 模块（shared/api/modules/）

| 模块文件 | 说明 | 后端路径 |
|---------|------|---------|
| `agent.ts` | Agent 反代（SSE 流式对话、分析报告查询、音频服务；P3-fix 新增 `ReasoningStep` 类型 + `ChatMessage.reasoningSteps`，WS reasoning 协议契约；P9 会话管理：`ChatSessionMeta` 类型 + `listChatSessions`/`upsertChatSession`/`deleteChatSession`；**P0 身份鉴权：`createAgentWebSocket` URL 带 `?token=`（app-api 桥接验签）、`sendMessage` 不再携带 `user_id`（服务端注入）**；**批次 2：`getChatAnalysisReport(reportId)` 深度分析报告详情查询（`/api/agent/report/chat/:reportId`，显式解包返回 `ChatAnalysisReport | null`）+ `ChatAnalysisReport` 类型（`content.display_report` 双层结构）**；**午间报（2026-08-24）：`MiddayReportRecord` 类型（`content.display_report` + `content.audio_path` 可选，方案 A；`content.display_report.sections[].opportunities` 可选，schema 2.1）**；**节奏大师（2026-08-30）：`RhythmMasterReport`/`RhythmSlot` 系列类型 + `getRhythmMaster(date)`（`/api/agent/rhythm-master/:date`，三时点 refresh_slot 版本）**；2026-09-18（R17）：`SectorInsightCandidate.source` 类型抽为导出 `SectorInsightSource`（`wind_leader｜review_primary｜both｜chain_only`），新增值 `chain_only` = **前端合成**候选（仅当日归因链上有、sector-insight 候选里没有的板块，`quote/trace/prediction` 恒 null；见 `sectorInsight.buildPrimarySectorCandidates`）**） | `/api/agent/*`；P9 会话 `/api/chat/sessions` |
| `attributionChain.ts` | 大盘归因链（P1 chain-attribution，2026-09-04 自 modules/market/api 提升至共享层）：`fetchAttributionChain(date)` → `GET /api/agent/attribution-chain/:date`，返回 `{date, chain\|null}`；无链/请求失败返回 null 不抛出；类型 `AttributionChain`/`AttributionChainChild` 同文件导出。**2026-09-17 弱依据加性扩展（R16，全部可选）**：`root.evidence_weak?: boolean`（true=当日大盘未确认主因）+ `root.attribution_status?: string`（如 `hypothesis`）；`child.extraction?: { source?: string; weak?: boolean }`（`candidate_claim`=候选链 claim 兜底 / `snapshot`=快照异动兜底）；`child.ts_code?/sector_std?`（角色徽匹配用，可能缺失）；老数据/正常日缺省 → 前端零变化 | `/api/agent/attribution-chain/*` |
| `auth.ts` | 认证（登录、用户信息）。2026-09-26 新增密码登录/注册：`passwordLogin(account, password)` → `POST /api/auth/password/login`（仅**账号维度**节流，同账号 15 分钟内失败达 10 次才 429，仅提示不降级）、`register(account, password, code)` → `POST /api/auth/register`（注册即登录；存量未设密码账号可**补设密码**；已设密码返回 409）。`UserInfo` 含 `hasPassword`（`/users/me` 权威字段，`fetchUserInfo()` 同步）。**2026-12-24 滑动续期**：`refreshToken()` → `POST /api/auth/refresh`（用当前有效 token 换发新 token，30 天；`userStore.restoreSession()` 校验成功后自动调用，防周期性掉登录） | `/api/auth/*` |
| `briefing.ts` | 早晚报结构化（BriefingItem/BriefingSummary 类型 + 降级解析适配器） | `/api/briefing/*` |
| `event.ts` | 事件传导链 | `/api/event-chain/*` |
| `modules/chat/event/api/eventApi.ts`（模块内，未提升至 shared 层） | 事件传导模块 API 封装：`getEventList`/`getEventDetail` 与 **`getEventTimeline(params)` → `GET /api/agent/event/timeline`（重大事件时间线：query 全部可选 `dateFrom`/`dateTo`/`status`/`order`/`page`/`pageSize`；类型 `EventTimelineQuery`/`EventTimelineResponse`/`EventTimelineItem`，`EventTimelineItem.date` 为后端算好的上海时区 `YYYY-MM-DD` 分组键）**；**时间线历史段**另经模块内 `eventService.getTimelineHistoryRows()` 读 `/agent/event/list`（≥4 星 + 非纯行情，前端词表判据，零后端改动，2026-10-02） | `/api/agent/event/timeline` |
| `news.ts` | 新闻资讯 | `/api/news/*` |
| `portfolio.ts` | 持仓管理 | `/api/portfolio/*` |
| `prediction.ts` | 历史预测跟踪（B2.1：列表+统计/详情） | `/api/predictions`、`/api/predictions/:id` |
| `review.ts` | **review 新旧链回放对照（G13）**：`reviewRerunApi.list(limit)` / `getByDate(date)`；类型 `ReviewRerunItem`/`ReviewRerunArm`；只读 `review_rerun`，不读/不覆盖当日 review。**研判详情（任务 7，2026-12-19）**：`reviewReportApi.getByDate(date)` → `GET /agent/report/review/:date`（解包返回 `ReviewReportRow \| null`；无数据/「报告未生成」返回 null，网络异常抛出）；类型 `ReviewReportRow`/`FiveQuestionsPayload`/`FiveQuestionView`/`TransmissionDepthView`/`PricingThreeView`/`FiveQuestionConflict`/`RefutationResultView`/`RefutationCoverage`/`FiveQuestionSource` 等 | `/api/agent/report/review/:date`；`/api/agent/review-rerun[/:date]` |
| `push.ts` | 推送 | `/api/push/*` |
| `stock.ts` | 股票行情 | `/api/cn/stock-quote/*` |
| `stockTrace.ts` | 自选股尾盘价格异动归因（stocktrace 完整链路）；`StockTraceEvent.primary_cause`（`string \| null`）为 LLM 生成的 ≤20 字简短主因短语，列表/卡片展示"主因：xxx"用，无归因结果为 `null` | `/api/cn/favorites/movements*` |
| `valuation.ts` | 估值分析 | `/api/valuation/*` |
| `macro.ts` | 节奏大师宏观预期，历史日指定上海日末 cutoff | `GET /api/macro/expectations` |

### 6.3 WebSocket

- 通过 `shared/utils/useWebSocket.ts` hook 使用
- 频道按功能拆分：quote（行情）、alert（异动）、chat（对话）
- 连接管理和事件分发在后端 `core/ws/` 处理
- **P0 身份鉴权（chat 频道）**：`createAgentWebSocket` 连接 `{AGENT_WS_BASE_URL}/chat`（路径不变）时带 `?token=`（`uni.getStorageSync('token')`）；app-api 桥接验签——非法/过期 token 服务端拒绝（close 4401），未登录（无 token）放行但 `user_id=None`；`user_id` 由服务端注入，客户端消息体不再携带

## 7. 共享组件速查

> **组件库优先**：以下组件中标注 `[组件库]` 的已从 `aistock-component-lib` 复制到 `shared/components/`，通过 `@/shared/components` 引入。标注 `[App 专属]` 的含业务逻辑，保留在 `shared/components/` 作为 wrapper。完整组件清单见 `aistock-component-lib/README.md`（41 个组件）。

| 组件 | 来源 | 说明 |
|------|------|------|
| `SvgIcon.vue` | App 专属 | SVG 图标组件（从 `assets/icons/` 文件加载，支持大量预置图标） |
| `PageCard.vue` | App 专属 | 页面卡片容器（主 tab 页用，含小熊头像 + GlobalChatBar + 动态底部高度） |
| `SubPageCard.vue` | App 专属 | 子页面卡片容器 v1（含返回 + scroll + ChatBar），逐步迁移到 SubPageCard2 |
| `SubPageCard2.vue` | App 专属 | 子页面卡片容器 v2（白色导航栏 + 副标题 + 可选 ChatBar） |
| `GlobalChatBar.vue` | App 专属 | 全局聊天栏（交易/自选按钮 + 语音输入） |
| `AppBottomBar.vue` | App 专属 | 底部导航栏（3 Tab + 动态 bottom 偏移） |
| `MainTabs.vue` | App 专属 | 首页三 Tab 容器（MorningContent / StockContent / AlertContent） |
| `Card.vue` | [组件库] | 基础卡片（标题 + 副标题 + 内容区，支持 clickable/flat） |
| `Button.vue` | [组件库] | 按钮（primary/secondary/ghost/accent/gold/danger 6 种类型） |
| `Tag.vue` | [组件库] | 标签（up/down/neutral/warning 4 种语义 + sm/md 尺寸） |
| `Badge.vue` | [组件库] | 徽标（primary/warning 2 种类型 + 可选圆点） |
| `Collapse.vue` | [组件库] | 折叠面板（支持 accordion + 具名插槽） |
| `Input.vue` | [组件库] | 输入框（支持 search-icon / clearable / model-value） |
| `Segmented.vue` | [组件库] | 分段选择器（items + v-model + @change） |
| `BottomSheet.vue` | [组件库] | 底部弹窗（v-model:visible + title + 具名插槽） |
| `Avatar.vue` | [组件库] | 头像（文字头像，4 种尺寸 + 4 种配色） |
| `LoadingState.vue` | [组件库] | 加载状态（3 种尺寸 + 水平/垂直布局） |
| `EmptyState.vue` | [组件库] | 空状态（对应组件库 `Empty.vue`） |
| `RadarChart.vue` | [组件库] | 雷达图（多维度评分可视化） |
| `RelationGraph.vue` | [组件库] | 关系图谱（径向布局 + 上下游/关联节点） |
| `TheNavbar.vue` | [组件库] | 导航栏（对应组件库 `NavBar.vue`） |
| `TheFooter.vue` | [组件库] | 页脚（对应组件库 `Footer.vue`） |
| `KLineChart.vue` | [组件库] 无对应，从 analytics 提升 | 通用 K 线渲染（H5/APP-PLUS renderjs+klinecharts，MP-WEIXIN uCharts 画布），Props `{ title: string; data: TrendKLineData }` |
| `AudioPlayer.vue` | [组件库] | 通用音频播放器（H5 HTMLAudioElement / App+小程序 InnerAudioContext 运行时分流），Props `{ src; title?; cover?; autoplay?; initialTime? }`，Emits `play`/`pause`/`ended`/`timeupdate`；卸载/换源时先 stop 再 destroy 确保音频立即停止（全局互斥抢占依赖此行为） |
| `FloatingPodcast.vue` | App 专属 | 播报悬浮球/播放条（页面容器 MainTabs/SubPageCard/SubPageCard2 内渲染），消费 podcast store；渲染权跟随 `store.activePage === pageKey`（仅当前前台页面实例渲染 AudioPlayer，避免多实例双播放）。**注意：uni-app 的 onShow/onHide 是页面实例级钩子，子组件注册的永不触发——页面容器必须用 Vue 的 `onActivated`/`onDeactivated`（KeepAlive 缓存树内子组件可触发）维护 activePage，失活用 `clearActivePage(pageKey)` 防止旧页事件覆盖新页** |
| `FloatingStockAlertCards.vue` | App 专属 | 首页悬浮「自选股消息卡」（MainTabs 内渲染，消费 `useStockAlerts`）：一只股票一张卡、最多堆叠 3 张、下层只露头部；**2026-11-08 手势定稿**：**上滑**（跟手向上位移）超 `DISMISS_DISTANCE_PX`（220rpx）→ 向上飞出并 emit `close` **叉掉该卡**（持久叉掉；仅最上层卡可拖，跟手期间关闭 CSS 过渡）；**左右滑动与下滑已取消**（不跟手、不关闭，也不再用于切换）；浏览其它卡改为**点击下层卡置顶**（`promote()`，只改 order、不关闭）；H5 桌面用鼠标（mousedown/mousemove/mouseup）上拖演示同一手势（仅 `isH5`，卡内按钮不参与拖动；拖动下层卡不会移动上层卡）；右上角悬浮圆钮（`.fsac__close-all-float`，贴堆叠卡顶边）一键**关闭全部**，emit `closeAll` → MainTabs `dismissAllAlerts`（逐股写入 `dismissedAt`：symbol→叉掉时刻，持久化到 `STORAGE_KEYS.STOCK_ALERT_DISMISSED_AT`；重启仍隐藏，该股票出现比叉掉时刻更新的异动/通知后卡片自动重现，口径见 `useStockAlerts.spec.ts`）。手势口径抽为纯函数 `shared/utils/cardStackSwipe.ts`；props `{ cards: StockAlertCard[] }`，emits `close(symbol)` / `closeAll()` / `viewAll(symbol)` |
| `InsightTag.vue` | [组件库] | 洞察之眼标签（type ∈ emotion/fund/event/market，size ∈ sm/md/lg），MarketInsightCard 内由 InsightCard 使用 |
| `InsightCard.vue` | [组件库] | 洞见卡（2026-09-02 升级：新增 `structured` prop 渲染条件化预判 + `tag-text` 标签覆盖；文本形态 trace/forecast 零破坏兼容）。structured 预判部分由内部通用块 ConditionalForecastBlock 承载（2026-09-02 抽取）。文本用法：title/trace/forecast/time/theme/showMeta/confidence，emit click；市场洞见页 MarketInsightCard 复用。**2026-09-17（P3' Task 4.2）**：`traceStructured` 加性扩展 `events?: InsightTraceEvent[]`（`{headline, ref?, source?}`，链上事件节点）——渲染在溯源行下方（空数组/缺省不渲染该区），胶囊点击 emit `eventSelect(ev)` 由调用方跳原文。**2026-09-17（弱依据提示，R16）**：`InsightTraceStructured` 再加性扩展 `weak?: boolean`（链级：`root.evidence_weak=true` → 摘要行旁中性灰小标「归因较弱」）与 `weakText?: string`（板块级：`child.extraction.weak=true` → 角色徽驱动行旁中性灰小标，文案由 `sectorInsight.extractionWeakLabel` 单点产出：「依据较弱」/「无归因依据」）；两者均**可选渲染**（字段缺失/正常日零标记、零变化），刻意不用告警色与涨跌色。**2026-09-18（R17）**：新增可选 `titleTag?: string` → 标题**上方**中性描边小标（`.as-insight-card__name-tag`，底色/文字走 `--ins-fc-bg`/`--ins-card-tx` 主题变量），供"标题是溯源主句、看不出板块名"的板块卡使用；缺省不渲染（其他调用方零变化） |
| `ConditionalForecastBlock.vue` | [组件库] | 通用条件化预判块（2026-09-02 抽取，大盘/板块/个股凡有条件化预判一律复用，与板块洞见卡同款 UI）：props { structured: { horizons/conditions/dueLabel/verification } | null }——期段 Tab（短/中/长）+ 每期基准方向/置信/剩余 + 互斥分支（若 条件 → 方向 pill → scenario 幅度置灰）+ met 触发点亮/置灰 + 验证 pill + anchor threshold/metric chip。InsightCard structured 与 analytics MarketTracePrediction 共用。**2026-09-17 未触发折叠态（同日判定修正）**：折叠/过滤改按「当期有无已成立分支（`met===true`）」判定，**不再依赖 `resolvedDisplayMode` 降级**（后端只写 `condition_met=true`，未触发档无任何布尔 met，旧口径会降级 `full` 使折叠态不可达）；当期无已成立分支且该档有条件时，分支区不铺开、收为一行入口「查看条件化预判 ▾」/「收起条件化预判 ▴」（本地展开，切期段归零；展开后铺开该档全部分支），基准行照常；此形态下原空态文案不再显示（仅 `sentence` 形态保留）。折叠态若 `verification === 'miss'` → 入口旁中性灰「未命中」且头部同义 pill「验证未中」被抑制；有已成立分支时只渲染已成立分支 + 分支区末尾纯标注「另有 N 条条件未成立」。**2026-09-17 复审收口（同日第二修）**：折叠/过滤/隐藏标注/「未命中」标签**一律以 `displayMode === 'conclusion'` 收口**——未传或 `full` 的调用方（节奏大师洞见卡等）恒全量分支直显、无折叠入口（否则其卡内默认只剩一行入口 = 核心分支不可见）；空态文案还原改造前口径（`sentence` → 「该期暂无细分情景」、tags 结论态 → 「条件未成立 · 暂无已验证结论」）；三态渲染护栏见 `ConditionalForecastBlock.mount.spec.ts`（vitest 挂载 5 条） |
| `SectorInsightCard.vue` | App 专属 wrapper | 板块洞见卡（2026-09-02，板块四环）：props { candidate: SectorInsightCandidate\|null; loading?; date?; marketLink?; sectorName?; displayMode?; **traceOnly?**; traceDetail? }——candidate 命中渲染 InsightCard（板块洞见 + 条件化预判），null 渲染"暂无板块研判"严格占位；数据由父页从 agentApi.getSectorInsight 拉取。**2026-09-17 traceOnly（spec §2.1 两轨分离）**：为 true 时只渲染溯源侧——不传 `structured`（不渲染 CFB 预判子卡）、标题不回退预判综述（取 `candidate.trace.summary` → 角色兜底标题），并保留「依据详情 ▾」；`marketLink.events` 透传为 InsightCard 溯源子卡事件胶囊（点击经 `@event-select` → H5 window.open / App webview 承载页跳原文）；复用点 sector-detail（风口详情）、sector-loop 与 traceability（主因板块，`trace-only`）。**2026-09-17 弱依据透传（R16）**：`marketLink.chainWeak` / `marketLink.extraction` → InsightCard `traceStructured.weak` / `weakText`（链级「归因较弱」+ 板块级「依据较弱」/「无归因依据」）；匹配侧调用方传 `{ code: sector.ts_code }` 走 R14 优先级。**2026-09-18（R17）**：`traceOnly` 下标题上方渲染**板块名标签**（`sectorName` 优先、回退 `candidate.name`，透传 InsightCard `titleTag`）——主因卡标题是溯源主句，单看卡看不出板块名；同轮 `inChain` 扩展为「有 relation **或** traceOnly 下有链上驱动句」（链 only 合成卡无候选 trace，relation=unknown 时仍需出卡）。**2026-09-19（组长裁定，修「所有板块详情的溯源都是同一句大盘结论」）**：① **未入链一律不渲染「大盘联动」结构化溯源块**——`traceStructured` 判定改为「**有 `relation` 或该板块 `driver` 非空**」（原判据只看 `summary`，而 `buildMarketLink` 在未命中链节点时仍填 `chain.root.summary`，导致链只覆盖 2 个板块时其余全部显示同一句大盘结论；未入链 → `null` 回退该板块自己的溯源文本，无则整块不渲染）；② **板块粒度不再显示「待验证」pill**——`sectorPredictionToStructured` 只保留 `hit/miss`，`pending` 归一 `null`（CFB 头部 pill 消失；折叠态由 `met` 驱动，不受影响）。 |
| `AttributionChainView.vue` | App 专属 wrapper | 大盘归因链视图（2026-09-03 P1 chain-attribution，2026-09-04 自 modules/market/components 提升，消除 analytics→market 跨模块依赖）：**2026-09-17 受控化**——props { date: string; chain?: AttributionChain \| null; loading?: boolean; mock?: boolean }，链数据由页面 `fetchAttributionChain` 拉取后 `:chain` 传入（页面需同一份链做卡排序/marketLink 匹配）；无链/失败由组件内空态承接（`loading` / `chain=null`）；`mock=true` 渲染内置演示数据（仅演示用）；大盘根卡（一句话主因 + index_pct 涨跌）→ 主驱动板块分支（relation 中性徽：自驱动/跟随大盘/关系未知 + 板块一句话溯源驱动卡 + **链上事件胶囊 EventRefChip**，URL 可跳原文：H5 window.open / App+小程序 webview 承载页）；复用点 traceability（大盘溯源页）。**2026-09-17 板块行弱依据标记（R16）**：`child.extraction.weak=true` → 关系徽旁中性灰小标（`extractionWeakLabel`：「依据较弱」/`snapshot` 的「无归因依据」）；缺省/正常日不渲染。**2026-09-18（R17）**：children 渲染前过滤「未确认驱动原因」节点（`sectorInsight.isUnconfirmedAttribution`：`trace_summary` 去空白为空或命中中性未确认表述；events 多是行情综述≠驱动原因，故只看摘要）——与市场洞见页主因卡同一口径；大盘根不受影响。**2026-09-18 晚（组长两项裁定）**：① **链上只渲染「中台」（`source === 'warehouse'`）事件胶囊**——`search`（板块定向检索补漏，多为行情综述/研报观点/栏目碎片）在链上隐藏（`warehouseEvents(c)` 过滤；全被滤掉 → 事件区不渲染、不占位，旧链无 `events` 行为不变）；② **撤掉每分支「看该板块预判 →」入口**（`.acv-forecast` 模板块 + `defineEmits(['select-sector'])` 一并删除，预判改由板块详情页/风口页进入）——分支至此只留溯源侧：关系徽 + 板块名 + 驱动句 + 事件胶囊 + 「溯源过程 ▾」。同轮已有 `sectorStages` prop + 分支配「溯源过程 ▾」展开（3 段 触发/传导/结果，键三级降级 `ts_code → sector_std → 原始名`，展开态按分支独立；无数据不出入口）。**2026-09-19（组长裁定，方案 E）**：① **用户可见名改为「今日驱动板块」**（内容主体是「哪些板块驱动大盘」，与板块更相关；组件名 `AttributionChainView` / API `attribution-chain` **不改**，仅改标题文案与文档表述）；② **视觉改向洞见卡看齐**——卡内改为「加粗彩色 key（`大盘` / 板块名）+ 正文（= 归因结论 `trace_summary`）+ 渐变分隔线」的洞见卡行语言（分隔线与 `InsightCard` 同款 `linear-gradient(90deg, $primary-100, rgba($primary-100,0))`），关系徽 `.acv-badge` 更名 `.acv-rel`，展开入口文案「溯源过程」→ 洞见卡同款「依据详情」；③ **去掉重复底色块**：原「大盘根卡 `$bg-soft` 浅底块 + 每分支 `$primary-50` 浅蓝驱动句块」全部改为无色块正文（同重量色块导致看不出哪个板块是主因）；④ **大盘行与板块分支同构**（key 行 + 结论另起一行），且 key「大盘」比板块名更显眼——**同取品牌蓝**，靠「字号（`$font-size-md` 28rpx vs `$font-size-sm` 24rpx）+ 字重（700 vs 600）」区分；同行指数涨跌**右对齐**（`justify-content: space-between`）（首版曾改用 `$ink` 墨色，组长裁定颜色仍用蓝色）。**纯样式/文案变更，逻辑与判别口径零改动**（R16 弱标记 / R17 未确认过滤 / 只展示中台事件 / `sectorStages` 3 段展开全部保留）；展开入口文案已与 `sector-loop.vue` 四环行统一为「依据详情」 |
| `EventRefChip.vue` | [组件库] | 链上事件胶囊（2026-09-17 P3' Task 4.2，spec §3.2-4/§7）：props { headline: string; source: 'warehouse' \| 'search'; eventRef?: string }——来源标记（中台/检索）+ 事件摘要单行省略；`eventRef` 为 http(s) URL 时点击 emit `select(url)`（跳转由调用方按平台惯例执行，组件纯 UI 不导航），非 URL（`event:<id>` / `search:<query>\|<title>`）不可点纯文本展示；接入点 AttributionChainView（每分支 ≤3 条；**2026-09-18 晚起链上只渲染 `warehouse` 来源**，`search` 在链上隐藏）与 InsightCard 溯源子卡（`traceStructured.events`） |

**已引入但尚未在生产页面使用的组件**（已存在于 `shared/components/` 并通过 barrel export 导出，需要时直接 `import { ... } from '@/shared/components'`）：
`Switch` `Rate` `Progress` `Skeleton` `Toast` `ActionSheet` `Modal` `Steps` `StatCard` `ListCell` `QuoteHeader` `Gauge` `Sparkline` `DataTable` `IndexCard` `Timeline` `ChatBubble` `StreamingText` `InsightListCard` `StockItem`

> **布局约束**: 所有需要预留底部空间的组件必须使用 `@/shared/utils/layout.ts` 中的函数（`getChatBarHeightPx` / `getBottomFixedHeightPx` / `getTabBarBottomPx`），禁止硬编码 rpx 值，以避免刘海屏设备底部内容被遮挡。

## 8. 共享 Hooks 速查

| Hook | 说明 |
|------|------|
| `useAuth` | 认证状态和登录/登出 |
| `useFavorites` | 自选股增删改查 |
| `useChatStream` | 对话流（WS 为主，HTTP 降级；`send(content, { forceDeep })`；DONE 写 `execSteps`/`lastDeepReport`，P3；订阅 reasoning 聚合 `reasoningSteps` + `_testHandleWsMessage` 测试钩子，P3-fix；return `streamingReasoning` 流式实时思考链，P3-fix-2；**P0：send 不再携带 user_id（服务端注入）；连接断开/4401 时结算挂起 send（不卡死 streaming）**；**Phase 4-2：`confirm_request` 终态处理（doneReceived 置位 + pendingConfirm ref + 结算 send promise）+ `sendConfirmResponse(request_id, choice)` 发送成功后 re-arm（doneReceived=false/streaming=true/清 progressSteps/streamingText/currentRunReasoning/currentRunEvents）**；**问题 20 R3：WS 发送后 idle 静默段超时兜底**（`_STALL_TIMEOUT_MS=1800_000` 30min 校准期 P95 + `_STALL_CHECK_INTERVAL_MS=10_000`；超时落「生成超时，请稍后重试」+ 复位 streaming + 发 `{type:"stop"}` 联动后端 finalizing 护栏 + 结算 send promise）） |
| `chatSuggestions` | 自选股联动（Phase 4-2）：`buildFavoritesQuestion`（≤5 只拼接「我的自选股里 XX、YY 怎么样」/ >5 截断提示「仅展示前 5 只」/ 空列表回退）+ `buildStockQuestion` 问 AI 跳转预填 |
| `speechInput` | 语音容错输入侧（Phase 4-2）：`#ifdef` 平台分流（H5=Web Speech API 仅 Chrome/Edge、MP=WechatSI 插件代码就绪待真机、APP=降级提示）、判别联合 `SpeechRecognitionResult`、`isSpeechInputSupported()`、依赖注入核心供单测 |
| `useStockCycle` | 股票周期切换 |
| `useWebSocket` | WebSocket 连接管理 |
| `useTimer` | 定时器管理 |
| `usePushNotification` | 推送通知 |
| `useAdaptiveScreen` | 多端适配（2026-08-26）：判断宽屏（平板/折叠屏展开/横屏，默认阈值 700px）+ `uni.onWindowResize` 监听窗口变化（折叠屏展开/收起实时响应）。H5 调试画布切换为 tablet/landscape 时返回模拟设备宽度 |

## 9. 常用命令

```bash
pnpm install              # 安装依赖
pnpm dev:h5               # H5 开发预览（推荐开发阶段使用）
pnpm dev:app              # App 开发（需 HBuilderX）
pnpm dev:mp-weixin        # 小程序开发
pnpm build:h5             # H5 构建
pnpm build:app            # App 构建（需 HBuilderX 云打包）
pnpm build:mp-weixin      # 小程序构建
pnpm type-check           # TypeScript 类型检查（vue-tsc --noEmit）
pnpm sync                 # 从组件库同步组件到 shared/components（复制方式）
pnpm sync:dry-run         # 预览同步变更，不实际写入文件
```

## 10. 相关项目

- [aistock-app-api](../aistock-app-api) — 后端 API
- [aistock-frontend](../aistock-frontend) — PC Web 前端（Vue 2）
- [aistock-api](../aistock-api) — 原 PC Web 后端
