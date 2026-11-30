## 2026-11-20 0.1.7 版本升级（待打包发布）

- `src/manifest.json`：`versionName` 0.1.6 → **0.1.7**、`versionCode` 106 → **107**（打包版本号）
- `src/modules/user/pages/profile.vue`：「关于洞见」版本号 0.1.6 → **0.1.7**（App 内部版本说明，需与 manifest 同步）
- `CHANGELOG.md`：新增 0.1.7 版本发布记录（含 App 更新文案 12 条 + 打包基线说明）
- Web 端 `aistock-frontend/public/download/version.json`：同步 0.1.7 / 107 / `aistock-0.1.7.apk` / releaseDate 2026-11-20 / 新更新文案（12 条：事件关注、今日风口榜三档、个股情报筛选、AI帮我选累计涨幅、悬浮卡上滑关闭、异动归因摘要、节奏洞见卡、AI 个性化服务、拼音搜索等）
- 打包基线：0.1.6 发布后共 53 个提交（PR #154–#167）
- **打包后待办**：APK 实测 24211890 字节 = 23.09 MB，version.json `fileSize` 已同步修正为 23.09 MB；部署（上传 APK + web 构建部署 + 线上自检）

## 2026-11-22 早点听回退最近交易日 + 晚报板块配色修正

- `src/shared/api/modules/agent.ts`：`getBriefing` 增加 briefing.v1 信封归一化（`isBriefingEnvelope` / `normalizeBriefingEnvelope`）。后端查无报告返回 `{code:0,data:null}`，响应拦截器 `data ?? response.data` 会回退成整个响应体，原先被误判为有效报告，导致播报页不再向前回退；现在空态统一返回 `null`，恢复显示最近交易日报告。
- `src/shared/utils/eveningBriefCards.ts`：新增 `pctChangeTone`（红涨绿跌，0/null 中性）。
- `src/pages-sub-app/briefing/components/EveningSectorsCard.vue`：领涨/领跌胶囊改为按每条 `pctChange` 实际符号着色（普跌日领涨榜中的负值显示绿色）。
- `src/pages-sub-app/briefing/components/EveningMarketIndexCard.vue`：复用 `pctChangeTone`，删除本地重复实现。
- 测试：`agent.spec.ts` 新增 getBriefing 空态 / 合法信封 / data 包裹 3 组断言；`eveningBriefCards.spec.ts` 新增 `pctChangeTone` 用例；`tests/run-node-specs.mjs` 基线 305→304（简报页 spec 精简 -2、新增 +1）。
- 跨端：Web 端无「早点听 / 晚报」对应页面，无需同步。

## 2026-11-24 前端展示层统一 briefing.v1（首页今日专属卡 + 播报详情音频条）

- 新增 `src/shared/utils/briefingCard.ts`：`BriefingCardModel` 薄投射 + `fetchBriefingWithFallback`（7 个自然日回退；某日空/异常继续向前，全部异常才返回 error）。
- `src/shared/utils/useBriefingCard.ts`：数据源由 `getBrief` / `getReport('midday')` 收敛到 `agentApi.getBriefing(slot,date)`；新增 `SLOT_BY_HOME_TYPE`（morning→pre / midday→mid / evening→post）；状态由 `summary` / `report` / `middayReport` 改为 `card`；`loadSeq` 防竞态；`date` 保持用户请求日期，不因回退改写。
- `src/modules/home/components/MorningContent.vue`：卡面改用 `card.summary` / `card.tags` / `card.clueCount`；移除「证据不完整」「缺失来源」展示（信封无对应字段）及 `isDowngradedAttribution` / `marketAnomalyText` / `summaryTags` / `briefingClueCount`；跳转优先用 `card.date`。
- `src/pages-sub-app/briefing/components/BriefingAudioBar.vue`：新增 `detailable`（默认 `true`）；`false` 时隐藏「›」且点击条体等同 toggle。
- `src/pages-sub-app/briefing-detail/index.vue`：内联音频条替换为共享 `BriefingAudioBar`（`:detailable="false"`），删除重复样式；双人对话稿仍走 `getBroadcast`。
- `src/pages-sub-app/briefing/components/BriefingSectionList.vue`：`detectSentiment` 内联，解除对 `briefingAdapter` 的依赖。
- 删除旧解析层：`briefingAdapter.ts` / `briefingReport.ts` / `middayReport.ts` / `reportCard.ts` 及各自 spec（node:test -18 条）。
- 新增 `src/shared/utils/briefingCard.spec.ts`（7 条）与 `src/pages-sub-app/briefing-detail/index.spec.ts`（1 条）；`MorningContent.spec.ts` / `useBriefingCard.spec.ts` 同步改断言。
- `vitest.config.ts` 移除已删除的 `middayReport.spec.ts` 白名单项；`tests/run-node-specs.mjs` 基线 304 → 293。
- 文档：`AGENTS.md`（早点听统一信封说明）、`src/modules/home/AGENTS.md`（首页卡数据源与降级展示下线）。
- 验证：`npm run type-check` 通过；`npm run test` 77 文件 / 783 用例通过；`npm run test:node` 293/293/0。
- 未做运行时验证：本地未启动 app-api / agent 服务，首页卡与详情页音频条仅经单测与源码断言验证。
- 跨端：Web 端（aistock-frontend）无今日专属卡与早点听页面，无需同步。
