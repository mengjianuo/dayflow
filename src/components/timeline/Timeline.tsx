import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { Event, ISODate, ScheduleBlock, Task, UserSettings } from '../../types';
import { displayWindow, routineIntervals } from '../../algorithms/availability';
import { detectConflicts } from '../../algorithms/conflicts';
import { getEventOccurrences } from '../../algorithms/events';
import { clamp, formatClock, formatDuration, isoToMinutes, timeToMinutes, todayISO } from '../../utils/time';
import { useMediaQuery } from '../../hooks/useMediaQuery';

export interface TimelineProps {
  date: ISODate;
  blocks: ScheduleBlock[];
  events: Event[];
  tasks: Task[];
  settings: UserSettings;
  editable?: boolean;
  compact?: boolean;
  onSelectBlock?: (block: ScheduleBlock) => void;
  onSelectEvent?: (event: Event) => void;
  onCreateAt?: (startMinutes: number) => void;
  onMoveBlock?: (id: string, startMinutes: number) => void;
  onResizeBlock?: (id: string, endMinutes: number) => void;
  changedTaskIds?: string[];
  flashBlockIds?: string[];
}

type ItemKind = 'task' | 'manual' | 'event' | 'break' | 'prep' | 'routine';

interface Item {
  key: string;
  kind: ItemKind;
  block?: ScheduleBlock;
  event?: Event;
  title: string;
  sub: string;
  start: number;
  end: number;
  status?: 'scheduled' | 'completed';
  locked?: boolean;
  edited?: boolean;
  changed?: boolean;
  flash?: boolean;
  conflict?: boolean;
}

