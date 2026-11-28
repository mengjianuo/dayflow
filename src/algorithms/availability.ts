import type { EventOccurrence, ISODate, ScheduleBlock, UserSettings } from '../types';
import { isoToMinutes, timeToMinutes } from '../utils/time';
import type { Interval } from './intervals';

export interface BusyInterval extends Interval {
  kind: 'event' | 'routine' | 'block';
  hard: boolean;
  refId?: string;
  label: string;
}

/** Sleep and meals are hard, non-negotiable parts of the day. */
export function routineIntervals(settings: UserSettings): BusyInterval[] {
  const out: BusyInterval[] = [];
  const wake = timeToMinutes(settings.wakeUpTime);
  const sleep = timeToMinutes(settings.sleepTime);
  if (wake > 0) {
    out.push({ start: 0, end: wake, kind: 'routine', hard: true, refId: 'sleep-am', label: 'SLEEP' });
  }
  if (sleep < 1440) {
    out.push({ start: sleep, end: 1440, kind: 'routine', hard: true, refId: 'sleep-pm', label: 'SLEEP' });
  }
  for (const meal of settings.mealTimes) {
    if (!meal.enabled) continue;
    const start = timeToMinutes(meal.start);
    const end = timeToMinutes(meal.end);
    if (end > start) {
      out.push({ start, end, kind: 'routine', hard: true, refId: `meal-${meal.id}`, label: meal.label });
    }
  }
  return out;
}

/** Usable planning window, clamped inside wake/sleep. */
export function planningWindow(settings: UserSettings): Interval | null {
  const start = Math.max(timeToMinutes(settings.planningStartTime), timeToMinutes(settings.wakeUpTime));
  const end = Math.min(timeToMinutes(settings.planningEndTime), timeToMinutes(settings.sleepTime));
  if (end <= start) return null;
  return { start, end };
}

/** Visible range for the timeline: the day frame plus any outlying block. */
export function displayWindow(
  settings: UserSettings,
  blocks: ScheduleBlock[],
  occurrences: EventOccurrence[],
): Interval {
  let start = Math.min(timeToMinutes(settings.wakeUpTime), timeToMinutes(settings.planningStartTime));
  let end = Math.max(timeToMinutes(settings.sleepTime), timeToMinutes(settings.planningEndTime));
  for (const b of blocks) {
    start = Math.min(start, isoToMinutes(b.startTime));
    end = Math.max(end, isoToMinutes(b.endTime));
  }
  for (const o of occurrences) {
    start = Math.min(start, o.startMinutes);
    end = Math.max(end, o.endMinutes);
  }
  start = Math.max(0, start - 30);
  end = Math.min(1440, end + 30);
  if (end <= start) return { start: 0, end: 1440 };
  return { start, end };
}

export function blockInterval(block: ScheduleBlock): Interval {
  return { start: isoToMinutes(block.startTime), end: isoToMinutes(block.endTime) };
}

export function dateBlocks(blocks: ScheduleBlock[], date: ISODate): ScheduleBlock[] {
  return blocks.filter((b) => b.date === date);
}
