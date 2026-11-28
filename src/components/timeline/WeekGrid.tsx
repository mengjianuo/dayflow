import { useMemo } from 'react';
import type { Event, ISODate, ScheduleBlock, Task } from '../../types';
import { getEventOccurrences } from '../../algorithms/events';
import { addDays, dateParts, formatClock, isoToMinutes, startOfWeek, todayISO } from '../../utils/time';

export interface WeekGridProps {
  date: ISODate;
  blocks: ScheduleBlock[];
  events: Event[];
  tasks: Task[];
  onOpenDay: (date: ISODate) => void;
  onSelectBlock: (block: ScheduleBlock) => void;
  onSelectEvent: (event: Event) => void;
}

const DAY_START = 6 * 60;
const DAY_END = 23 * 60;
const PX_PER_MIN = 34 / 60;

interface WeekItem {
  key: string;
  kind: 'task' | 'manual' | 'event';
  title: string;
  start: number;
  end: number;
  block?: ScheduleBlock;
  event?: Event;
}

export function WeekGrid({ date, blocks, events, tasks, onOpenDay, onSelectBlock, onSelectEvent }: WeekGridProps) {
  const weekStart = startOfWeek(date, 1);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);
  const tasksById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  return (
    <div className="df-week">
      <div className="df-week__hours" aria-hidden="true">
        <div className="df-week__corner">TIME</div>
        <div className="df-week__hour-canvas" style={{ height: (DAY_END - DAY_START) * PX_PER_MIN }}>
          {Array.from({ length: 18 }, (_, i) => DAY_START + i * 60).map((minute) => (
            <span key={minute} style={{ top: (minute - DAY_START) * PX_PER_MIN }}>
              {formatClock(minute)}
            </span>
          ))}
        </div>
      </div>
      <div className="df-week__grid">
        {days.map((day) => {
          const parts = dateParts(day);
          const isToday = day === todayISO();
          const dayBlocks = blocks.filter((b) => b.date === day);
          const occurrences = getEventOccurrences(events, day);
          const items: WeekItem[] = [];
          for (const block of dayBlocks) {
            const task = block.taskId ? tasksById.get(block.taskId) : undefined;
            items.push({
              key: block.id,
              kind: block.source === 'manual' || block.isManuallyEdited ? 'manual' : 'task',
              title: task?.title ?? block.title ?? (block.source === 'break' ? 'BREAK' : 'BLOCK'),
              start: isoToMinutes(block.startTime),
              end: isoToMinutes(block.endTime),
              block,
            });
          }
          for (const occurrence of occurrences) {
            items.push({
              key: `event-${occurrence.event.id}`,
              kind: 'event',
              title: occurrence.event.title,
              start: occurrence.startMinutes,
              end: occurrence.endMinutes,
              event: occurrence.event,
            });
          }
          items.sort((a, b) => a.start - b.start);
          return (
            <div className={`df-week__col ${isToday ? 'is-today' : ''}`} key={day}>
              <button
                type="button"
                className="df-week__head"
                onClick={() => onOpenDay(day)}
                aria-label={`打开 ${parts.monthShort} ${parts.day}`}
              >
                <span className="df-week__dow">{parts.weekdayShort}</span>
                <span className="df-week__num">{parts.day}</span>
                <span className="df-week__month">{parts.monthShort}</span>
              </button>
              <div
                className="df-week__canvas"
                style={{ height: (DAY_END - DAY_START) * PX_PER_MIN }}
                onClick={() => onOpenDay(day)}
                role="presentation"
              >
                {Array.from({ length: 18 }, (_, i) => DAY_START + i * 60).map((minute) => (
                  <span
                    key={minute}
                    className="df-week__line"
                    style={{ top: (minute - DAY_START) * PX_PER_MIN }}
                  />
                ))}
                {items
                  .filter((item) => item.end > DAY_START && item.start < DAY_END)
                  .map((item) => {
                    const start = Math.max(item.start, DAY_START);
                    const end = Math.min(item.end, DAY_END);
                    return (
                      <div
                        key={item.key}
                        className={`df-week__block df-week__block--${item.kind}`}
                        style={{
                          top: (start - DAY_START) * PX_PER_MIN,
                          height: Math.max((end - start) * PX_PER_MIN, 6),
                        }}
                        role="button"
                        tabIndex={0}
                        onClick={(event) => {
                          event.stopPropagation();
                          if (item.event) onSelectEvent(item.event);
                          else if (item.block) onSelectBlock(item.block);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            event.stopPropagation();
                            if (item.event) onSelectEvent(item.event);
                            else if (item.block) onSelectBlock(item.block);
                          }
                        }}
                        title={`${formatClock(item.start)}–${formatClock(item.end)} ${item.title}`}
                      >
                        <span>{item.title}</span>
                      </div>
                    );
                  })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
