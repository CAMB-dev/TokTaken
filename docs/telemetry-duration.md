# TokTaken 运行时长采集与统计口径规范

本文定义 TokTaken 在 Harness 采集端、共享契约层、时序存储驱动（PostgreSQL / 未来 Apache Doris）以及组织总览接口中关于 **Turn / Request 运行时长（`durationMs`）** 的可靠性判定、零值语义、异常封顶与聚合口径。

---

## 1. 核心约定：`durationMs = 0` 表示“时长不可靠或未知”

当采集端无法获得某个 Turn 或 Request 的可靠耗时（例如历史日志回溯缺少结束时间戳）时，**必须上报 `durationMs = 0`**，同时保留 `startedAt`、`endedAt` 以及完整的 Token、费用与计数信息。

| 统计维度 | `durationMs = 0` 的记录是否计入 | 说明 |
| --- | --- | --- |
| 总 Token、各类型 Token 构成、预估费用 | **计入** | Token 与费用核算不依赖耗时 |
| 轮次数（`turnCount`）、请求数（`requestCount`）、时间分桶 | **计入** | 按 `endedAt` / `occurredAt` 正常归桶 |
| 活跃人数（`activeUserCount` / `activeMemberCount`）、个人排名 | **计入** | 只要有 Token/请求活动即视为活跃 |
| 总运行时长（`totalTurnDurationMs`） | **不计入** | 存储层过滤 `duration_ms > 0` |
| 平均轮次时长（`avgTurnDurationMs`）、平均请求延迟（`avgLatencyMs`） | **不计入** | 既不加入分子，也不进入均值分母 |
| 模型有效输出速度（`outputTokensPerSec`） | **不计入** | 仅统计 `duration_ms > 0 AND output_tokens > 0` 的请求，按加权吞吐 `SUM(output_tokens) / (SUM(duration_ms) / 1000)` 计算 |
| 运行时长有效成员数（`activeTurnDurationUserCount` / `activeTurnDurationMemberCount`） | **不计入** | 仅统计至少有 1 条 `duration_ms > 0` Turn 的去重用户，避免无时长历史回溯稀释人均运行时长 |

---

## 2. Harness 采集端规则

### 2.1 通用约束（适用于所有 Harness 适配器）

1. **严禁跨 Turn 边界推算耗时**：估算单次请求耗时时，只能参考同一 Turn 分段内的后续步骤，绝不能借用下一轮 `USER_INPUT` 的时间戳，避免把用户思考、离开或隔夜停顿算进上一轮 Agent 运行时间。
2. **历史回溯无可靠结束时间时记 `0`**：不要在历史扫描中用当前时钟或猜测值填充缺失的结束时间；可靠则精确上报，不可靠则报 `0` 由聚合层自动排除。

### 2.2 Antigravity 适配器实现细节

代码位置：
- `packages/harness-antigravity/src/transcript-parser.ts`
- `packages/harness-antigravity/src/adapter.ts`
- `packages/harness-antigravity/src/sqlite-enrichment.ts`

Antigravity 的 `transcript.jsonl` 仅记录每个 step 的 `created_at`（不包含 `completed_at` 或 `TURN_END`），`Stop` hook 的 stdin 也不携带耗时；精确的 step 结束时间来源于本地会话 SQLite（`conversations/<id>.db`，经 `isEnrichmentConsistentWithStep` 校验 Token 数量一致后才采纳）。

#### Turn 结束时间与 `durationMs` 判定优先级

| 优先级 | 场景与来源 | 生效条件 | 结果 |
| --- | --- | --- | --- |
| 1 | 会话 SQLite `completed_at` | Turn 末尾 step 存在且通过一致性校验的 `completedAtIso` | 判定为可靠结束时间，按 `endedAt - startedAt`（若为 0 则回退为请求耗时之和）计算 `durationMs` |
| 2 | 实时 `Stop` hook 时钟（`latestEndedAtIso = ctx.now`） | 仅 `handleHook` 传入，仅作用于**最后一个 Turn 分段**，且满足 `0 <= hookEndMs - lastStepMs <= 30 分钟`（`MAX_FALLBACK_DURATION_MS = 1_800_000`） | 判定为可靠结束时间，以 `hookEndMs` 作为 `endedAt` 并计算 `durationMs`；超过 30 分钟的陈旧/重放 hook 自动忽略 |
| 3 | 历史回溯（`sync` / `collectTurns`）或缺少 SQLite `completed_at` 的历史 Turn | `collectTurns` 不传 `latestEndedAtIso`，且末尾 step 无 SQLite `completedAtIso` | 保留 `startedAt` / `endedAt` 与全部 Token/费用，**`durationMs` 记为 `0`**，不计入 Agent 运行时长 |

#### 单条 `PLANNER_RESPONSE` 请求耗时估算

