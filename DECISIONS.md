# DAYFLOW — Product & Engineering Decisions

本文件记录第一版中产品要求没有完全写死、或用户已明确回答的决策。后续修改时可据此定位。

## 1. 用户确认的排程口径

| 编号 | 问题 | 决策 | 实现位置 |
| --- | --- | --- | --- |
| A1 | 排程跨度 | **一天**。Planner / Dashboard / Calendar 都可切换日期，但一次只生成所选日期。 | `algorithms/scheduler.ts` |
| A2 | 重复固定事项 | 不局限于课表；任何不可变事项都可设为单次、每天、每周（指定星期），编辑按系列生效。 | `EventForm`、`algorithms/events.ts` |
| A3 | 截止日期与开关 | deadline 是日期；`allowEarlyScheduling=false` 时只在截止日及之后进入排程；`allowPostponement=false` 时绝不允许排到截止日之后，已过期则输出 `deadline-missed`；允许延期时可晚于截止日并显示 `LATE` 警告。 | `scheduler.ts` |
| A4 | 拆分规则 | 最小片段 **30 分钟**；优先整块；Prefer Continuous 最多 2 段，Splittable 最多 3 段；任务总时长小于 30 分钟时可整段安排。 | `scheduler.ts` |
| A5 | 准备时间 | `requiresPreparation=true` 时，在任务前生成独立 **15 分钟 PREP 块**，跟随任务但不计入任务本体时长。 | `scheduler.ts` |
| A6 | 每日任务负荷 | **用户自定义**，Settings 中可设 0–720 分钟；0 表示不设上限。它和“每日保留自由时间”共同限制可排任务量。 | `UserSettings.workloadPreference` |

## 2. 未逐项回答、采用默认值的体验决策

| 编号 | 默认决策 |
| --- | --- |
| B1 语言 | 英文承担海报式大字（标题、按钮、统计标签），中文承担功能文案与表单标签；不做语言切换。 |
| B2 首次进入 | 四步引导；不默认灌入示例数据，空 Dashboard 提供“载入示例”按钮；示例数据全部带 `isSample` 标记，可在 Settings 移除。 |
| B3 移动端 | 桌面端拖拽移动 + 下缘缩放；触屏/粗指针设备不启用拖拽，点按块后在详情中改时间；主要操作均可完成。 |
| B4 周视图 | 只读概览；点击日期进入日视图；拖拽/创建只在日视图。 |
| B5 部署 | HashRouter + Vite `base: './'`；任意仓库名可部署；附带 GitHub Actions workflow。 |
| B6 代码位置 | 位于工作区 `dayflow/` 子目录，不覆盖既有文件。 |

## 3. 排程算法决策

- **确定性**：算法不读取当前时间、不使用随机数；同输入同输出。测试包含确定性用例。
- **硬约束**：睡眠、用餐、HARD 固定事项、锁定块、手动调整块、已完成块、进行中任务块不可被自动排程覆盖。
- **软约束**：SOFT 固定事项可以被安排重叠，但会降低匹配分并产生 warning；不会静默覆盖用户显式锁定的块。
- **优先级**：不是简单相加。`impact = urgency*6 + importance*4 + urgency*importance*18/25`；截止日期压力为 60/50/36/24/14/7；不可延期且已到期 +80；长任务 +0–6。再按截止日期、紧急度、重要度、时长、ID 做确定性 tie-break。
- **空档匹配**：偏好时段 +45；ENERGY ≥4 优先高精力窗口；ENERGY ≤2 偏好非高峰；软事件重叠扣分；空档浪费扣分；越早越好（21:00 前线性加分）。
- **预算**：`min(可规划空档 − 保留自由时间, 每日任务上限 − 已保留任务分钟)`。预算耗尽或找不到连续空档时输出具体原因。
- **拆分**：Splittable / Prefer Continuous 先尝试整块；失败后按空档拆分，单段不小于 30 分钟（任务本身不足 30 分钟除外）；最多 2/3 段。
- **休息**：连续任务达到 `intervalMinutes` 后，在相邻任务之间插入 `durationMinutes` 的 BREAK；单块任务本身不因休息被强行拆分。
- **准备**：PREP 块紧贴任务之前，占用真实时间。
- **重新规划**：保留锁定 / 手动调整 / 进行中 / 已完成块，删除其余自动块后重算；返回 added / moved / removed，UI 高亮变化任务。
- **未安排原因**：`invalid-window`、`no-free-time`、`free-time-protected`、`daily-limit`、`no-contiguous-slot`、`split-limit`、`early-not-allowed`、`scheduled-elsewhere`、`deadline-missed`。
- **跨天任务**：为避免同日重复占用，已在其他日期有未完成块的任务会在当天标记为 `scheduled-elsewhere`，不重复安排。

