import type { Event, TaskCategory, TaskStatus } from '../types';
import type { UnscheduledReason } from '../algorithms/scheduler';

export const CATEGORY_LABEL: Record<TaskCategory, string> = {
  study: 'STUDY',
  work: 'WORK',
  life: 'LIFE',
  health: 'HEALTH',
  other: 'OTHER',
};

export const STATUS_LABEL: Record<TaskStatus, string> = {
  inbox: 'INBOX',
  scheduled: 'SCHEDULED',
  'in-progress': 'IN PROGRESS',
  completed: 'COMPLETED',
  postponed: 'POSTPONED',
  cancelled: 'CANCELLED',
};

export const MODE_LABEL: Record<string, string> = {
  single: 'SINGLE',
  'prefer-continuous': 'CONTINUOUS',
  splittable: 'SPLITTABLE',
};

export const REASON_LABEL: Record<UnscheduledReason, string> = {
  'invalid-window': '可规划时间窗口无效',
  'no-free-time': '当天没有可用空档',
  'free-time-protected': '为保护自由时间而未安排',
  'daily-limit': '达到每日任务负荷上限',
  'no-contiguous-slot': '找不到足够长的连续空档',
  'split-limit': '已达到拆分上限，仍有剩余',
  'early-not-allowed': '尚未到允许安排的日期',
  'scheduled-elsewhere': '已安排在其它日期',
  'deadline-missed': '已过截止日期且不允许延期',
};

export const EVENT_TYPE_LABEL: Record<string, string> = {
  class: 'CLASS',
  meeting: 'MEETING',
  work: 'WORK',
  meal: 'MEAL',
  personal: 'PERSONAL',
  other: 'OTHER',
};

const WEEKDAY_LABELS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export function recurrenceLabel(event: Event): string {
  if (event.recurrence.frequency === 'none') return 'ONCE / 单次';
  if (event.recurrence.frequency === 'daily') return 'DAILY / 每天';
  const days = event.recurrence.weekdays.map((day) => WEEKDAY_LABELS[day]).join(' · ');
  return `WEEKLY / 每周 ${days}`;
}