1. 优先使用通过一致性校验的 SQLite `durationMs`。
2. 缺失时仅在**当前 Turn 分段（`segment.steps`）内**查找紧邻下一步的 `created_at`（若为最新分段最后一条请求且来自实时 `Stop` hook，则允许回退到 `latestEndedAtIso`）。
3. 仅当 `0 <= delta <= 30 分钟`（`MAX_FALLBACK_DURATION_MS`）时采纳该差值，否则记 `0`。

### 2.3 Codex（CLI / App）适配器实现细节

代码位置：
- `packages/harness-codex/src/rollout-parser.ts`
- `packages/harness-codex/src/adapter.ts`

1. **Turn 运行时长**：优先使用 rollout 中 `event_msg:task_complete` 或 `event_msg:turn_aborted` 携带的精确 `duration_ms`（及 `time_to_first_token_ms`）。当缺失时，仅在同一 Turn 边界内计算 `endedAt - startedAt`，且受 `30 分钟`（`MAX_FALLBACK_DURATION_MS`）封顶；若仅实时 `Stop`/`SubagentStop`/`SessionEnd` hook 提供了可靠结束时钟且满足 `0 <= delta <= 30 分钟` 方可采纳，历史扫描无可靠结束时间时记 `0`。
2. **单条请求耗时**：当 Turn 内仅有 1 条请求且 Turn 拥有精确 `duration_ms` 时继承该值（及 `ttftMs`）；多请求场景下仅使用同一 Turn 内的相邻时间戳差值且受 30 分钟上限约束，不跨 Turn 边界，缺失时记 `0`。

### 2.4 Pi 适配器实现细节

代码位置：
- `packages/harness-pi/src/session-parser.ts`
- `packages/harness-pi/src/adapter.ts`

1. **单条请求耗时**：优先采纳 `assistant` 消息自带的精确 `message.durationMs`；旧版会话未记录 `durationMs` 时，回退计算 `Date.parse(entry.timestamp) - message.timestamp`（即写入完成时间减消息开始时间），仅在 `0 < delta <= 30 分钟` 内采纳，否则记 `0`。
2. **Turn 运行时长**：当 Turn 内请求耗时可靠时优先计算同 Turn 内的起止跨度（若超过 30 分钟则回退为有效请求耗时之和）；无可靠结束时间时记 `0`，不跨用户 Turn 边界。

### 2.5 OpenCode 适配器实现细节

代码位置：
- `packages/harness-opencode/src/db-reader.ts`
- `packages/harness-opencode/src/session-parser.ts`

1. **单条请求耗时与 TTFT**：优先使用 `session_message`（v2）或 `message`（v1）中精确的 `time.completed - time.created` 作为 `durationMs`，并以 `time.streamed - time.created` 计算 `ttftMs`（均受 `0 < delta <= 30 分钟` 合理性校验；无 `completed` 时间戳记 `0`）。
2. **Turn 运行时长**：以同一 Turn 内所有助手请求的最早 `created` 到最晚 `completed`（或同 Turn `idle` 边界）计算，超过 30 分钟时回退为有效请求耗时之和；无可靠完成时间时记 `0`。

---

## 3. 查询契约与存储驱动规则

### 3.1 存储无关契约（`@toktaken/shared`）

代码位置：`packages/shared/src/telemetry/query.ts`

- `TelemetrySummaryQuery.maxTurnDurationMs?: number`：可选的单 Turn 时长封顶阈值（毫秒）。业务层按场景传入，具体 SQL 表达式由存储驱动负责翻译，严禁向 Service 层泄漏数据库方言。
- `TelemetrySummaryMetrics.outputTokensPerSec?: number | null` / `TelemetryBreakdownItem.outputTokensPerSec?: number | null`：有效耗时请求的加权输出速度（`outputTokens / s`），排除 `duration_ms <= 0` 或 `output_tokens <= 0` 的请求。
- `TelemetryBreakdownItem.totalDurationMs?: number`：分组内所有可靠请求耗时之和（`SUM(duration_ms) FILTER (WHERE duration_ms > 0)`），跨 `(harness, model)` 二维组合天然可加、无多模型重复计费问题，用于散点图「累计耗时」维度。
- `TelemetryBreakdownQuery.includeTurnDuration?: boolean` 与 `maxTurnDurationMs?: number`：可选启用单维度或二维组合（含 `secondaryDimension`）的可靠轮均耗时（`TelemetryBreakdownItem.avgTurnDurationMs`），由存储驱动过滤 `t.duration_ms > 0` 并执行单轮封顶。
- `TelemetrySummaryMetrics.activeTurnDurationUserCount?: number`：查询窗口内拥有至少一条 `duration_ms > 0` Turn 的去重用户数。
- `OrganizationOverviewTodayMetrics.activeTurnDurationMemberCount: number`：组织今日有效时长计入成员数。

