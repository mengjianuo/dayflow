# DAYFLOW

> **MAKE TIME WORK FOR YOU.**
> 让时间为你服务，而不是让你被时间支配。

DayFlow 是一个本地优先的智能日程规划 Web 应用。它把固定事项、睡眠与用餐、任务优先级、精力消耗、截止日期和用户偏好放进同一套真实运行的确定性排程算法里；任务排不下时会明确解释原因，而不是靠压缩休息来“完成更多”。

- 无需注册、无需后端、无需 API Key。
- 所有数据保存在当前浏览器的 LocalStorage，刷新不丢失，也不会写入仓库或上传到服务器。
- 视觉语言：经典苏联构成主义 × 现代数字界面。

> 截图使用可移除的示例数据，仅用于展示界面。

![DAYFLOW Dashboard](docs/preview-dashboard.png)

---

## 功能

### Dashboard
- 今日日期、任务总数、已完成、剩余、预计任务耗时、今日负荷、剩余自由时间。
- 统一时间轴：固定事项、自动任务、手动任务、休息、用餐、睡眠和当前时间线。
- 快捷操作：添加任务、添加固定事项、生成计划、查看日历。
- 未安排任务与时间冲突提示。

### Calendar
- 日视图 / 周视图。
- 日视图支持拖拽移动、拖动下缘改变时长、点击空白新建、点击块查看详情。
- 锁定时间块、标记完成、移除安排、调整时间。
- 自动任务、手动任务、固定事项、休息和冲突有明确视觉区分。
- 周视图为只读概览，点击日期进入日视图。

### Tasks
- 创建、编辑、删除任务。
- 任务分类、预计耗时、截止日期、备注。
- 紧急程度 / 重要程度 / 精力消耗 1–5 档。
- 截止日期自动推荐紧急程度；用户手动改过后不会被系统覆盖。
- 三种完成方式：Single、Prefer Continuous、Splittable。
- 允许延期、允许提前安排、需要额外准备时间。
- 偏好时段多选（软偏好）。
- 状态：Inbox / Scheduled / In Progress / Completed / Postponed / Cancelled。
- 搜索、按状态筛选、快捷完成。
- 固定事项支持单次、每天、每周（指定星期）重复与起止日期。

### Planner
- 三栏布局：待安排任务、计划时间轴、规划分析。
- GENERATE PLAN / REGENERATE PLAN / ACCEPT PLAN 的真实预览与落盘流程。
- 展示已安排/未安排数量、任务负荷、剩余自由时间、冲突、变化任务和未安排原因。
- 重新规划保留锁定块、手动调整块和进行中任务。
- 移动端改为 BACKLOG / PLAN / ANALYSIS 三个标签页。

### Settings
- 起床、睡眠、三餐时间。
- 可规划时间窗口、每日保留自由时间、每日任务负荷上限。
- 休息间隔、休息时长、高精力时段。
- 导出 JSON、导入 JSON（校验 schemaVersion 与字段）、清空本地数据（输入 CLEAR 二次确认）。
- 载入 / 移除带 `SAMPLE` 标记的示例数据。
- 所有设置自动保存。

### Onboarding
- 首次进入四步引导：作息框架 → 用餐 → 可规划时间 → 节奏偏好。
- 可跳过并使用合理默认值。

---

## 技术栈

- React 18 + TypeScript + Vite
- 原生 CSS 设计系统（无 UI 框架）
- LocalStorage + schemaVersion `1`
- React Router（HashRouter，适配 GitHub Pages）
- Vitest（排程算法测试）
- 无后端、无登录、无外部 AI 服务

## 本地运行

```bash
cd dayflow
npm install
npm run dev
```

打开 Vite 输出的地址。

```bash
npm test        # 22 个排程算法测试
npm run build   # tsc + vite build
npm run preview # 预览生产构建
```

## 部署到 GitHub Pages

推荐把 `dayflow/` 目录的内容作为仓库根目录。