function nowMinutes(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

export function Timeline({
  date,
  blocks,
  events,
  tasks,
  settings,
  editable = false,
  compact = false,
  onSelectBlock,
  onSelectEvent,
  onCreateAt,
  onMoveBlock,
  onResizeBlock,
  changedTaskIds,
  flashBlockIds,
}: TimelineProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const coarsePointer = useMediaQuery('(pointer: coarse)');
  const [now, setNow] = useState(nowMinutes);
  const hourHeight = compact ? 46 : 64;
  const pxPerMinute = hourHeight / 60;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(nowMinutes()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const occurrences = useMemo(() => getEventOccurrences(events, date), [events, date]);
  const dayBlocks = useMemo(() => blocks.filter((b) => b.date === date), [blocks, date]);
  const routine = useMemo(() => routineIntervals(settings), [settings]);
  const tasksById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const conflicts = useMemo(
    () => detectConflicts({ date, tasks, blocks: dayBlocks, occurrences, settings }),
    [date, tasks, dayBlocks, occurrences, settings],
  );
  const conflictBlockIds = useMemo(
    () => new Set(conflicts.flatMap((c) => c.blockIds)),
    [conflicts],
  );
  const conflictEventIds = useMemo(
    () => new Set(conflicts.flatMap((c) => c.eventIds)),
    [conflicts],
  );
  const viewWindow = useMemo(
    () => displayWindow(settings, dayBlocks, occurrences),
    [settings, dayBlocks, occurrences],
  );

  const items = useMemo(() => {
    const list: Item[] = [];
    for (const r of routine) {
      list.push({
        key: `routine-${r.refId}-${r.start}`,
        kind: 'routine',
        title: r.label,
        sub: 'ROUTINE',
        start: r.start,
        end: r.end,
      });
    }
    for (const o of occurrences) {
      list.push({
        key: `event-${o.event.id}`,
        kind: 'event',
        event: o.event,
        title: o.event.title,
        sub: o.event.constraintLevel === 'hard' ? 'FIXED · HARD' : 'FIXED · SOFT',
        start: o.startMinutes,
        end: o.endMinutes,
        conflict: conflictEventIds.has(o.event.id),
      });
    }
    for (const block of dayBlocks) {
      const task = block.taskId ? tasksById.get(block.taskId) : undefined;
      const duration = isoToMinutes(block.endTime) - isoToMinutes(block.startTime);
      const kind: ItemKind =
        block.source === 'break'
          ? 'break'
          : block.source === 'prep'
            ? 'prep'
            : block.source === 'manual' || block.isManuallyEdited
              ? 'manual'
              : 'task';
      list.push({
        key: block.id,
        kind,
        block,
        title:
          kind === 'break'
            ? 'BREAK / 休息'
            : kind === 'prep'
              ? (block.title ?? 'PREP / 准备')
              : (task?.title ?? block.title ?? 'BLOCK'),
        sub:
          kind === 'break' || kind === 'prep'
            ? formatDuration(duration)
            : `${(task?.category ?? 'personal').toUpperCase()} · ${formatDuration(duration)}`,
        start: isoToMinutes(block.startTime),
        end: isoToMinutes(block.endTime),
        status: block.status,
        locked: block.isLocked,
        edited: block.isManuallyEdited,
        changed: Boolean(block.taskId && changedTaskIds?.includes(block.taskId)),
        flash: Boolean(flashBlockIds?.includes(block.id)),
        conflict: conflictBlockIds.has(block.id),
      });
    }
    return list.sort((a, b) => a.start - b.start || (a.kind === 'routine' ? -1 : 1));
  }, [routine, occurrences, dayBlocks, tasksById, changedTaskIds, flashBlockIds, conflictBlockIds, conflictEventIds]);

  const hours = useMemo(() => {
    const list: number[] = [];
    for (let minute = Math.ceil(viewWindow.start / 60) * 60; minute <= viewWindow.end; minute += 60) {
      list.push(minute);
    }
    return list;
  }, [viewWindow]);

  const totalHeight = (viewWindow.end - viewWindow.start) * pxPerMinute;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const target = Math.max(viewWindow.start, timeToMinutes(settings.wakeUpTime) - 30);
    el.scrollTop = Math.max(0, (target - viewWindow.start) * pxPerMinute);
  }, [date, viewWindow.start, pxPerMinute, settings.planningStartTime]);

  const handleCanvasClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!editable || !onCreateAt) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const minutes = viewWindow.start + (event.clientY - rect.top) / pxPerMinute;
    const snapped = clamp(Math.round(minutes / 15) * 15, viewWindow.start, viewWindow.end - 15);
    onCreateAt(snapped);
  };

  const showNow = date === todayISO() && now >= viewWindow.start && now <= viewWindow.end;

  return (
    <div
      className={`df-timeline ${compact ? 'df-timeline--compact' : ''} ${editable ? 'is-editable' : ''}`}
      ref={scrollRef}
    >
      <div className="df-timeline__inner" style={{ height: totalHeight }}>
        <div className="df-timeline__hours" aria-hidden="true">
          {hours.map((hour) => (
            <span
              key={hour}
              className="df-timeline__hour"
              style={{ top: (hour - viewWindow.start) * pxPerMinute }}
            >
              {formatClock(hour)}
            </span>
          ))}
        </div>

        <div
          className="df-timeline__canvas"
          style={{ height: totalHeight }}
          onClick={handleCanvasClick}
          role="presentation"
        >
          {hours.map((hour) => (
            <span
              key={hour}
              className="df-timeline__line"
              style={{ top: (hour - viewWindow.start) * pxPerMinute }}
            />
          ))}

          {items.map((item) => (
            <BlockItem
              key={item.key}
              item={item}
              pxPerMinute={pxPerMinute}
              windowStart={viewWindow.start}
              windowEnd={viewWindow.end}
              editable={editable && !coarsePointer}
              onSelectBlock={onSelectBlock}
              onSelectEvent={onSelectEvent}
              onMoveBlock={onMoveBlock}
              onResizeBlock={onResizeBlock}
            />
          ))}

          {showNow ? (
            <div
              className="df-timeline__now"
              style={{ top: (now - viewWindow.start) * pxPerMinute }}
              aria-label={`当前时间 ${formatClock(now)}`}
            >
              <span>{formatClock(now)}</span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function BlockItem({
  item,
  pxPerMinute,
  windowStart,
  editable,
  onSelectBlock,
  onSelectEvent,
  onMoveBlock,
  onResizeBlock,
}: {
  item: Item;
  pxPerMinute: number;
  windowStart: number;
  windowEnd: number;
  editable: boolean;
  onSelectBlock?: (block: ScheduleBlock) => void;
  onSelectEvent?: (event: Event) => void;
  onMoveBlock?: (id: string, startMinutes: number) => void;
  onResizeBlock?: (id: string, endMinutes: number) => void;
}) {
  const [preview, setPreview] = useState<{ start: number; end: number } | null>(null);
  const previewRef = useRef<{ start: number; end: number } | null>(null);
  const movedRef = useRef(false);
  const dragRef = useRef<{
    mode: 'move' | 'resize';
    startY: number;
    start: number;
    end: number;
    duration: number;
  } | null>(null);

  const block = item.block;
  const canDrag =
    editable &&
    Boolean(block) &&
    item.kind !== 'prep' &&
    item.kind !== 'break' &&
    block?.status !== 'completed';

  const beginDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!canDrag || !block) return;
    const target = event.target as HTMLElement;
    const mode: 'move' | 'resize' = target.dataset.handle === 'resize' ? 'resize' : 'move';
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      mode,
      startY: event.clientY,
      start: item.start,
      end: item.end,
      duration: item.end - item.start,
    };
    previewRef.current = null;
    movedRef.current = false;
  };

  const moveDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const delta = Math.round((event.clientY - drag.startY) / pxPerMinute / 15) * 15;
    if (Math.abs(delta) >= 5) movedRef.current = true;
    let next: { start: number; end: number };
    if (drag.mode === 'move') {
      const start = clamp(drag.start + delta, 0, 1439 - drag.duration);
      next = { start, end: start + drag.duration };
    } else {
      const end = clamp(drag.end + delta, drag.start + 15, 1439);
      next = { start: drag.start, end };
    }
    previewRef.current = next;
    setPreview(next);
  };

  const endDrag = () => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    const next = previewRef.current;
    previewRef.current = null;
    setPreview(null);
    if (!block) return;
    if (movedRef.current && next && drag.mode === 'move') {
      onMoveBlock?.(block.id, next.start);
    } else if (movedRef.current && next && drag.mode === 'resize') {
      onResizeBlock?.(block.id, next.end);
    } else {
      onSelectBlock?.(block);
    }
  };

  const view = preview ?? { start: item.start, end: item.end };
  const height = Math.max((view.end - view.start) * pxPerMinute, 8);
  const classes = ['df-blk', `df-blk--${item.kind}`];
  if (item.status === 'completed') classes.push('is-done');
  if (item.locked) classes.push('is-locked');
  if (item.edited) classes.push('is-edited');
  if (item.changed) classes.push('is-changed');
  if (item.flash) classes.push('is-new');
  if (item.conflict) classes.push('has-conflict');
  if (height < 18) classes.push('is-micro');
  else if (height < 40) classes.push('is-tiny');
  if (preview) classes.push('is-dragging');

  const handleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (canDrag) return;
    if (item.event) onSelectEvent?.(item.event);
    else if (block) onSelectBlock?.(block);
  };

  return (
    <div
      className={classes.join(' ')}
      style={{ top: (view.start - windowStart) * pxPerMinute, height }}
      onPointerDown={beginDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onClick={handleClick}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          if (item.event) onSelectEvent?.(item.event);
          else if (block) onSelectBlock?.(block);
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`${item.title} ${formatClock(view.start)} 到 ${formatClock(view.end)}`}
    >
      <span className="df-blk__time">
        {formatClock(view.start)}–{formatClock(view.end)}
      </span>
      <span className="df-blk__title">{item.title}</span>
      {height >= 54 ? <span className="df-blk__meta">{item.sub}</span> : null}
      {item.locked ? <span className="df-blk__flag">LOCKED</span> : null}
      {item.status === 'completed' ? <span className="df-blk__flag df-blk__flag--done">DONE</span> : null}
      {item.changed ? <span className="df-blk__change" aria-label="发生变化" /> : null}
      {canDrag ? <span className="df-blk__handle" data-handle="resize" aria-hidden="true" /> : null}
    </div>
  );
}