### 3.2 PostgreSQL 驱动实现

代码位置：`apps/api/app/telemetry/drivers/postgres/postgres_telemetry_store.ts`

在 `querySummary` 与 `queryBreakdown` 中：
- 所有耗时统计与输出速度均排除 `duration_ms <= 0`：
  - `total_duration_ms`：`COALESCE(SUM(duration_ms) FILTER (WHERE duration_ms > 0), 0)`
  - `avg_latency_ms`：`AVG(duration_ms) FILTER (WHERE duration_ms > 0)`
  - `avg_ttft_ms`：`AVG(ttft_ms) FILTER (WHERE ttft_ms > 0)`
  - `output_tokens_per_sec`：`SUM(output_tokens) FILTER (WHERE duration_ms > 0 AND output_tokens > 0) * 1000.0 / SUM(duration_ms) FILTER (WHERE duration_ms > 0 AND output_tokens > 0)`（分母为 0 返回 `NULL`）
  - `avg_turn_duration_ms`：`AVG(<turnDurationExpr>) FILTER (WHERE t.duration_ms > 0)`
  - `total_turn_duration_ms`：`COALESCE(SUM(<turnDurationExpr>) FILTER (WHERE t.duration_ms > 0), 0)`
  - `active_turn_duration_user_count`：`COUNT(DISTINCT t.owner_user_id) FILTER (WHERE t.duration_ms > 0)`
- 当 `query.maxTurnDurationMs` 为正有限数时，`<turnDurationExpr>` 翻译为 `LEAST(t.duration_ms, ?)`，否则为 `t.duration_ms`。
- 当 `queryBreakdown` 传入 `includeTurnDuration: true` 时：单维度 `harness` 直接按 `telemetry_turns.harness` 分组求均值；其余单维度（`model`、`reasoningEffort` 等）及二维组合（如 `harness × model`）通过 `telemetry_requests` 去重 Turn 键与 `telemetry_turns` 关联后按单键或组合键求可靠轮均耗时。

### 3.3 未来 Apache Doris 驱动对齐要求

代码位置：`apps/api/app/telemetry/drivers/doris/doris_telemetry_store.ts`

实现 Doris `querySummary` 与 `queryBreakdown` 时必须保持与 PostgreSQL 完全一致的聚合语义：
1. 对 `avg_latency_ms`、`avg_ttft_ms`、`output_tokens_per_sec`、`avg_turn_duration_ms`、`total_turn_duration_ms` 与 `active_turn_duration_user_count` 过滤 `duration_ms > 0`（如使用 `CASE WHEN duration_ms > 0 THEN ... END` 条件聚合）。
2. 当传入 `maxTurnDurationMs > 0` 时，在驱动内部对单条 Turn 应用 `LEAST(duration_ms, ?)` 封顶；当 `queryBreakdown` 启用 `includeTurnDuration` 时，同样排除 `duration_ms <= 0` 并应用封顶。

---

## 4. 组织总览「人均 Agent 运行时长」口径

代码位置：
- 后端：`apps/api/app/services/telemetry_analytics_service.ts`（`getOrganizationOverview`）
- 前端：`apps/web/app/components/features/console/OrganizationOverviewKpiGrid.vue`、`apps/web/app/lib/telemetry-format.ts`

1. **单 Turn 30 分钟封顶**：组织总览查询今日与昨日同期摘要时统一传入 `maxTurnDurationMs = 30 * 60 * 1000`（`MAX_OVERVIEW_TURN_DURATION_MS`），用于防御休眠、锁屏、审批等待导致的长尾离群值，同时对历史已入库的偏大脏数据兜底。
2. **多会话并发允许超过 24 小时**：封顶施加在**单个 Turn** 上，而非每人每日总时长；成员并行运行多个会话或子代理时，累计人均时长可以合法超过 24 小时（`86,400 s`），前端格式化按毫秒、秒、分钟、小时与天自动进位展示（如 `1d 4h`、`18h 15m`）。
3. **人均计算公式**：
   - 当 `activeTurnDurationMemberCount > 0`：`Math.round(totalTurnDurationMs / activeTurnDurationMemberCount)`。
   - 当 `activeTurnDurationMemberCount === 0`：返回 `null`（不返回 `0`），界面显示 `—`，Tooltip 提示“今日暂无有效运行时长记录”。
   - 昨日同期基数使用相同口径（`yesterdayTurnDurationMemberCount > 0`），任一侧为 `null` 时环比返回 `null`。
4. **Tooltip 展示**：存在有效记录时，Tooltip 同时展示总时长与有效计入人数（`activeTurnDurationMemberCount`）；若当日活跃人数大于有效计入人数，补充展示活跃人数（`activeMemberCount`）以便解释口径差异。
