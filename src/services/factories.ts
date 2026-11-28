import type {
  BlockSource,
  BlockStatus,
  Event,
  EventType,
  ISODate,
  Recurrence,
  ScheduleBlock,
  Task,
  TaskCategory,
} from '../types';
import { newId } from '../utils/id';
import { dateTimeToISO, diffInDays, nowISO, todayISO } from '../utils/time';

export interface TaskDraft {
  title: string;
  category?: TaskCategory;
  estimatedDuration: number;
  deadline?: ISODate | null;
  urgency?: number;
  urgencySource?: 'auto' | 'manual';
  importance?: number;
  energyDemand?: number;
  completionMode?: Task['completionMode'];
  allowPostponement?: boolean;
  allowEarlyScheduling?: boolean;
  requiresPreparation?: boolean;
  preferredTimeSlots?: Task['preferredTimeSlots'];
  status?: Task['status'];
  notes?: string;
  isSample?: boolean;
}

/** Recommend urgency 1-5 from a deadline. Only ever applied while urgencySource === 'auto'. */
export function recommendUrgency(deadline: ISODate | null, today = todayISO()): number {
  if (!deadline) return 2;
  const days = diffInDays(deadline, today);
  if (days < 0) return 5;
  if (days <= 1) return 5;
  if (days <= 2) return 4;
  if (days <= 4) return 3;
  if (days <= 7) return 2;
  return 1;
}

export function createTask(draft: TaskDraft): Task {
  const now = nowISO();
  return {
    id: newId('task'),
    title: draft.title.trim(),
    category: draft.category ?? 'work',
    estimatedDuration: draft.estimatedDuration,
    deadline: draft.deadline ?? null,
    urgency: draft.urgency ?? recommendUrgency(draft.deadline ?? null),
    urgencySource: draft.urgencySource ?? 'auto',
    importance: draft.importance ?? 3,
    energyDemand: draft.energyDemand ?? 3,
    completionMode: draft.completionMode ?? 'prefer-continuous',
    allowPostponement: draft.allowPostponement ?? true,
    allowEarlyScheduling: draft.allowEarlyScheduling ?? true,
    requiresPreparation: draft.requiresPreparation ?? false,
    preferredTimeSlots: draft.preferredTimeSlots?.length ? [...draft.preferredTimeSlots] : ['anytime'],
    status: draft.status ?? 'inbox',
    notes: draft.notes ?? '',
    isSample: draft.isSample,
    createdAt: now,
    updatedAt: now,
  };
}

export interface EventDraft {
  title: string;
  type?: EventType;
  startTime: string;
  endTime: string;
  constraintLevel?: 'hard' | 'soft';
  recurrence?: Recurrence;
  startDate: ISODate;
  endDate?: ISODate | null;
  notes?: string;
  isSample?: boolean;
}

export function createEvent(draft: EventDraft): Event {
  const now = nowISO();
  return {
    id: newId('event'),
    title: draft.title.trim(),
    type: draft.type ?? 'work',
    startTime: draft.startTime,
    endTime: draft.endTime,
    constraintLevel: draft.constraintLevel ?? 'hard',
    recurrence: draft.recurrence ?? { frequency: 'none', weekdays: [] },
    startDate: draft.startDate,
    endDate: draft.endDate ?? null,
    notes: draft.notes ?? '',
    isSample: draft.isSample,
    createdAt: now,
    updatedAt: now,
  };
}

export interface BlockDraft {
  taskId?: string | null;
  eventId?: string | null;
  title?: string | null;
  date: ISODate;
  startMinutes: number;
  endMinutes: number;
  source?: BlockSource;
  isLocked?: boolean;
  isManuallyEdited?: boolean;
  status?: BlockStatus;
}

export function createBlock(draft: BlockDraft): ScheduleBlock {
  const now = nowISO();
  return {
    id: newId('block'),
    taskId: draft.taskId ?? null,
    eventId: draft.eventId ?? null,
    title: draft.title ?? null,
    startTime: dateTimeToISO(draft.date, draft.startMinutes),
    endTime: dateTimeToISO(draft.date, draft.endMinutes),
    date: draft.date,
    source: draft.source ?? 'manual',
    isLocked: draft.isLocked ?? false,
    isManuallyEdited: draft.isManuallyEdited ?? true,
    status: draft.status ?? 'scheduled',
    createdAt: now,
    updatedAt: now,
  };
}
