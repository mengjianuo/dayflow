import type { AppData, EventOccurrence, ISODate, ScheduleBlock, Task } from '../types';
import { isoToMinutes } from '../utils/time';
import { planningWindow, routineIntervals } from './availability';
import { detectConflicts, type PlanConflict } from './conflicts';
import { getEventOccurrences } from './events';
import { subtractIntervals, totalLength } from './intervals';

export interface DayStats {
  date: ISODate;
  todayTasks: number;
  completedTasks: number;
  remainingTasks: number;
  plannedMinutes: number;
  completedMinutes: number;
  freeMinutes: number;
  capacityMinutes: number;
  loadPercent: number;
  loadLimitMinutes: number;
  conflicts: PlanConflict[];
  occurrences: EventOccurrence[];
  blocks: ScheduleBlock[];
}

export function blockMinutes(block: ScheduleBlock): number {
  return Math.max(0, isoToMinutes(block.endTime) - isoToMinutes(block.startTime));
}

export function getDayBlocks(blocks: ScheduleBlock[], date: ISODate): ScheduleBlock[] {
  return blocks.filter((b) => b.date === date);
}

/** Remaining work for a task across every date, counting completed and planned blocks. */
export function taskRemainingMinutes(task: Task, blocks: ScheduleBlock[]): number {
  const allocated = blocks
    .filter((b) => b.taskId === task.id)
    .reduce((sum, b) => sum + blockMinutes(b), 0);
  return Math.max(0, task.estimatedDuration - allocated);
}

export function analyzeDay(data: AppData, date: ISODate): DayStats {
  const blocks = getDayBlocks(data.blocks, date);
  const occurrences = getEventOccurrences(data.events, date);
  const taskBlocks = blocks.filter((b) => b.taskId);
  const scheduledIds = new Set(taskBlocks.map((b) => b.taskId as string));
  const dueToday = data.tasks.filter((t) => t.deadline === date && t.status !== 'cancelled');
  const taskIds = new Set<string>([...scheduledIds, ...dueToday.map((t) => t.id)]);
  const todayTasks = data.tasks.filter((t) => taskIds.has(t.id) && t.status !== 'cancelled');
  const completedTasks = todayTasks.filter((t) => t.status === 'completed').length;
  const plannedMinutes = taskBlocks.reduce((sum, b) => sum + blockMinutes(b), 0);
  const completedMinutes = taskBlocks
    .filter((b) => b.status === 'completed')
    .reduce((sum, b) => sum + blockMinutes(b), 0);

  const window = planningWindow(data.settings);
  const capacityMinutes = window
    ? totalLength(
        subtractIntervals(window, [
          ...routineIntervals(data.settings),
          ...occurrences
            .filter((o) => o.event.constraintLevel === 'hard')
            .map((o) => ({ start: o.startMinutes, end: o.endMinutes })),
          ...blocks.map((b) => ({ start: isoToMinutes(b.startTime), end: isoToMinutes(b.endTime) })),
        ]),
      )
    : 0;

  const loadLimitMinutes = data.settings.workloadPreference.dailyLimitMinutes;
  const loadPercent =
    loadLimitMinutes > 0
      ? Math.min(100, Math.round((plannedMinutes / loadLimitMinutes) * 100))
      : capacityMinutes > 0
        ? Math.min(100, Math.round((plannedMinutes / capacityMinutes) * 100))
        : 0;

  return {
    date,
    todayTasks: todayTasks.length,
    completedTasks,
    remainingTasks: todayTasks.length - completedTasks,
    plannedMinutes,
    completedMinutes,
    freeMinutes: capacityMinutes,
    capacityMinutes: window ? totalLength(subtractIntervals(window, [
      ...routineIntervals(data.settings),
      ...occurrences
        .filter((o) => o.event.constraintLevel === 'hard')
        .map((o) => ({ start: o.startMinutes, end: o.endMinutes })),
    ])) : 0,
    loadPercent,
    loadLimitMinutes,
    conflicts: detectConflicts({
      date,
      tasks: data.tasks,
      blocks,
      occurrences,
      settings: data.settings,
    }),
    occurrences,
    blocks,
  };
}
