# 自选股异动详情的独立反证

> 状态：🚧 部分完成（2026-12-17，Vitest 详情及洞察回归 26 项通过，真机验收延期）

insight-detail-move.vue 按可选字段 refutations 挂载 RefutationPanel。未返回时保持旧布局，区分读取异常、尚无记录与单次失败。按 run_id 切换历史，按 claim_id 展开原文，主判断同步高亮，证据按 ID 展开。异步结果需要重新进入详情读取。

tests/refutation.test.ts 与 tests/refutation-detail.test.ts 使用虚构事件，覆盖历史、来源与原文定位。真机补验需记录系统及版本，检查登录、长文本换行、触控展开、切换历史、退出重进及令牌撤销。构建通过不能代替真机验收。

## 联合部署与验证

本次交付默认关闭。效果评估未通过，暂缓优化。真机验收已延期。合并代码不会自动开启功能。

1. 在隔离环境确认 PostgreSQL 已初始化 stock_trace_results，先执行 API 仓库的 sql 文件
   `psql -v ON_ERROR_STOP=1 -f src/db/migrations/044_stock_trace_refutations.sql`，连接由环境提供。检查 `SELECT to_regclass('stock_trace_refutations');` 返回表名。
2. 两端先以 `STOCK_REFUTATION_ENABLED=false` 部署。确认 API 的 INTERNAL_API_TOKEN 与 Agent 内部请求令牌相符，禁止使用默认值。检查 Agent 的 Node 地址、Redis 消费组和模型配置。
3. 获准试运行后先在 API 设置 `STOCK_REFUTATION_ENABLED=true` 并重启，再在 Agent 设置同名变量为 true 并重启。API 同时开放内部写入及有权限的详情读取，已安装新客户端的用户可能看到结果。外部模型调用涉及证据传输和费用，先用合成事件验证。
4. 用新事件检查原归因成功、Redis 对应消息已 ACK、反证可按 result_id 查询。登录持有人重新打开详情检查原句、来源和历史，访客响应应省略 refutations。模型失败时原归因、推送和置信度应保持不变。App 可单独发版，旧服务不返回字段时隐藏面板。

## 回滚

先将 Agent 开关置 false，停止新任务，给在途任务预留最多 105 秒再重启。随后关闭 API 同名开关并重启，重新请求详情确认字段消失和原归因正常。若需紧急隐藏，先关 API，此时在途回写可能失败。保留表和历史。如需回退版本，按各服务上次稳定制品恢复，客户端可退至上版。
