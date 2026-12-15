# Home 模块 - 首页

## 功能范围
首页模块是用户进入应用后的第一个页面，展示今日专属晨报/晚报入口、短线风口预览（首页「风口洞见」卡取 `getWindLeaders(20)`——`/cn/wind-leaders` 只返回一份双榜合并的 `hot_sectors`（长线榜在前、短线榜在后），须取到控制器上限才能覆盖短线榜；再按短线榜口径 `cycle` 为 short/both、`freq20` 降序（同值 `short_heat` 降序）取前3）、自选股洞察预览（涨停雷达 + 价格异动融合）和重磅事件跟踪。

## 页面
- `pages/index.vue` - 首页主页面

## 组件
- `components/DualHostPlayer.vue` - 双人对话播报播放器
- `components/MorningCard.vue` - 晨报卡片
- `components/MorningContent.vue` - 首页晨报内容容器（四宫格「洞见」入口 + 时段动态洞见卡）；**时段动态洞见卡自 2026-10-13 起以 `v-if="false"` 暂时隐藏**（组件、取数与 `@navigate` 分发全部保留，恢复只需删掉该属性）；**2026-11-24 起「今日专属」卡统一消费 `briefing.v1` 信封**：`shared/utils/useBriefingCard` → `agentApi.getBriefing(slot,date)`（morning→pre / midday→mid / evening→post）+ `shared/utils/briefingCard.toBriefingCardModel` 薄投射，非交易日/当日无报告向前回退最多 7 天；信封无 `degraded` / `missing_sources` 字段，卡面不再展示「证据不完整 / 缺失来源」
- `components/DynamicInsightCard.vue` - 时段动态洞见卡（方案D：头条焦点 + 3条跨模块次要 + 四入口条带）；时段徽标实心主色底且模块标签同行（无顶部横条，徽标前带洞见字标），洞见卡同款渐变分隔线，小字详情＝洞见一句话结论，各模块带独有内容（风口序号+涨跌幅 / 消息影响板块↑红↓绿 / 市场日期+更新时间 / 节奏档位色标+基准日）；**次卡尾部标签与四宫格统一**（风口/市场用组件库 `Tag` sm+语义 type，节奏用档位色块 `.dyn-sec__rhythm`）；头条链接文案「详情 →」；盘后头条市场↔节奏每5s轮播；置于四宫格上方，暂不替换既有卡片
- `components/StockContent.vue` - 「选股」主 Tab 内容容器，子 Tab 四个：AI帮我选 / 趋势股 / 机构热门股 / 业绩预测（页面标题已表明场景，子 Tab 不带「洞见」后缀）
- `components/AiPickContent.vue` - AI帮我选列表；行内自选按钮为**双向切换**（未自选 → 加入自选，已自选 → 移除自选）；**展示顺序遵循服务端 AI 给出的 `rank`，前端不做任何重排**（2026-10-17：曾短暂按涨跌幅降序，已回退）

## Hooks
（暂无模块专属 hooks）

## 对外暴露的接口
- 无直接对外暴露的接口，首页为入口页面

## 依赖的 shared/ 中的类型
- `@/shared/components/PageCard.vue` - 页面布局容器
- `@/shared/components/AppBottomBar.vue` - 底部导航栏
- `@/shared/components/SvgIcon.vue` - 图标组件

## 开发注意事项
- 首页数据目前使用 mock，后续需接入 API
- 导航跳转路径已更新为模块化路径
