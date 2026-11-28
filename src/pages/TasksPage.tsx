import { useMemo, useState } from 'react';
import type { Event, Task, TaskStatus } from '../types';
import { useData } from '../state/DataContext';
import { useToday } from '../hooks/useToday';
import { CATEGORY_LABEL, EVENT_TYPE_LABEL, MODE_LABEL, STATUS_LABEL, recurrenceLabel } from '../utils/labels';
import { formatDateShort, formatDuration } from '../utils/time';
import { Badge, Btn, EmptyState, Segmented, Stat, Field } from '../components/ui/Primitives';
import { TaskForm } from '../components/forms/TaskForm';
import { EventForm } from '../components/forms/EventForm';

const FILTERS = [
  { value: 'all', label: 'ALL / 全部' },
  { value: 'inbox', label: 'INBOX / 收集箱' },
  { value: 'scheduled', label: 'SCHEDULED / 已安排' },
  { value: 'in-progress', label: 'DOING / 进行中' },
  { value: 'completed', label: 'DONE / 已完成' },
  { value: 'postponed', label: 'POSTPONED / 已延期' },
  { value: 'cancelled', label: 'CANCELLED / 已取消' },
];

const STATUS_ORDER: Record<TaskStatus, number> = {
  'in-progress': 0,
  scheduled: 1,
  inbox: 2,
  postponed: 3,
  completed: 4,
  cancelled: 5,
};

function MiniBars({ label, value }: { label: string; value: number }) {
  return (
    <span className="df-mini-bars" title={`${label}: ${value}/5`}>
      <em>{label}</em>
      {[1, 2, 3, 4, 5].map((n) => (
        <i key={n} className={n <= value ? 'is-on' : ''} />
      ))}
    </span>
  );
}