1. 将代码推送到 GitHub 仓库的 `main` 分支。
2. 仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。
3. `.github/workflows/deploy.yml` 会自动执行 `npm ci`、`npm test`、`npm run build` 并发布 `dist/`。
4. 部署完成后访问 `https://<user>.github.io/<repo>/`。

`vite.config.ts` 使用 `base: './'`，路由使用 HashRouter，因此不需要为仓库名配置 base，也不需要 404 fallback；刷新页面不会 404。

> 如果你把父目录作为仓库根目录，需要把 `.github/workflows/deploy.yml` 移到父目录，并为 `run` 步骤设置 `working-directory: dayflow`，同时把 artifact 路径改为 `dayflow/dist`、缓存依赖路径改为 `dayflow/package-lock.json`。

## 数据与隐私

- LocalStorage key：`dayflow.data.v1`
- `schemaVersion`：`1`
- 数据结构：`Task` / `Event` / `ScheduleBlock` / `UserSettings` / `AppMeta`
- 所有页面共享同一个 DataProvider，修改自动保存。
- 解析失败会备份损坏数据并重置，同时在界面显示警告。
- 导出 JSON 是唯一的跨设备备份方式；不同浏览器数据彼此独立。
- 仓库不包含任何用户数据，示例数据全部带 `SAMPLE` 标识且可一键移除。

详见 [DECISIONS.md](DECISIONS.md)。

## 目录结构

```text
src/
  algorithms/   排程、优先级、可用时间、冲突检测、数据分析 + 测试
  components/   UI 原语、表单、时间轴、周视图、布局
  pages/        Landing / Setup / Dashboard / Calendar / Tasks / Planner / Settings
  services/     默认设置、工厂、LocalStorage、schema 校验、示例数据
  state/        统一 DataProvider（自动保存、导入导出、跨标签页同步）
  styles/       设计变量、组件样式、页面样式、响应式
  types/        TypeScript 数据模型
  utils/        时间、ID、下载、标签
```

## 排程算法摘要

`generatePlan` 是纯函数，独立于 UI，同样输入得到完全一致输出。

1. 展开当日固定事项，加入睡眠与用餐硬约束。
2. 保留锁定块、手动调整块、已完成块和进行中任务块。
3. 从可规划窗口中扣除硬占用，再扣除每日保留自由时间和用户设定的任务负荷上限。
4. 用加权多因子优先级排序：紧急度 × 重要度、截止日期压力、不可延期加成、长任务适配压力。
5. 为任务匹配合适空档：偏好时段、高精力时段、软约束事件、空档浪费、早晚偏好。
6. 遵守完成方式：Single 不拆；Prefer Continuous 优先整块、必要时最多 2 段；Splittable 最多 3 段，最小片段 30 分钟。
7. 按休息间隔在连续任务之间插入休息；`requiresPreparation` 生成 15 分钟准备块。
8. 检查冲突、超期、拆分上限与预算耗尽，输出可解释的未安排原因。
9. 重新规划保留锁定/手动/进行中/已完成时间块，并只重排其余自动块。

## 已知边界

- **一次规划一天**。这是第一版的产品决策，不做跨天自动填充；跨天任务由截止日期和日历手动安排。
- 重复固定事项按**系列**编辑，暂不支持“只改这一次”的例外实例。
- **周视图只读**，拖拽与创建集中在日视图。
- 移动端/触屏设备不启用拖拽，点按时间块后在详情里调整时间，避免误触。
- 数据只在当前浏览器；没有账号与云同步。
- 没有通知/提醒/后台运行。
- 第一版不包含月度/年度重复、任务依赖、多人协作。

## 测试

```bash
npm test
```

覆盖：空日程、只有固定事项、周重复展开、单任务、竞争任务、无法安排、超过截止日期、不允许延期、Single 无连续空档、Splittable 拆分与 3 段上限、锁定块、手动块保留、固定事项冲突、可用时间不足、每日负荷上限、自由时间保护、准备时间、休息插入、低于 30 分钟碎片保护、重新规划变化、确定性。

## License

个人项目，未附带特定开源许可证。