## 4. 数据与存储

- LocalStorage key：`dayflow.data.v1`；`schemaVersion: 1`。
- 所有实体使用统一 TypeScript 类型；`DataProvider` 是唯一写入入口。
- 修改后 200ms 防抖自动保存；读取时校验格式，损坏则备份到 `dayflow.data.corrupt.<timestamp>` 并重置。
- 导入使用同一套校验器；`schemaVersion > 1` 会被拒绝。
- 导出为完整 JSON；导入替换当前全部数据；清空需输入 `CLEAR` 二次确认。
- 跨标签页通过 `storage` 事件同步。
- 用户数据只存在浏览器；仓库、构建产物和示例数据中都没有真实用户数据。

## 5. 视觉系统

- 色彩：Paper White `#F2EFE6`、Ink Black `#171717`、Signal Red `#E63225`、Industrial Grey `#A7A49C`、Deep Blue `#254B70`、Dark Red `#9F211B`。
- 字体：Archivo Black（海报大字）+ Space Grotesk / IBM Plex Sans（数字与正文）+ 中文系统回退。
- 语言：硬边、2px 黑线、零圆角、4–8px 硬阴影、斜切色块、非对称网格、工业编号、纸张噪点。
- 语义：固定事项黑色、自动任务信号红、手动/已编辑任务米白黑框、休息斜线灰、睡眠/用餐浅色斜纹、冲突红黑斜线。
- 时间块高度严格对应真实时长；小于 18px 的块进入 micro 模式，隐藏文字但保留颜色和可点击区域。
- 动效只用于状态变化：排程块入场、重新规划变化闪烁、模态/Toast、Landing marquee；`prefers-reduced-motion` 下全部关闭。
- 响应式：1280 / 1150 / 980 / 860 / 600 五个断点；移动端使用底部导航、单列布局、Planner 标签页、点按编辑。

## 6. 已知限制 / 后续方向

- 只做单日生成，不做跨天滚动排程。
- 重复事件按系列编辑；没有 occurrence exception。
- 周视图只读。
- 触屏不启用拖拽。
- 无账号、无云同步、无提醒。
- 尚未做 E2E 测试仓库化；本次交付使用本机 Playwright + 系统 Edge 做了真实浏览器验收，临时脚本不进入项目。
- 若未来引入多日排程，应把 `PlanInput.date` 扩展为日期范围，并把跨天任务剩余量建模为独立实体，而不是简单循环调用单日算法。

## 7. 验证记录

- `npm test`：22 个 Vitest 用例全部通过。
- `npm run build`：TypeScript strict 检查 + Vite 生产构建通过（约 288KB JS / 66KB CSS，gzip 后约 91KB / 12KB）。
- 浏览器验收（Playwright + Microsoft Edge）：拖拽、缩放时间、锁定、完成、创建任务/固定事项/个人时间块、生成/接受计划、刷新持久化、导出、非法导入拒绝、有效导入、清空二次确认、首次引导、跳过引导、示例数据载入/移除、移动端无横向溢出、Landing/Settings 锚点不破坏 HashRouter。
