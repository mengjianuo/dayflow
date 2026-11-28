import type { EventOccurrence, ISODate, ScheduleBlock, Task, UserSettings } from '../types';
import { isoToMinutes, timeToMinutes } from '../utils/time';
import { overlaps } from './intervals';

export interface PlanConflict {
  id: string;
  date: ISODate;
  startMinutes: number;
  endMinutes: number;
  labelA: string;
  labelB: string;
  severity: 'conflict' | 'warning';
  blockIds: string[];
  eventIds: string[];
}

interface ConflictItem {
  key: string;
  label: string;
  start: number;
  end: number;
  soft: boolean;
  blockId?: string;
  eventId?: string;
}

export interface ConflictInput {
  date: ISODate;
  tasks: Task[];
  blocks: ScheduleBlock[];
  occurrences: EventOccurrence[];
  settings: UserSettings;
}

/** Pairwise conflict detection across routines, fixed events and concrete blocks. */
export function detectConflicts(input: ConflictInput): PlanConflict[] {
  const { date, tasks, blocks, occurrences, settings } = input;
  const tasksById = new Map(tasks.map((t) => [t.id, t]));
  const items: ConflictItem[] = [];

  const wake = timeToMinutes(settings.wakeUpTime);
  const sleep = timeToMinutes(settings.sleepTime);
  if (wake > 0) items.push({ key: 'routine-sleep-am', label: 'SLEEP', start: 0, end: wake, soft: false });
  if (sleep < 1440) items.push({ key: 'routine-sleep-pm', label: 'SLEEP', start: sleep, end: 1440, soft: false });
  for (const meal of settings.mealTimes) {
    if (!meal.enabled) continue;
    const start = timeToMinutes(meal.start);
    const end = timeToMinutes(meal.end);
    if (end > start) items.push({ key: `routine-${meal.id}`, label: meal.label, start, end, soft: false });
  }

  for (const o of occurrences) {
    items.push({
      key: `event-${o.event.id}`,
      label: o.event.title,
      start: o.startMinutes,
      end: o.endMinutes,
      soft: o.event.constraintLevel === 'soft',
      eventId: o.event.id,
    });
  }

  for (const b of blocks) {
    if (b.source === 'break' || b.source === 'prep') continue;
    const task = b.taskId ? tasksById.get(b.taskId) : undefined;
    items.push({
      key: b.id,
      label: b.title ?? task?.title ?? (b.taskId ? 'TASK' : 'BLOCK'),
      start: isoToMinutes(b.startTime),
      end: isoToMinutes(b.endTime),
      soft: false,
      blockId: b.id,
    });
  }

  const out: PlanConflict[] = [];
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const a = items[i];
      const b = items[j];
      if (!overlaps({ start: a.start, end: a.end }, { start: b.start, end: b.end })) continue;
      if (a.start === b.start && a.end === b.end && a.label === b.label) continue;
      const blockIds: string[] = [];
      if (a.blockId) blockIds.push(a.blockId);
      if (b.blockId) blockIds.push(b.blockId);
      const eventIds: string[] = [];
      if (a.eventId) eventIds.push(a.eventId);
      if (b.eventId) eventIds.push(b.eventId);
      out.push({
        id: `${a.key}__${b.key}`,
        date,
        startMinutes: Math.max(a.start, b.start),
        endMinutes: Math.min(a.end, b.end),
        labelA: a.label,
        labelB: b.label,
        severity: a.soft || b.soft ? 'warning' : 'conflict',
        blockIds,
        eventIds,
      });
    }
  }
  return out;
}