export function TasksPage() {
  const { data, actions } = useData();
  const today = useToday();
  const [tab, setTab] = useState<'tasks' | 'events'>('tasks');
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [eventFormOpen, setEventFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);

  const filteredTasks = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return data.tasks
      .filter((task) => filter === 'all' || task.status === filter)
      .filter(
        (task) =>
          !normalized ||
          task.title.toLowerCase().includes(normalized) ||
          task.notes.toLowerCase().includes(normalized) ||
          CATEGORY_LABEL[task.category].toLowerCase().includes(normalized),
      )
      .sort((a, b) => {
        const statusDelta = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
        if (statusDelta !== 0) return statusDelta;
        return b.urgency - a.urgency || b.importance - a.importance;
      });
  }, [data.tasks, filter, query]);

  const activeTasks = data.tasks.filter((task) => task.status !== 'completed' && task.status !== 'cancelled');
  const scheduledTasks = data.tasks.filter((task) => task.status === 'scheduled');
  const completedTasks = data.tasks.filter((task) => task.status === 'completed');

  const openTask = (task: Task | null) => {
    setEditingTask(task);
    setTaskFormOpen(true);
  };

  return (
    <div className="df-page df-tasks-page">
      <header className="df-page-head">
        <div className="df-page-head__title">
          <span className="df-kicker">04 / TASKS / 任务</span>
          <h1>
            THE <em>QUEUE.</em>
          </h1>
          <p>所有任务共用一个数据源。编辑这里，Dashboard 与 Planner 同步变化。</p>
        </div>
        <div className="df-page-head__side">
          <Segmented
            options={[
              { value: 'tasks', label: `TASKS / 任务 ${data.tasks.length}` },
              { value: 'events', label: `EVENTS / 固定事项 ${data.events.length}` },
            ]}
            value={tab}
            onChange={(next) => setTab(next as 'tasks' | 'events')}
            ariaLabel="任务或固定事项"
          />
          {tab === 'tasks' ? (
            <Btn label="NEW TASK" sub="新建任务" variant="red" onClick={() => openTask(null)} />
          ) : (
            <Btn
              label="NEW EVENT"
              sub="新建固定事项"
              variant="red"
              onClick={() => {
                setEditingEvent(null);
                setEventFormOpen(true);
              }}
            />
          )}
        </div>
      </header>

      <div className="df-stat-strip df-stat-strip--compact">
        <Stat value={String(activeTasks.length).padStart(2, '0')} label="ACTIVE / 活跃任务" />
        <Stat value={String(scheduledTasks.length).padStart(2, '0')} label="SCHEDULED / 已安排" tone="red" />
        <Stat value={String(completedTasks.length).padStart(2, '0')} label="COMPLETED / 已完成" />
        <Stat value={String(data.events.length).padStart(2, '0')} label="FIXED EVENTS / 固定事项" />
      </div>

      {tab === 'tasks' ? (
        <>
          <div className="df-toolbar">
            <label className="df-search">
              <span className="df-search__icon" aria-hidden="true">⌕</span>
              <input
                className="df-input"
                value={query}
                onChange={(changeEvent) => setQuery(changeEvent.target.value)}
                placeholder="搜索任务名称、备注或分类…"
                aria-label="搜索任务"
              />
              {query ? (
                <button type="button" onClick={() => setQuery('')} aria-label="清除搜索">
                  ×
                </button>
              ) : null}
            </label>
            <div className="df-chips">
              {FILTERS.map((option) => (
                <button
                  type="button"
                  key={option.value}
                  className={`df-chip ${filter === option.value ? 'is-active' : ''}`}
                  onClick={() => setFilter(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <span className="df-toolbar__count">
              {filteredTasks.length} / {data.tasks.length}
            </span>
          </div>

          {data.tasks.length === 0 ? (
            <EmptyState
              kicker="NO TASKS / 还没有任务"
              title="从第一个真实任务开始。"
              description="任务会进入 Inbox，之后由排程算法安排进合适的空档。"
            >
              <Btn label="ADD TASK" sub="添加任务" variant="red" onClick={() => openTask(null)} />
              <Btn label="LOAD SAMPLE" sub="载入示例" variant="outline" onClick={actions.loadSample} />
            </EmptyState>
          ) : filteredTasks.length === 0 ? (
            <EmptyState
              kicker="NO MATCH / 没有匹配"
              title="换个条件试试。"
              description="当前筛选或搜索条件下没有任务。"
            >
              <Btn label="CLEAR FILTERS" sub="清除筛选" variant="outline" onClick={() => { setFilter('all'); setQuery(''); }} />
            </EmptyState>
          ) : (
            <div className="df-task-list">
              {filteredTasks.map((task) => {
                const overdue = Boolean(task.deadline && task.deadline < today && task.status !== 'completed');
                return (
                  <article
                    key={task.id}
                    className={`df-task-row ${task.status === 'completed' ? 'is-done' : ''}`}
                    onClick={() => openTask(task)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        openTask(task);
                      }
                    }}
                  >
                    <button
                      type="button"
                      className={`df-task-check ${task.status === 'completed' ? 'is-checked' : ''}`}
                      aria-label={task.status === 'completed' ? '标记为未完成' : '标记为完成'}
                      onClick={(event) => {
                        event.stopPropagation();
                        actions.setTaskStatus(task.id, task.status === 'completed' ? 'scheduled' : 'completed');
                      }}
                    >
                      {task.status === 'completed' ? '✓' : ''}
                    </button>

                    <div className="df-task-row__main">
                      <div className="df-task-row__titleline">
                        <h3>{task.title}</h3>
                        {task.isSample ? <Badge tone="muted">SAMPLE</Badge> : null}
                        {overdue ? <Badge tone="red">OVERDUE</Badge> : null}
                      </div>
                      <div className="df-task-row__meta">
                        <span>{CATEGORY_LABEL[task.category]}</span>
                        <span>{formatDuration(task.estimatedDuration)}</span>
                        <span>{MODE_LABEL[task.completionMode]}</span>
                        <span>{task.deadline ? `DUE ${formatDateShort(task.deadline)}` : 'NO DEADLINE'}</span>
                        {task.status === 'in-progress' ? <span className="df-task-row__live">● IN PROGRESS</span> : null}
                      </div>
                      {task.notes ? <p className="df-task-row__notes">{task.notes}</p> : null}
                    </div>

                    <div className="df-task-row__attrs">
                      <MiniBars label="URG" value={task.urgency} />
                      <MiniBars label="IMP" value={task.importance} />
                      <MiniBars label="NRG" value={task.energyDemand} />
                    </div>

                    <div className="df-task-row__status">
                      <Badge
                        tone={
                          task.status === 'completed'
                            ? 'muted'
                            : task.status === 'in-progress'
                              ? 'red'
                              : task.status === 'scheduled'
                                ? 'ink'
                                : 'line'
                        }
                      >
                        {STATUS_LABEL[task.status]}
                      </Badge>
                      <span className="df-task-row__open">→</span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <>
          {data.events.length === 0 ? (
            <EmptyState
              kicker="NO FIXED EVENTS / 没有固定事项"
              title="先把不可变的时间固定下来。"
              description="课程、会议、工作与睡眠等固定事项会成为排程的硬边界。"
            >
              <Btn
                label="ADD EVENT"
                sub="添加固定事项"
                variant="red"
                onClick={() => {
                  setEditingEvent(null);
                  setEventFormOpen(true);
                }}
              />
            </EmptyState>
          ) : (
            <div className="df-event-list">
              {data.events.map((event) => (
                <article
                  key={event.id}
                  className="df-event-row"
                  onClick={() => {
                    setEditingEvent(event);
                    setEventFormOpen(true);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(keyEvent) => {
                    if (keyEvent.key === 'Enter' || keyEvent.key === ' ') {
                      keyEvent.preventDefault();
                      setEditingEvent(event);
                      setEventFormOpen(true);
                    }
                  }}
                >
                  <div className="df-event-row__time">
                    <strong>{event.startTime}</strong>
                    <span>→</span>
                    <strong>{event.endTime}</strong>
                  </div>
                  <div className="df-event-row__main">
                    <div className="df-event-row__titleline">
                      <h3>{event.title}</h3>
                      {event.isSample ? <Badge tone="muted">SAMPLE</Badge> : null}
                      <Badge tone={event.constraintLevel === 'hard' ? 'ink' : 'line'}>
                        {event.constraintLevel.toUpperCase()}
                      </Badge>
                    </div>
                    <div className="df-event-row__meta">
                      <span>{EVENT_TYPE_LABEL[event.type]}</span>
                      <span>{recurrenceLabel(event)}</span>
                      <span>FROM {formatDateShort(event.startDate)}</span>
                      {event.endDate ? <span>UNTIL {formatDateShort(event.endDate)}</span> : null}
                    </div>
                    {event.notes ? <p className="df-task-row__notes">{event.notes}</p> : null}
                  </div>
                  <span className="df-task-row__open">→</span>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      <div className="df-tasks-foot">
        <Field en="DATA SOURCE" zh="数据来源">
          <p className="df-muted">
            所有任务与固定事项都存储在浏览器 LocalStorage。刷新页面、关闭浏览器后仍然保留。
          </p>
        </Field>
      </div>

      <TaskForm open={taskFormOpen} task={editingTask} onClose={() => setTaskFormOpen(false)} />
      <EventForm open={eventFormOpen} event={editingEvent} onClose={() => setEventFormOpen(false)} />
    </div>
  );
}
