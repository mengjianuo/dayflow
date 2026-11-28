import type { ISODate, Task } from '../types';
import { diffInDays } from '../utils/time';

export interface ScoredTask {
  task: Task;
  score: number;
  parts: {
    impact: number;
    deadlinePressure: number;
    mustToday: number;
    durationPressure: number;
  };
}

/**
 * Priority is a weighted multi-factor score, not a flat sum of the sliders.
 * Urgency and importance interact multiplicatively; deadlines add time pressure;
 * tasks that cannot be postponed get a hard bonus; long tasks get a small nudge
 * so they are not left without a large enough slot at the end of the day.
 */
export function scoreTask(task: Task, date: ISODate): ScoredTask {
  const impact = task.urgency * 6 + task.importance * 4 + (task.urgency * task.importance * 18) / 25;
  let deadlinePressure = 0;
  if (task.deadline) {
    const days = diffInDays(task.deadline, date);
    if (days < 0) deadlinePressure = 60;
    else if (days === 0) deadlinePressure = 50;
    else if (days === 1) deadlinePressure = 36;
    else if (days === 2) deadlinePressure = 24;
    else if (days <= 4) deadlinePressure = 14;
    else if (days <= 7) deadlinePressure = 7;
  }
  const mustToday =
    task.deadline && !task.allowPostponement && diffInDays(task.deadline, date) <= 0 ? 80 : 0;
  const durationPressure = Math.min(1, task.estimatedDuration / 120) * 6;
  return {
    task,
    score: impact + deadlinePressure + mustToday + durationPressure,
    parts: { impact, deadlinePressure, mustToday, durationPressure },
  };
}

export function sortTasksByPriority(tasks: Task[], date: ISODate): Task[] {
  return tasks
    .map((task) => ({ task, scored: scoreTask(task, date) }))
    .sort((a, b) => {
      if (b.scored.score !== a.scored.score) return b.scored.score - a.scored.score;
      if (a.task.deadline && b.task.deadline && a.task.deadline !== b.task.deadline) {
        return a.task.deadline < b.task.deadline ? -1 : 1;
      }
      if (a.task.deadline && !b.task.deadline) return -1;
      if (!a.task.deadline && b.task.deadline) return 1;
      if (a.task.urgency !== b.task.urgency) return b.task.urgency - a.task.urgency;
      if (a.task.importance !== b.task.importance) return b.task.importance - a.task.importance;
      if (a.task.estimatedDuration !== b.task.estimatedDuration) {
        return b.task.estimatedDuration - a.task.estimatedDuration;
      }
      return a.task.id < b.task.id ? -1 : 1;
    })
    .map((entry) => entry.task);
}
