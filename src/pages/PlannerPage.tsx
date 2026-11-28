import { useEffect, useMemo, useState } from 'react';
import type { Task } from '../types';
import { useData } from '../state/DataContext';
import { useToday } from '../hooks/useToday';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { analyzeDay, taskRemainingMinutes } from '../algorithms/analyze';
import { generatePlan, type PlanResult } from '../algorithms/scheduler';
import { sortTasksByPriority } from '../algorithms/priority';
import { addDays, dateParts, formatClock, formatDuration } from '../utils/time';
import { Badge, Btn } from '../components/ui/Primitives';
import { Timeline } from '../components/timeline/Timeline';
import { TaskForm } from '../components/forms/TaskForm';
import { BlockDetailModal } from '../components/forms/BlockModals';
import { CATEGORY_LABEL, REASON_LABEL, STATUS_LABEL } from '../utils/labels';
import type { ScheduleBlock } from '../types';

type PanelTab = 'backlog' | 'plan' | 'analysis';

export function PlannerPage() {
  const { data, actions, notify } = useData();
  const today = useToday();
  const [date, setDate] = useState(today);
  const [preview, setPreview] = useState<PlanResult | null>(null);
  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [detailBlock, setDetailBlock] = useState<ScheduleBlock | null>(null);
  const isNarrow = useMediaQuery('(max-width: 980px)');
  const [tab, setTab] = useState<PanelTab>('plan');

  const parts = dateParts(date);
  const dayBlocks = useMemo(() => data.blocks.filter((b) => b.date === date), [data.blocks, date]);
  const analysis = useMemo(() => analyzeDay(data, date), [data, date]);
  const projection = useMemo(
    () =>
      generatePlan({
        date,
        tasks: data.tasks,
        events: data.events,
        blocks: data.blocks,
        settings: data.settings,
      }),
    [date, data.tasks, data.events, data.blocks, data.settings],
  );

  useEffect(() => {
    setPreview(null);
  }, [date, data.tasks, data.events, data.blocks, data.settings]);

  const displayBlocks = preview ? preview.blocks : dayBlocks;
  const panelStats = preview ? preview.stats : projection.stats;
  const unscheduled = preview ? preview.unscheduled : projection.unscheduled;
  const deferred = preview ? preview.deferred : projection.deferred;
  const conflicts = preview ? preview.conflicts : analysis.conflicts;
  const changes = preview ? preview.changes : projection.changes;

  const activeTasks = data.tasks.filter((t) => t.status !== 'completed' && t.status !== 'cancelled');
  const orderedTasks = useMemo(() => sortTasksByPriority(activeTasks, date), [activeTasks, date]);
  const backlogTasks = orderedTasks.filter((task) => taskRemainingMinutes(task, data.blocks) > 0);
  const scheduledTaskIds = useMemo(
    () => new Set(displayBlocks.filter((b) => b.taskId).map((b) => b.taskId as string)),
    [displayBlocks],
  );

  const loadPercent = useMemo(() => {
    const limit = data.settings.workloadPreference.dailyLimitMinutes;
    if (limit > 0) return Math.min(100, Math.round((panelStats.plannedMinutes / limit) * 100));
    const capacity = panelStats.capacityMinutes || 1;
    return Math.min(100, Math.round((panelStats.plannedMinutes / capacity) * 100));
  }, [panelStats, data.settings.workloadPreference.dailyLimitMinutes]);

  const titleOf = (id: string) => data.tasks.find((task) => task.id === id)?.title ?? id;

  const generate = () => {
    const result = generatePlan({
      date,
      tasks: data.tasks,
      events: data.events,
      blocks: data.blocks,
      settings: data.settings,
    });
    setPreview(result);
    if (isNarrow) setTab('plan');
    notify(
      `预览已生成：${result.stats.scheduledTaskCount} 项安排，${result.stats.unscheduledTaskCount} 项未安排`,
      result.stats.unscheduledTaskCount > 0 ? 'info' : 'success',
    );
  };

  const accept = () => {
    if (!preview) return;
    actions.applyPlan(preview);
    notify('计划已接受并写入日程', 'success');
    setPreview(null);
  };

  return (
    <div className="df-page df-planner-page">
      <header className="df-page-head">
        <div className="df-page-head__title">
          <span className="df-kicker">05 / PLANNER / 排程</span>
          <h1>
            THE <em>ENGINE.</em>
          </h1>
          <p>确定性启发式排程。读取硬约束、精力、偏好与截止日期，真实计算每一块时间。</p>
        </div>
        <div className="df-page-head__side">
          <div className="df-date-nav">
            <button type="button" onClick={() => setDate((current) => addDays(current, -1))} aria-label="前一天">
              ←
            </button>
            <button type="button" className="df-date-nav__today" onClick={() => setDate(today)}>
              TODAY
            </button>
            <button type="button" onClick={() => setDate((current) => addDays(current, 1))} aria-label="后一天">
              →
            </button>
          </div>
          <div className="df-calendar-head__date df-calendar-head__date--small">
            <strong>{parts.day}</strong>
            <div>
              <span>{parts.monthShort}</span>
              <em>{parts.weekdayShort}</em>
            </div>
          </div>
          <Btn label="ADD TASK" sub="添加任务" size="sm" onClick={() => { setEditingTask(null); setTaskFormOpen(true); }} />
        </div>
      </header>

      {isNarrow ? (
        <div className="df-planner-tabs">
          {(
            [
              ['backlog', 'BACKLOG / 待安排'],
              ['plan', 'PLAN / 时间轴'],
              ['analysis', 'ANALYSIS / 分析'],
            ] as Array<[PanelTab, string]>
          ).map(([value, label]) => (
            <button
              type="button"
              key={value}
              className={tab === value ? 'is-active' : ''}
              onClick={() => setTab(value)}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="df-planner">
        {!isNarrow || tab === 'backlog' ? (
          <aside className="df-planner__col df-planner__backlog">
            <div className="df-planner__head">
              <span className="df-kicker">BACKLOG / 待安排</span>
              <strong>{backlogTasks.length}</strong>
            </div>
            <div className="df-planner__scroll">
              {backlogTasks.length === 0 ? (
                <p className="df-muted">没有活跃任务。添加一个任务开始规划。</p>
              ) : (
                <ul className="df-backlog">
                  {backlogTasks.map((task, index) => {
                    const isPlanned = scheduledTaskIds.has(task.id);
                    const remaining = taskRemainingMinutes(task, data.blocks);
                    return (
                      <li key={task.id}>
                        <button
                          type="button"
                          className={`df-backlog__item ${isPlanned ? 'is-planned' : ''}`}
                          onClick={() => {
                            setEditingTask(task);
                            setTaskFormOpen(true);
                          }}
                        >
                          <span className="df-backlog__index">{String(index + 1).padStart(2, '0')}</span>
                          <span className="df-backlog__body">
                            <strong>{task.title}</strong>
                            <em>
                              {CATEGORY_LABEL[task.category]} · {formatDuration(remaining)} ·{' '}
                              {STATUS_LABEL[task.status]}
                            </em>
                            <span className="df-backlog__meta">
                              {task.deadline ? `DUE ${task.deadline}` : 'NO DEADLINE'}
                              {task.requiresPreparation ? ' · +PREP' : ''}
                            </span>
                          </span>
                          {isPlanned ? <span className="df-backlog__flag">IN PLAN</span> : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            <div className="df-planner__foot">
              <Btn
                label="ADD TASK"
                sub="添加任务"
                size="sm"
                variant="outline"
                block
                onClick={() => { setEditingTask(null); setTaskFormOpen(true); }}
              />
            </div>
          </aside>
        ) : null}

        {!isNarrow || tab === 'plan' ? (
          <section className="df-planner__col df-planner__timeline">
            <div className="df-planner__head">
              <span className="df-kicker">PLAN / 时间轴</span>
              <span className="df-planner__date">
                {parts.monthShort} {parts.day} · {parts.weekdayShort}
              </span>
            </div>

            <div className="df-planner__actions">
              <Btn
                label={preview ? 'REGENERATE PLAN' : 'GENERATE PLAN'}
                sub={preview ? '重新计算' : '生成计划'}
                variant="red"
                size="sm"
                onClick={generate}
              />
              <Btn
                label="ACCEPT PLAN"
                sub="接受并写入"
                variant="ink"
                size="sm"
                disabled={!preview}
                onClick={accept}
              />
              {preview ? (
                <Badge tone="red">
                  PREVIEW / 预览 · {preview.changes.changedTaskIds.length} 项变化
                </Badge>
              ) : (
                <Badge tone="muted">CURRENT PLAN / 当前计划</Badge>
              )}
            </div>

            {preview ? (
              <div className="df-preview-banner">
                <span>PREVIEW ONLY / 尚未写入日程</span>
                <em>点击 ACCEPT PLAN 后，锁定与手动调整块保持不变。</em>
              </div>
            ) : null}

            <Timeline
              date={date}
              blocks={displayBlocks}
              events={data.events}
              tasks={data.tasks}
              settings={data.settings}
              onSelectBlock={preview ? undefined : setDetailBlock}
              changedTaskIds={preview ? preview.changes.changedTaskIds : undefined}
              flashBlockIds={
                preview
                  ? preview.blocks.filter((block) => block.source === 'auto').map((block) => block.id)
                  : undefined
              }
              compact
            />

            <div className="df-panel__foot">
              <span>预览不会修改数据，接受后才落盘</span>
              <span>锁定与手动块优先保留</span>
            </div>
          </section>
        ) : null}

        {!isNarrow || tab === 'analysis' ? (
          <aside className="df-planner__col df-planner__analysis">
            <div className="df-planner__head">
              <span className="df-kicker">ANALYSIS / 分析</span>
              <span className="df-planner__date">{preview ? 'PREVIEW' : 'PROJECTED'}</span>
            </div>
            <div className="df-planner__scroll">
              <div className="df-analysis__stats">
                <div>
                  <strong>{panelStats.scheduledTaskCount}</strong>
                  <span>SCHEDULED / 已安排</span>
                </div>
                <div>
                  <strong>{unscheduled.length}</strong>
                  <span>UNSCHEDULED / 未安排</span>
                </div>
                <div>
                  <strong>{formatDuration(panelStats.plannedMinutes)}</strong>
                  <span>PLANNED / 任务耗时</span>
                </div>
                <div>
                  <strong>{formatDuration(panelStats.freeMinutes)}</strong>
                  <span>FREE / 剩余自由</span>
                </div>
              </div>

              <div className="df-analysis__block">
                <span className="df-kicker">LOAD / 负荷</span>
                <div className="df-meter df-meter--thick">
                  <span style={{ width: `${loadPercent}%` }} />
                </div>
                <p>
                  {loadPercent}% · 上限{' '}
                  {data.settings.workloadPreference.dailyLimitMinutes > 0
                    ? formatDuration(data.settings.workloadPreference.dailyLimitMinutes)
                    : '未设置'}
                </p>
              </div>

              <div className="df-analysis__block">
                <span className="df-kicker">CHANGES / 本次变化</span>
                {changes.changedTaskIds.length === 0 ? (
                  <p className="df-muted">没有任务位置变化。</p>
                ) : (
                  <ul className="df-change-list">
                    {changes.added.length > 0 ? (
                      <li>
                        <strong>ADDED</strong>
                        <span>{changes.added.map(titleOf).join(' / ')}</span>
                      </li>
                    ) : null}
                    {changes.moved.length > 0 ? (
                      <li>
                        <strong>MOVED</strong>
                        <span>{changes.moved.map(titleOf).join(' / ')}</span>
                      </li>
                    ) : null}
                    {changes.removed.length > 0 ? (
                      <li>
                        <strong>REMOVED</strong>
                        <span>{changes.removed.map(titleOf).join(' / ')}</span>
                      </li>
                    ) : null}
                  </ul>
                )}
              </div>

              <div className="df-analysis__block">
                <span className="df-kicker">UNSCHEDULED / 未安排原因</span>
                {unscheduled.length === 0 ? (
                  <p className="df-muted">所有可安排任务都已进入计划。</p>
                ) : (
                  <ul className="df-reason-list">
                    {unscheduled.map((item) => (
                      <li key={`${item.taskId}-${item.reason}`}>
                        <strong>{titleOf(item.taskId)}</strong>
                        <span>{REASON_LABEL[item.reason]}</span>
                        {item.remainingMinutes > 0 ? (
                          <em>剩余 {formatDuration(item.remainingMinutes)}</em>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {deferred.length > 0 ? (
                <div className="df-analysis__block">
                  <span className="df-kicker">DEFERRED / 暂不进入排程</span>
                  <ul className="df-reason-list">
                    {deferred.map((item) => (
                      <li key={`${item.taskId}-${item.reason}`}>
                        <strong>{titleOf(item.taskId)}</strong>
                        <span>{REASON_LABEL[item.reason]}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="df-analysis__block">
                <span className="df-kicker">CONFLICTS / 冲突</span>
                {conflicts.length === 0 ? (
                  <p className="df-muted">没有检测到时间冲突。</p>
                ) : (
                  <ul className="df-conflict-list">
                    {conflicts.slice(0, 5).map((conflict) => (
                      <li key={conflict.id}>
                        <strong>{conflict.labelA}</strong>
                        <span>×</span>
                        <strong>{conflict.labelB}</strong>
                        <em>
                          {formatClock(conflict.startMinutes)}–{formatClock(conflict.endMinutes)}
                        </em>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <p className="df-rail__note">
                {preview
                  ? '预览使用当前任务、固定事项和设置计算。接受前可以返回修改。'
                  : '这是当前数据下的下一次排程预测，用于提前发现风险。'}
              </p>
            </div>
          </aside>
        ) : null}
      </div>

      <TaskForm open={taskFormOpen} task={editingTask} onClose={() => setTaskFormOpen(false)} />
      <BlockDetailModal
        block={detailBlock}
        task={detailBlock?.taskId ? data.tasks.find((task) => task.id === detailBlock.taskId) : undefined}
        onClose={() => setDetailBlock(null)}
        onOpenTask={(task) => {
          setEditingTask(task);
          setTaskFormOpen(true);
        }}
      />
    </div>
  );
}
