## 2026-12-24 · 异动弹窗仅自选股 + 登录滑动续期 + 401 清 Pinia

- `src/shared/utils/useStockAlerts.ts`：首页悬浮异动/消息卡只弹当前登录用户自选股——`cards` 三道过滤（未登录 / `favoritesStore.hasCurrentData()` 未就绪 / symbol 不在 `favoritesStore.stocks` 均不弹）；`fetchRecent` 未登录直接跳过不请求（后端 `/cn/favorites/movements` 对未登录/失效 token 会降级返回全市场异动 HTTP 200，不是 401）。
- `src/shared/utils/useStockAlerts.spec.ts`：改为 Pinia + 自选股 store 驱动；新增 3 例（非自选股过滤 / 未登录不请求不弹 / 自选股未就绪不弹）→ 10 passed。
- `src/shared/api/request.ts`：401 清 storage 后动态导入 `useUserStore().clearSession()` 同步清 Pinia 内存登录态（避免「界面已登录、请求不带 token」分裂）。
- `src/shared/api/modules/auth.ts` + `src/shared/store/modules/user.ts`：新增 `refreshToken()` → `POST /api/auth/refresh`；`restoreSession()` 校验成功后自动续签（30 天滑动续期，防周期性掉登录）。
- 验证：`pnpm vitest run src/shared/utils/useStockAlerts.spec.ts` 10 passed；`pnpm type-check` exit 0。
- 文档：`AGENTS.md`（useStockAlerts 口径 + auth `refreshToken`）、`src/modules/user/AGENTS.md`（401 清 Pinia + 30 天滑动续期）。

## 2026-12-19 · 合并 8 个 PR（app-frontend #176/#178/#179、app-api #187/#188/#189、agent-py #264/#266）

- app-frontend：先快进 master（#177 经济日历），依次合并 #179 macro 预期、#176 任务5 市场状态、#178 独立反证详情；#176/#178 在 `shared/api/modules/agent.ts`（rhythm 契约：市场四态 + 破局条件）、`tests/run-node-specs.mjs`（node 测试基线）、`vite.config.spec.ts`（briefing 代理断言/测试名）冲突，均保留双方内容。
- app-api：三个 PR 合并无冲突（`.env.example` 由 ort 自动合并）。注意 `044_economic_calendar.sql`（#186 已合并）与 `044_stock_trace_refutations.sql`（#187）迁移编号重复，待 owner 确认是否重编号。
- agent-py：合并 #266（独立反证引擎，默认关闭）与 #264（任务5 离线工具收口），无冲突。
- 验证：app-frontend `pnpm type-check` 通过、`node tests/run-node-specs.mjs` 304/304/0（基线由 303 校准为 304，commit 07aba8a6）；app-api `npx tsc --noEmit` 通过、定向测试 73 passed；agent-py 定向测试 35 passed。
- 推送：app-frontend `07aba8a6`、app-api `a146ef3`、agent-py `fffc9cae`；8 个 PR 均已被 GitHub 标记 merged，四仓 open PR 清零。

## 2026-12-19 · 任务7 前端：研判详情页（FB-1~FB-8 + 反对意见）

- 新增 `src/pages-sub-app/review/judgment.vue`（研判详情页，`SubPageCard2`；加载/错误/空态「该日研判暂无五问数据」；五问 → 反对意见 → 来源/血缘；免责声明）与 `judgmentDisplay.ts`（五问标题顺序/状态文案/Q3 主动诚实与机器码过滤/深度三档/降级说明/FB-6 精确百分比拦截/payload 容错归一化/sources/血缘/分歧/反证覆盖范围人话）。
- 新增业务组件 `components/FiveQuestionsPanel.vue`（FB-1~FB-8 渲染：固定五块、Q3 灰色主动不答、Q2 节点+箭头与深度标签、Q4 三小块、来源 chip、五问分歧、血缘行）与 `components/JudgmentRefutationBlock.vue`（反证四态、覆盖范围、逐条反证、替代解释单独块、证据展开、无绿勾；`refutation=null` 显示 note/本日未生成独立反证）。
- `src/shared/api/modules/review.ts` 新增 `reviewReportApi.getByDate(date)`（`GET /agent/report/review/:date`，空数据/「报告未生成」→ null）与五问类型；保留 `reviewRerunApi`。
- `src/pages-sub-app/review/index.vue` 每张卡片底部新增「查看研判详情」入口（`uni.navigateTo` 带 `date`）；`src/pages.json` 注册 `pages-sub-app/review/judgment`。
- 测试：新增 `judgmentDisplay.spec.ts`、`FiveQuestionsPanel.mount.spec.ts`、`JudgmentRefutationBlock.mount.spec.ts`、`judgment.mount.spec.ts`、`index.entry.spec.ts`、`shared/api/modules/review.spec.ts`（共 62 例）并登记 `vitest.config.ts` 白名单；`pnpm type-check` 通过；`pnpm test:node` 304/304/0（基线未动）；`pnpm build:h5` 通过。
- 审查修复（同分支）：① Q4 的 `claims[].statement` 也走 FB-6 `sanitizePricingText`（拦截提示 + `is-blocked`）；② `transmissionChain` 不再回退 claims，无 chain 时显示「未提供传导链」且不画箭头，仅真实 chain 1-2 环才提示「传导链不足 3 环」；③ `judgment.vue` 校验 date 为 `YYYY-MM-DD`（非法不发请求并提示「日期参数无效」），`payload.date`/`report_date` 与请求日不一致时显示「当日暂无研判，当前展示最近一份：{date}」提示条；④ coverage `excluded.time` 翻译为「时间不符」；⑤ `invalid_if.verify_at` ISO 时间转上海时间展示。测试 62 → 70 例，`type-check` / `test:node` 304/304/0 / `build:h5` 均通过。
- V19 口径同步：`PRICING_PERCENT_RE` 关键词扩展为 `已计入|计入|包含|已含|已反映|反映了?|已定价|定价|price(?:d)?\s*in`（近距离百分比才命中，不误伤 bp/纯事实百分比），补 5 条断言（已计入/包含/已含命中；降息25bp、沪深300 -7.05% 不命中）。
