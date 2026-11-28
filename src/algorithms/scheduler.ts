import type {
  BlockSource,
  Event,
  ISODate,
  ScheduleBlock,
  Task,
  UserSettings,
} from '../types';
import { dateTimeToISO, diffInDays, isoToMinutes, timeToMinutes } from '../utils/time';
import { planningWindow, routineIntervals } from './availability';
import { detectConflicts, type PlanConflict } from './conflicts';
import { getEventOccurrences } from './events';
import type { Interval } from './intervals';
import { overlapLength, subtractIntervals, totalLength } from './intervals';
import { sortTasksByPriority } from './priority';

const MIN_CHUNK = 30;
const MAX_CHUNKS_SPLITTABLE = 3;
const MAX_CHUNKS_CONTINUOUS = 2;
const PREP_MINUTES = 15;
const ADJACENCY_GAP = 15;

export type UnscheduledReason =
  | 'invalid-window'
  | 'no-free-time'
  | 'free-time-protected'
  | 'daily-limit'
  | 'no-contiguous-slot'
  | 'split-limit'
  | 'early-not-allowed'
  | 'scheduled-elsewhere'
  | 'deadline-missed';

export interface PlanWarning {
  code: 'late' | 'soft-event-overlap';
  taskId: string;
  message: string;
}

export interface PlanUnscheduled {
  taskId: string;
  reason: UnscheduledReason;
  remainingMinutes: number;
}

export interface PlanStats {
  scheduledTaskCount: number;
  unscheduledTaskCount: number;
  deferredTaskCount: number;
  plannedMinutes: number;
  preservedTaskMinutes: number;
  breakMinutes: number;
  prepMinutes: number;
  freeMinutes: number;
  capacityMinutes: number;
}

export interface PlanChanges {
  added: string[];
  removed: string[];
  moved: string[];
  changedTaskIds: string[];
}

export interface PlanResult {
  date: ISODate;
  blocks: ScheduleBlock[];
  unscheduled: PlanUnscheduled[];
  deferred: PlanUnscheduled[];
  conflicts: PlanConflict[];
  warnings: PlanWarning[];
  stats: PlanStats;
  changes: PlanChanges;
}

export interface PlanInput {
  date: ISODate;
  tasks: Task[];
  events: Event[];
  blocks: ScheduleBlock[];
  settings: UserSettings;
  idFactory?: (prefix: string, index: number) => string;
}

interface Placement {
  /** Where occupied time starts (may include a break). */
  start: number;
  workStart: number;
  end: number;
  workMinutes: number;
  breakInterval?: Interval;
  prepInterval?: Interval;
}

interface TaskSpan {
  start: number;
  end: number;
}

const blockMinutes = (b: ScheduleBlock): number => isoToMinutes(b.endTime) - isoToMinutes(b.startTime);
const blockInterval = (b: ScheduleBlock): Interval => ({
  start: isoToMinutes(b.startTime),
  end: isoToMinutes(b.endTime),
});

function scheduledTaskCount(blocks: ScheduleBlock[]): number {
  return new Set(blocks.filter((b) => b.taskId).map((b) => b.taskId as string)).size;
}

function carve(list: Interval[], cut: Interval): Interval[] {
  const out: Interval[] = [];
  for (const i of list) {
    if (cut.end <= i.start || cut.start >= i.end) {
      out.push(i);
      continue;
    }
    if (cut.start > i.start) out.push({ start: i.start, end: cut.start });
    if (cut.end < i.end) out.push({ start: cut.end, end: i.end });
  }
  return out;
}

/**
 * Deterministic single-day scheduling.
 *
 * 1. read fixed events, routines and preserved blocks
 * 2. remove all immutable time from the day
 * 3. subtract protected free time and the user's daily task-load limit
 * 4. score and order tasks
 * 5. fit each task into the best matching free slot, respecting completion mode,
 *    energy/period preferences, breaks and preparation time
 * 6. report unscheduled work with a concrete reason, plus conflicts and warnings
 */
