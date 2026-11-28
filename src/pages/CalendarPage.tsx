import { useMemo, useState } from 'react';
import type { Event, ScheduleBlock, Task } from '../types';
import { useData } from '../state/DataContext';
import { useToday } from '../hooks/useToday';
import { analyzeDay } from '../algorithms/analyze';
import { generatePlan } from '../algorithms/scheduler';
import { addDays, dateParts, formatClock, formatDuration } from '../utils/time';
import { Badge, Btn, Segmented } from '../components/ui/Primitives';
import { Timeline } from '../components/timeline/Timeline';
import { WeekGrid } from '../components/timeline/WeekGrid';
import { TaskForm } from '../components/forms/TaskForm';
import { EventForm } from '../components/forms/EventForm';
import { BlockDetailModal, CreateBlockModal } from '../components/forms/BlockModals';
import { EVENT_TYPE_LABEL, recurrenceLabel } from '../utils/labels';

export function CalendarPage() {
  const { data, actions, notify } = useData();
  const today = useToday();
  const [date, setDate] = useState(today);
  const [view, setView] = useState<'day' | 'week'>('day');
  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [eventFormOpen, setEventFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [eventInitial, setEventInitial] = useState<{ date: string; start: string; end: string } | null>(null);
  const [detailBlock, setDetailBlock] = useState<ScheduleBlock | null>(null);
  const [createAt, setCreateAt] = useState<number | null>(null);

  const stats = useMemo(() => analyzeDay(data, date), [data, date]);
  const parts = dateParts(date);
  const detailTask = detailBlock?.taskId
    ? data.tasks.find((task) => task.id === detailBlock.taskId)
    : undefined;

  const shift = (direction: number) => {
    setDate((current) => addDays(current, view === 'week' ? direction * 7 : direction));
  };

  const openNewEvent = (start?: string, end?: string) => {
    setEditingEvent(null);
    setEventInitial(
      start && end ? { date, start, end } : { date, start: '09:00', end: '10:00' },
    );
    setEventFormOpen(true);
  };

  const generate = () => {
    const result = generatePlan({
      date,
      tasks: data.tasks,
      events: data.events,
      blocks: data.blocks,
      settings: data.settings,
    });
    actions.applyPlan(result);
    notify(
      `${parts.monthShort} ${parts.day} 已生成：${result.stats.scheduledTaskCount} 项安排 / ${result.stats.unscheduledTaskCount} 项未安排`,
      result.stats.unscheduledTaskCount > 0 ? 'info' : 'success',
    );
  };

  return (
    <div className="df-page df-calendar-page">
      <header className="df-page-head">
        <div className="df-page-head__title">
          <span className="df-kicker">03 / CALENDAR / 日历</span>
          <h1>
            THE <em>GRID.</em>
          </h1>
          <p>{date === today ? 'TODAY / 今天' : 'SELECTED DAY / 选定日期'} · 点击空白创建，拖拽调整</p>
        </div>
        <div className="df-page-head__side">
          <div className="df-date-nav">
            <button type="button" onClick={() => shift(-1)} aria-label="上一段">
              ←
            </button>
            <button type="button" className="df-date-nav__today" onClick={() => setDate(today)}>
              TODAY
            </button>
            <button type="button" onClick={() => shift(1)} aria-label="下一段">
              →
            </button>
          </div>
          <input
            type="date"
            className="df-input df-input--date"
            value={date}
            onChange={(event) => event.target.value && setDate(event.target.value)}
            aria-label="选择日期"
          />
          <Segmented
            options={[
              { value: 'day', label: 'DAY / 日' },
              { value: 'week', label: 'WEEK / 周' },
            ]}
            value={view}
            onChange={(next) => setView(next as 'day' | 'week')}
            ariaLabel="日历视图"
          />
          <div className="df-inline">
            <Btn label="ADD TASK" sub="添加任务" size="sm" onClick={() => { setEditingTask(null); setTaskFormOpen(true); }} />
            <Btn label="ADD EVENT" sub="固定事项" size="sm" onClick={() => openNewEvent()} />
            <Btn label="GENERATE" sub="生成当天" size="sm" variant="red" onClick={generate} />
          </div>
        </div>
      </header>

      <div className="df-calendar-head">
        <div className="df-calendar-head__date">
          <strong>{parts.day}</strong>
          <div>
            <span>{parts.month} {parts.year}</span>
            <em>{parts.weekday}</em>
          </div>
        </div>
        <div className="df-calendar-head__stats">
          <span>
            <strong>{stats.todayTasks}</strong> TASKS
          </span>
          <span>
            <strong>{formatDuration(stats.plannedMinutes)}</strong> PLANNED
          </span>
          <span>
            <strong>{formatDuration(stats.freeMinutes)}</strong> FREE
          </span>
        </div>
        <Badge tone={stats.conflicts.length ? 'red' : 'muted'}>
          {stats.conflicts.length ? `${stats.conflicts.length} CONFLICTS` : 'NO CONFLICTS / 无冲突'}
        </Badge>
      </div>

      {stats.conflicts.length > 0 ? (
        <div className="df-conflict-banner">
          <strong>TIME CONFLICT / 时间冲突</strong>
          <span>
            {stats.conflicts[0].labelA} × {stats.conflicts[0].labelB} ·{' '}
            {formatClock(stats.conflicts[0].startMinutes)}–{formatClock(stats.conflicts[0].endMinutes)}
          </span>
          <em>系统不会静默覆盖，请手动调整。</em>
        </div>
      ) : null}

      <div className="df-calendar">
        <section className="df-calendar__main">
          {view === 'day' ? (
            <Timeline
              date={date}
              blocks={data.blocks}
              events={data.events}
              tasks={data.tasks}
              settings={data.settings}
              editable
              onSelectBlock={setDetailBlock}
              onSelectEvent={(event) => {
                setEditingEvent(event);
                setEventInitial(null);
                setEventFormOpen(true);
              }}
              onCreateAt={setCreateAt}
              onMoveBlock={actions.moveBlock}
              onResizeBlock={actions.resizeBlock}
            />
          ) : (
            <WeekGrid
              date={date}
              blocks={data.blocks}
              events={data.events}
              tasks={data.tasks}
              onOpenDay={(next) => {
                setDate(next);
                setView('day');
              }}
              onSelectBlock={setDetailBlock}
              onSelectEvent={(event) => {
                setEditingEvent(event);
                setEventInitial(null);
                setEventFormOpen(true);
              }}
            />
          )}
          <div className="df-panel__foot">
            <span>{view === 'day' ? 'DAY VIEW / 日视图：完整编辑' : 'WEEK VIEW / 周视图：概览模式，点击日期进入'}</span>
            <span>LOCKED 块在重新规划时保持不动</span>
          </div>
        </section>

        <aside className="df-calendar__side">
          <section className="df-side-panel">
            <span className="df-kicker">LEGEND / 图例</span>
            <ul className="df-legend-list">
              <li><i className="df-legend__swatch df-legend__swatch--auto" />AUTO TASK / 自动安排</li>
              <li><i className="df-legend__swatch df-legend__swatch--manual" />MANUAL / 手动安排</li>
              <li><i className="df-legend__swatch df-legend__swatch--event" />FIXED / 固定事项</li>
              <li><i className="df-legend__swatch df-legend__swatch--rest" />BREAK / 休息</li>
              <li><i className="df-legend__swatch df-legend__swatch--conflict" />CONFLICT / 冲突</li>
            </ul>
          </section>

          <section className="df-side-panel">
            <span className="df-kicker">FIXED EVENTS / 当日固定事项</span>
            {stats.occurrences.length === 0 ? (
              <p className="df-muted">这一天没有固定事项。</p>
            ) : (
              <ul className="df-event-mini-list">
                {stats.occurrences.map((occurrence) => (
                  <li key={occurrence.event.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEvent(occurrence.event);
                        setEventInitial(null);
                        setEventFormOpen(true);
                      }}
                    >
                      <span className="df-event-mini-list__time">
                        {formatClock(occurrence.startMinutes)}–{formatClock(occurrence.endMinutes)}
                      </span>
                      <strong>{occurrence.event.title}</strong>
                      <em>{recurrenceLabel(occurrence.event)}</em>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Btn label="ADD EVENT" sub="新建固定事项" size="sm" variant="outline" onClick={() => openNewEvent()} />
          </section>

          <section className="df-side-panel">
            <span className="df-kicker">EVENT INDEX / 类型</span>
            <div className="df-type-list">
              {Object.entries(EVENT_TYPE_LABEL).map(([key, label]) => (
                <span key={key}>{label}</span>
              ))}
            </div>
            <p className="df-muted">
              固定事项可以是单次、每天或每周重复。HARD 事项不会被任何任务覆盖。
            </p>
          </section>

          <p className="df-rail__note">
            {date === today ? 'LOCAL TODAY / 本机日期' : 'FUTURE OR PAST DAY / 非今日'} · {parts.year}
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
        date={date}
        startMinutes={createAt ?? 540}
        endMinutes={Math.min(1439, (createAt ?? 540) + 60)}
        onClose={() => setCreateAt(null)}
        onCreateEvent={(start, end) => {
          setCreateAt(null);
          openNewEvent(start, end);
        }}
      />
    </div>
  );
}
