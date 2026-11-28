import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Event, ScheduleBlock, Task } from '../types';
import { useData } from '../state/DataContext';
import { useToday } from '../hooks/useToday';
import { analyzeDay } from '../algorithms/analyze';
import { generatePlan } from '../algorithms/scheduler';
import { dateParts, formatDuration } from '../utils/time';
import { Btn, Stat } from '../components/ui/Primitives';
import { Timeline } from '../components/timeline/Timeline';
import { TaskForm } from '../components/forms/TaskForm';
import { EventForm } from '../components/forms/EventForm';
import { BlockDetailModal, CreateBlockModal } from '../components/forms/BlockModals';
import { CATEGORY_LABEL } from '../utils/labels';

export function Dashboard() {
  const { data, actions, notify } = useData();
  const today = useToday();
  const navigate = useNavigate();
  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [eventFormOpen, setEventFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [eventInitial, setEventInitial] = useState<{ date: string; start: string; end: string } | null>(null);
  const [detailBlock, setDetailBlock] = useState<ScheduleBlock | null>(null);
  const [createAt, setCreateAt] = useState<number | null>(null);
  const [flashIds, setFlashIds] = useState<string[]>([]);

  const stats = useMemo(() => analyzeDay(data, today), [data, today]);
  const parts = dateParts(today);
  const empty = data.tasks.length === 0 && data.events.length === 0;

  const todayTaskIds = useMemo(
    () => new Set(data.blocks.filter((b) => b.date === today && b.taskId).map((b) => b.taskId as string)),
    [data.blocks, today],
  );
  const unscheduled = data.tasks
    .filter(
      (task) =>
        task.status !== 'completed' &&
        task.status !== 'cancelled' &&
        !todayTaskIds.has(task.id) &&
        (task.deadline === today || task.status === 'inbox' || task.status === 'postponed'),
    )
    .slice(0, 5);

  const detailTask = detailBlock?.taskId
    ? data.tasks.find((task) => task.id === detailBlock.taskId)
    : undefined;

  const openNewTask = () => {
    setEditingTask(null);
    setTaskFormOpen(true);
  };
  const openNewEvent = () => {
    setEditingEvent(null);
    setEventInitial(null);
    setEventFormOpen(true);
  };

  const generate = () => {
    const result = generatePlan({
      date: today,
      tasks: data.tasks,
      events: data.events,
      blocks: data.blocks,
      settings: data.settings,
    });
    actions.applyPlan(result);
    const ids = result.blocks.filter((b) => b.source === 'auto').map((b) => b.id);
    setFlashIds(ids);
    window.setTimeout(() => setFlashIds([]), 1800);
    notify(
      `计划已生成：${result.stats.scheduledTaskCount} 项已安排，${result.stats.unscheduledTaskCount} 项未安排`,
      result.stats.unscheduledTaskCount > 0 ? 'info' : 'success',
    );
  };

  return (
    <div className="df-page df-dashboard">
      <header className="df-day-head">
        <div className="df-day-head__date">
          <span className="df-kicker">TODAY / 今日</span>
          <strong className="df-day-head__num">{parts.day}</strong>
          <span className="df-day-head__month">
            {parts.month} {parts.year}
          </span>
          <span className="df-day-head__weekday">{parts.weekday}</span>
        </div>
        <div className="df-day-head__title">
          <h1>
            TODAY'S
            <br />
            <em>PLAN.</em>
          </h1>
          <p>
            {stats.todayTasks} 项任务 · {formatDuration(stats.plannedMinutes)} 已安排 ·{' '}
            {formatDuration(stats.freeMinutes)} 自由时间
          </p>
        </div>
        <div className="df-day-head__index" aria-hidden="true">
          <span>DF</span>
          <strong>01</strong>
          <em>
            LOCAL
            <br />
            SYSTEM
          </em>
        </div>
      </header>

      <div className="df-stat-strip">
        <Stat value={String(stats.todayTasks).padStart(2, '0')} label="TASKS TODAY / 今日任务" />
        <Stat value={String(stats.completedTasks).padStart(2, '0')} label="COMPLETED / 已完成" tone="red" />
        <Stat value={String(Math.max(0, stats.remainingTasks)).padStart(2, '0')} label="REMAINING / 剩余" />
        <Stat value={formatDuration(stats.plannedMinutes)} label="PLANNED / 预计耗时" sub={`${stats.loadPercent}% OF LOAD`} />
        <Stat value={formatDuration(stats.freeMinutes)} label="FREE / 自由时间" tone="red" />
      </div>

      <div className="df-dashboard__grid">
        <section className="df-panel df-panel--timeline">
          <div className="df-panel__head">
            <div>
              <span className="df-kicker">TIMELINE / 时间轴</span>
              <h2>TODAY&apos;S PLAN</h2>
            </div>
            <div className="df-legend" aria-label="图例">
              <span><i className="df-legend__swatch df-legend__swatch--auto" />AUTO / 自动</span>
              <span><i className="df-legend__swatch df-legend__swatch--manual" />MANUAL / 手动</span>
              <span><i className="df-legend__swatch df-legend__swatch--event" />FIXED / 固定</span>
              <span><i className="df-legend__swatch df-legend__swatch--rest" />REST / 休息</span>
            </div>
            <Btn label="GENERATE PLAN" sub="生成计划" variant="red" size="sm" onClick={generate} />
          </div>

          {empty ? (
            <div className="df-empty-inline">
              <div>
                <strong>今天的页面还是空的。</strong>
                <p>添加第一个任务，或载入一组可随时移除的示例数据，看看系统如何运作。</p>
              </div>
              <div className="df-inline">
                <Btn label="ADD TASK" sub="添加任务" variant="red" size="sm" onClick={openNewTask} />
                <Btn label="SAMPLE DATA" sub="示例数据" variant="outline" size="sm" onClick={actions.loadSample} />
              </div>
            </div>
          ) : null}

          <Timeline
            date={today}
            blocks={data.blocks}
            events={data.events}
            tasks={data.tasks}
            settings={data.settings}
            editable
            compact
            onSelectBlock={setDetailBlock}
            onSelectEvent={(event) => {
              setEditingEvent(event);
              setEventInitial(null);
              setEventFormOpen(true);
            }}
            onCreateAt={setCreateAt}
            onMoveBlock={actions.moveBlock}
            onResizeBlock={actions.resizeBlock}
            flashBlockIds={flashIds}
          />

          <div className="df-panel__foot">
            <span>拖拽移动时间块 · 拖动下缘改变时长</span>
            <span>点击空白创建 · 点击块查看详情</span>
          </div>
        </section>

        <aside className="df-rail">
          <div className="df-rail__actions">
            <button type="button" className="df-action-tile df-action-tile--red" onClick={openNewTask}>
              <span className="df-action-tile__en">ADD TASK</span>
              <span className="df-action-tile__zh">添加任务</span>
              <i>+</i>
            </button>
            <button type="button" className="df-action-tile" onClick={openNewEvent}>
              <span className="df-action-tile__en">ADD EVENT</span>
              <span className="df-action-tile__zh">添加固定事项</span>
              <i>+</i>
            </button>
            <button type="button" className="df-action-tile df-action-tile--ink" onClick={generate}>
              <span className="df-action-tile__en">GENERATE PLAN</span>
              <span className="df-action-tile__zh">用算法重排今天</span>
              <i>↻</i>
            </button>
            <button type="button" className="df-action-tile" onClick={() => navigate('/app/calendar')}>
              <span className="df-action-tile__en">CALENDAR</span>
              <span className="df-action-tile__zh">查看日历</span>
              <i>↗</i>
            </button>
          </div>

          <section className="df-rail__panel df-rail__panel--load">
            <span className="df-kicker">LOAD / 今日负荷</span>
            <div className="df-rail__big">
              <strong>{stats.loadPercent}</strong>
              <span>%</span>
            </div>
            <div className="df-meter">
              <span style={{ width: `${Math.min(100, stats.loadPercent)}%` }} />
            </div>
            <p>
              {formatDuration(stats.plannedMinutes)} 已排
              {stats.loadLimitMinutes > 0 ? ` / 上限 ${formatDuration(stats.loadLimitMinutes)}` : ' / 未设上限'}
            </p>
          </section>

          <section className="df-rail__panel df-rail__panel--free">
            <span className="df-kicker">FREE TIME / 剩余自由时间</span>
            <strong className="df-rail__huge">{formatDuration(stats.freeMinutes)}</strong>
            <p>已扣除任务、固定事项、用餐与休息。留白是计划的一部分。</p>
          </section>

          <section className="df-rail__panel">
            <span className="df-kicker">UNSCHEDULED / 未安排</span>
            {unscheduled.length === 0 ? (
              <p className="df-muted">没有待安排任务。</p>
            ) : (
              <ul className="df-mini-list">
                {unscheduled.map((task) => (
                  <li key={task.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTask(task);
                        setTaskFormOpen(true);
                      }}
                    >
                      <span>{task.title}</span>
                      <em>{CATEGORY_LABEL[task.category]} · {task.estimatedDuration}M</em>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Link className="df-text-link" to="/app/tasks">
              OPEN TASKS / 打开任务 →
            </Link>
          </section>

          {stats.conflicts.length > 0 ? (
            <section className="df-rail__panel df-rail__panel--conflict">
              <span className="df-kicker">CONFLICTS / 时间冲突</span>
              <ul className="df-conflict-list">
                {stats.conflicts.slice(0, 3).map((conflict) => (
                  <li key={conflict.id}>
                    <strong>{conflict.labelA}</strong>
                    <span>×</span>
                    <strong>{conflict.labelB}</strong>
                    <em>
                      {String(Math.floor(conflict.startMinutes / 60)).padStart(2, '0')}:
                      {String(conflict.startMinutes % 60).padStart(2, '0')} –{' '}
                      {String(Math.floor(conflict.endMinutes / 60)).padStart(2, '0')}:
                      {String(conflict.endMinutes % 60).padStart(2, '0')}
                    </em>
                  </li>
                ))}
              </ul>
              <Link className="df-text-link" to="/app/calendar">
                INSPECT IN CALENDAR →
              </Link>
            </section>
          ) : null}

          <p className="df-rail__note">
            LOCAL-FIRST / 数据保存在当前浏览器。不会上传，也不会写入仓库。
          </p>
        </aside>
      </div>

      <TaskForm open={taskFormOpen} task={editingTask} onClose={() => setTaskFormOpen(false)} />
      <EventForm
        open={eventFormOpen}
        event={editingEvent}
        initialDate={eventInitial?.date}
        initialStart={eventInitial?.start}
        initialEnd={eventInitial?.end}
        onClose={() => setEventFormOpen(false)}
      />
      <BlockDetailModal
        block={detailBlock}
        task={detailTask}
        onClose={() => setDetailBlock(null)}
        onOpenTask={(task) => {
          setEditingTask(task);
          setTaskFormOpen(true);
        }}
      />
      <CreateBlockModal
        open={createAt !== null}
        date={today}
        startMinutes={createAt ?? 540}
        endMinutes={Math.min(1439, (createAt ?? 540) + 60)}
        onClose={() => setCreateAt(null)}
        onCreateEvent={(start, end) => {
          setCreateAt(null);
          setEditingEvent(null);
          setEventInitial({ date: today, start, end });
          setEventFormOpen(true);
        }}
      />
    </div>
  );
}