export function generatePlan(input: PlanInput): PlanResult {
  const { date, tasks, events, blocks, settings } = input;
  let sequence = 0;
  const idFactory =
    input.idFactory ?? ((prefix: string, index: number) => `${prefix}-${date.replace(/-/g, '')}-${index}`);
  const makeId = (prefix: string): string => idFactory(prefix, ++sequence);

  const tasksById = new Map(tasks.map((t) => [t.id, t]));
  const occurrences = getEventOccurrences(events, date);
  const existing = blocks.filter((b) => b.date === date);

  const isPreserved = (b: ScheduleBlock): boolean => {
    if (b.source === 'manual') return true;
    if (b.isLocked || b.isManuallyEdited) return true;
    if (b.status === 'completed') return true;
    if (b.taskId) {
      const task = tasksById.get(b.taskId);
      if (task?.status === 'in-progress') return true;
    }
    return false;
  };

  const preserved = existing.filter(isPreserved);
  const preservedIds = new Set(preserved.map((b) => b.id));
  const preservedTaskMinutes = preserved.filter((b) => b.taskId).reduce((sum, b) => sum + blockMinutes(b), 0);

  const window = planningWindow(settings);
  const routine = routineIntervals(settings);
  const hardEventIntervals: Interval[] = occurrences
    .filter((o) => o.event.constraintLevel === 'hard')
    .map((o) => ({ start: o.startMinutes, end: o.endMinutes }));
  const softEvents = occurrences.filter((o) => o.event.constraintLevel === 'soft');

  const completedMinutes = (taskId: string): number =>
    blocks
      .filter((b) => b.taskId === taskId && b.status === 'completed')
      .reduce((sum, b) => sum + blockMinutes(b), 0);
  const elsewhereMinutes = (taskId: string): number =>
    blocks
      .filter((b) => b.taskId === taskId && b.date !== date && b.status !== 'completed')
      .reduce((sum, b) => sum + blockMinutes(b), 0);
  const preservedTodayMinutes = (taskId: string): number =>
    preserved.filter((b) => b.taskId === taskId).reduce((sum, b) => sum + blockMinutes(b), 0);

  const queue: Array<{ task: Task; remaining: number }> = [];
  const deferred: PlanUnscheduled[] = [];
  const missed: PlanUnscheduled[] = [];

  for (const task of tasks) {
    if (task.status === 'completed' || task.status === 'cancelled') continue;
    if (elsewhereMinutes(task.id) > 0) {
      deferred.push({ taskId: task.id, reason: 'scheduled-elsewhere', remainingMinutes: 0 });
      continue;
    }
    const remaining =
      task.estimatedDuration - completedMinutes(task.id) - preservedTodayMinutes(task.id);
    if (remaining <= 0) continue;
    if (task.deadline && !task.allowPostponement && diffInDays(date, task.deadline) > 0) {
      missed.push({ taskId: task.id, reason: 'deadline-missed', remainingMinutes: remaining });
      continue;
    }
    if (task.deadline && !task.allowEarlyScheduling && diffInDays(date, task.deadline) < 0) {
      deferred.push({ taskId: task.id, reason: 'early-not-allowed', remainingMinutes: remaining });
      continue;
    }
    queue.push({ task, remaining });
  }

  const priorityOrder = sortTasksByPriority(queue.map((q) => q.task), date);
  const queueById = new Map(queue.map((q) => [q.task.id, q]));
  const orderedQueue = priorityOrder
    .map((task) => queueById.get(task.id))
    .filter((q): q is { task: Task; remaining: number } => Boolean(q));

  const oldAuto = existing.filter((b) => b.source === 'auto' && b.taskId && !preservedIds.has(b.id));
  const oldAutoTaskIds = new Set(oldAuto.map((b) => b.taskId as string));

  if (!window) {
    const unscheduled = [
      ...missed,
      ...orderedQueue.map((q) => ({
        taskId: q.task.id,
        reason: 'invalid-window' as UnscheduledReason,
        remainingMinutes: q.remaining,
      })),
    ];
    const removed = [...oldAutoTaskIds].sort();
    return {
      date,
      blocks: preserved,
      unscheduled,
      deferred,
      conflicts: detectConflicts({ date, tasks, blocks: preserved, occurrences, settings }),
      warnings: [],
      stats: {
        scheduledTaskCount: scheduledTaskCount(preserved),
        unscheduledTaskCount: unscheduled.length,
        deferredTaskCount: deferred.length,
        plannedMinutes: 0,
        preservedTaskMinutes,
        breakMinutes: 0,
        prepMinutes: 0,
        freeMinutes: 0,
        capacityMinutes: 0,
      },
      changes: { added: [], removed, moved: [], changedTaskIds: removed },
    };
  }

  const capacityFree = subtractIntervals(window, [
    ...routine.map((r) => ({ start: r.start, end: r.end })),
    ...hardEventIntervals,
    ...preserved.map(blockInterval),
  ]);
  const capacity = totalLength(capacityFree);
  const capacityBudget = Math.max(0, capacity - Math.max(0, settings.preferredFreeTime));
  const dailyLimit = settings.workloadPreference.dailyLimitMinutes;
  const limitBudget = dailyLimit > 0 ? Math.max(0, dailyLimit - preservedTaskMinutes) : Number.POSITIVE_INFINITY;
  const budget = Math.max(0, Math.min(capacityBudget, limitBudget));
  let budgetLeft = budget;

  const binding: 'none' | 'protection' | 'limit' | 'free' =
    capacity <= 0
      ? 'none'
      : capacityBudget <= 0
        ? 'protection'
        : limitBudget < capacityBudget
          ? 'limit'
          : 'free';

  const shortfallReason = (): UnscheduledReason => {
    if (capacity <= 0) return 'no-free-time';
    if (binding === 'protection') return 'free-time-protected';
    if (binding === 'limit') return 'daily-limit';
    return 'no-contiguous-slot';
  };

  let free: Interval[] = capacityFree.map((i) => ({ ...i }));
  const taskSpans: TaskSpan[] = preserved.filter((b) => b.taskId).map(blockInterval);
  const newBlocks: ScheduleBlock[] = [];
  const unscheduled: PlanUnscheduled[] = [];

  const makeBlock = (args: {
    taskId: string | null;
    title: string;
    start: number;
    end: number;
    source: BlockSource;
  }): ScheduleBlock => {
    const startISO = dateTimeToISO(date, args.start);
    return {
      id: makeId(args.source === 'auto' ? 'auto' : args.source),
      taskId: args.taskId,
      eventId: null,
      title: args.title,
      startTime: startISO,
      endTime: dateTimeToISO(date, args.end),
      date,
      source: args.source,
      isLocked: false,
      isManuallyEdited: false,
      status: 'scheduled',
      createdAt: startISO,
      updatedAt: startISO,
    };
  };

  const slotScore = (task: Task, slot: Interval, workStart: number, workEnd: number): number => {
    const period = workStart < 720 ? 'morning' : workStart < 1020 ? 'afternoon' : 'evening';
    let score = 0;
    const prefs = task.preferredTimeSlots;
    if (prefs.includes('anytime')) score += 8;
    if (prefs.includes(period)) score += 45;
    else if (prefs.length > 0 && !prefs.includes('anytime')) score -= 8;

    const peak = {
      start: timeToMinutes(settings.energyPreferences.peakStart),
      end: timeToMinutes(settings.energyPreferences.peakEnd),
    };
    const workLength = Math.max(1, workEnd - workStart);
    const ratio = overlapLength({ start: workStart, end: workEnd }, peak) / workLength;
    if (task.energyDemand >= 4) score += ratio * 35 - (1 - ratio) * 8;
    if (task.energyDemand <= 2) score += (1 - ratio) * 10;

    const waste = slot.end - slot.start - (workEnd - workStart);
    score -= waste * 0.12;
    score += (Math.max(0, 21 * 60 - Math.min(workStart, 21 * 60)) / 60) * 1.5;

    for (const soft of softEvents) {
      score -= overlapLength(
        { start: workStart, end: workEnd },
        { start: soft.startMinutes, end: soft.endMinutes },
      ) * 0.8;
    }
    return score;
  };

  const resolveBreak = (
    start: number,
    duration: number,
    slotEnd: number,
  ): { start: number; breakInterval?: Interval } | null => {
    const bp = settings.breakPreferences;
    if (!bp.enabled || bp.intervalMinutes <= 0 || bp.durationMinutes <= 0) return { start };
    const sorted = taskSpans.filter((s) => s.end <= start).sort((a, b) => b.end - a.end);
    if (sorted.length === 0) return { start };
    if (start - sorted[0].end > ADJACENCY_GAP) return { start };

    let cursor = start;
    let run = 0;
    for (const span of sorted) {
      if (cursor - span.end <= ADJACENCY_GAP) {
        run += span.end - span.start;
        cursor = span.start;
      } else {
        break;
      }
    }
    if (run <= 0) return { start };
    if (run + duration <= bp.intervalMinutes) return { start };

    const lastEnd = sorted[0].end;
    if (start >= lastEnd + bp.durationMinutes) return { start };
    const breakStart = Math.max(start, lastEnd);
    const newStart = breakStart + bp.durationMinutes;
    if (newStart + duration > slotEnd) return null;
    return { start: newStart, breakInterval: { start: breakStart, end: newStart } };
  };

  const tryPlace = (task: Task, workMinutes: number, includePrep: boolean): Placement | null => {
    const prep = includePrep ? PREP_MINUTES : 0;
    const need = prep + workMinutes;
    let best: { placement: Placement; score: number } | null = null;

    for (const slot of free) {
      const resolved = resolveBreak(slot.start, need, slot.end);
      if (!resolved) continue;
      if (resolved.start + need > slot.end) continue;
      const workStart = resolved.start + prep;
      const workEnd = resolved.start + need;
      const score = slotScore(task, slot, workStart, workEnd);
      const placement: Placement = {
        start: resolved.breakInterval ? resolved.breakInterval.start : resolved.start,
        workStart,
        end: workEnd,
        workMinutes,
        breakInterval: resolved.breakInterval,
        prepInterval: prep > 0 ? { start: resolved.start, end: workStart } : undefined,
      };
      const better =
        !best ||
        score > best.score + 1e-9 ||
        (Math.abs(score - best.score) < 1e-9 && placement.workStart < best.placement.workStart);
      if (better) best = { placement, score };
    }
    return best ? best.placement : null;
  };

  const trySplit = (
    task: Task,
    maxWork: number,
    totalRemaining: number,
    includePrep: boolean,
  ): { placement: Placement; chunk: number } | null => {
    const prep = includePrep ? PREP_MINUTES : 0;
    const minChunk = totalRemaining < MIN_CHUNK ? totalRemaining : MIN_CHUNK;
    let best: { placement: Placement; chunk: number; score: number } | null = null;

    for (const slot of free) {
      const available = slot.end - slot.start - prep;
      if (available < minChunk) continue;
      const resolved = resolveBreak(slot.start, prep + Math.min(maxWork, available), slot.end);
      if (!resolved) continue;
      const space = slot.end - resolved.start - prep;
      const chunk = Math.min(maxWork, space);
      if (chunk < minChunk) continue;
      const workStart = resolved.start + prep;
      const workEnd = workStart + chunk;
      if (workEnd > slot.end) continue;
      const score = slotScore(task, slot, workStart, workEnd);
      const placement: Placement = {
        start: resolved.breakInterval ? resolved.breakInterval.start : resolved.start,
        workStart,
        end: workEnd,
        workMinutes: chunk,
        breakInterval: resolved.breakInterval,
        prepInterval: prep > 0 ? { start: resolved.start, end: workStart } : undefined,
      };
      const better =
        !best ||
        score > best.score + 1e-9 ||
        (Math.abs(score - best.score) < 1e-9 && chunk > best.chunk) ||
        (Math.abs(score - best.score) < 1e-9 &&
          chunk === best.chunk &&
          placement.workStart < best.placement.workStart);
      if (better) best = { placement, chunk, score };
    }
    return best ? { placement: best.placement, chunk: best.chunk } : null;
  };

  const applyPlacement = (task: Task, placement: Placement): void => {
    if (placement.breakInterval) {
      newBlocks.push(
        makeBlock({
          taskId: null,
          title: 'BREAK',
          start: placement.breakInterval.start,
          end: placement.breakInterval.end,
          source: 'break',
        }),
      );
    }
    if (placement.prepInterval) {
      newBlocks.push(
        makeBlock({
          taskId: null,
          title: `PREP · ${task.title}`,
          start: placement.prepInterval.start,
          end: placement.prepInterval.end,
          source: 'prep',
        }),
      );
    }
    newBlocks.push(
      makeBlock({
        taskId: task.id,
        title: task.title,
        start: placement.workStart,
        end: placement.end,
        source: 'auto',
      }),
    );
    taskSpans.push({ start: placement.workStart, end: placement.end });
    free = carve(free, { start: placement.start, end: placement.end });
    budgetLeft -= placement.workMinutes;
  };

  for (const item of orderedQueue) {
    const { task } = item;
    let remaining = item.remaining;
    let includePrep = task.requiresPreparation;

    if (budgetLeft <= 0) {
      unscheduled.push({ taskId: task.id, reason: shortfallReason(), remainingMinutes: remaining });
      continue;
    }

    if (remaining <= budgetLeft) {
      const whole = tryPlace(task, remaining, includePrep);
      if (whole) {
        applyPlacement(task, whole);
        continue;
      }
    }

    if (task.completionMode === 'single') {
      unscheduled.push({
        taskId: task.id,
        reason: remaining > budgetLeft ? shortfallReason() : 'no-contiguous-slot',
        remainingMinutes: remaining,
      });
      continue;
    }

    const maxChunks =
      task.completionMode === 'prefer-continuous' ? MAX_CHUNKS_CONTINUOUS : MAX_CHUNKS_SPLITTABLE;
    let chunks = 0;
    while (remaining > 0 && chunks < maxChunks && budgetLeft > 0) {
      const usable = Math.min(remaining, budgetLeft);
      const split = trySplit(task, usable, remaining, includePrep);
      if (!split) break;
      applyPlacement(task, split.placement);
      remaining -= split.chunk;
      includePrep = false;
      chunks += 1;
    }

    if (remaining > 0) {
      const reason: UnscheduledReason =
        chunks >= maxChunks
          ? 'split-limit'
          : budgetLeft < MIN_CHUNK
            ? shortfallReason()
            : 'no-contiguous-slot';
      unscheduled.push({ taskId: task.id, reason, remainingMinutes: remaining });
    }
  }

  const finalBlocks = [...preserved, ...newBlocks];

  const warnings: PlanWarning[] = [];
  const lateSeen = new Set<string>();
  const softSeen = new Set<string>();
  for (const block of finalBlocks) {
    if (!block.taskId) continue;
    const task = tasksById.get(block.taskId);
    if (!task) continue;
    if (task.deadline && diffInDays(task.deadline, date) < 0 && !lateSeen.has(task.id)) {
      lateSeen.add(task.id);
      warnings.push({ code: 'late', taskId: task.id, message: '已完成安排，但已超过截止日期。' });
    }
    const bi = blockInterval(block);
    for (const soft of softEvents) {
      const key = `${task.id}:${soft.event.id}`;
      if (softSeen.has(key)) continue;
      if (overlapLength(bi, { start: soft.startMinutes, end: soft.endMinutes }) > 0) {
        softSeen.add(key);
        warnings.push({ code: 'soft-event-overlap', taskId: task.id, message: '与软约束事项有重叠。' });
      }
    }
  }

  const finalFree = subtractIntervals(window, [
    ...routine.map((r) => ({ start: r.start, end: r.end })),
    ...hardEventIntervals,
    ...finalBlocks.map(blockInterval),
  ]);

  const allAuto = finalBlocks.filter((b) => b.source === 'auto' && b.taskId);
  const newAuto = allAuto.filter((b) => !preservedIds.has(b.id));
  const plannedMinutes = allAuto.reduce((sum, b) => sum + blockMinutes(b), 0);
  const breakMinutes = finalBlocks
    .filter((b) => b.source === 'break')
    .reduce((sum, b) => sum + blockMinutes(b), 0);
  const prepMinutes = finalBlocks
    .filter((b) => b.source === 'prep')
    .reduce((sum, b) => sum + blockMinutes(b), 0);

  const signature = (list: ScheduleBlock[], taskId: string): string =>
    list
      .filter((b) => b.taskId === taskId)
      .map((b) => `${isoToMinutes(b.startTime)}-${isoToMinutes(b.endTime)}`)
      .sort()
      .join('|');

  const newAutoTaskIds = new Set(newAuto.map((b) => b.taskId as string));
  const added = [...newAutoTaskIds].filter((id) => !oldAutoTaskIds.has(id)).sort();
  const removed = [...oldAutoTaskIds].filter((id) => !newAutoTaskIds.has(id)).sort();
  const moved = [...newAutoTaskIds]
    .filter((id) => oldAutoTaskIds.has(id) && signature(oldAuto, id) !== signature(newAuto, id))
    .sort();
  const changedTaskIds = [...new Set([...added, ...removed, ...moved])].sort();
  const allUnscheduled = [...missed, ...unscheduled];

  return {
    date,
    blocks: finalBlocks,
    unscheduled: allUnscheduled,
    deferred,
    conflicts: detectConflicts({ date, tasks, blocks: finalBlocks, occurrences, settings }),
    warnings,
    stats: {
      scheduledTaskCount: scheduledTaskCount(finalBlocks),
      unscheduledTaskCount: allUnscheduled.length,
      deferredTaskCount: deferred.length,
      plannedMinutes,
      preservedTaskMinutes,
      breakMinutes,
      prepMinutes,
      freeMinutes: totalLength(finalFree),
      capacityMinutes: capacity,
    },
    changes: { added, removed, moved, changedTaskIds },
  };
}
