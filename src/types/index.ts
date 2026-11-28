export const SCHEMA_VERSION = 1;

export type ID = string;
export type ISODate = string; // YYYY-MM-DD
export type ISODateTime = string; // YYYY-MM-DDTHH:mm (local)
export type ClockTime = string; // HH:mm

export type TaskCategory = 'study' | 'work' | 'life' | 'health' | 'other';
export type CompletionMode = 'single' | 'prefer-continuous' | 'splittable';
export type TaskStatus =
  | 'inbox'
  | 'scheduled'
  | 'in-progress'
  | 'completed'
  | 'postponed'
  | 'cancelled';
export type TimeSlotPreference = 'morning' | 'afternoon' | 'evening' | 'anytime';
export type UrgencySource = 'auto' | 'manual';

export interface Task {
  id: ID;
  title: string;
  category: TaskCategory;
  estimatedDuration: number;
  deadline: ISODate | null;
  urgency: number;
  urgencySource: UrgencySource;
  importance: number;
  energyDemand: number;
  completionMode: CompletionMode;
  allowPostponement: boolean;
  allowEarlyScheduling: boolean;
  requiresPreparation: boolean;
  preferredTimeSlots: TimeSlotPreference[];
  status: TaskStatus;
  notes: string;
  isSample?: boolean;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export type EventType = 'class' | 'meeting' | 'work' | 'meal' | 'personal' | 'other';
export type ConstraintLevel = 'hard' | 'soft';
export type RecurrenceFrequency = 'none' | 'daily' | 'weekly';

export interface Recurrence {
  frequency: RecurrenceFrequency;
  weekdays: number[]; // 0=Sunday ... 6=Saturday
}

export interface Event {
  id: ID;
  title: string;
  startTime: ClockTime;
  endTime: ClockTime;
  type: EventType;
  constraintLevel: ConstraintLevel;
  recurrence: Recurrence;
  startDate: ISODate;
  endDate: ISODate | null;
  notes: string;
  isSample?: boolean;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export type BlockSource = 'auto' | 'manual' | 'break' | 'prep';
export type BlockStatus = 'scheduled' | 'completed';

export interface ScheduleBlock {
  id: ID;
  taskId: ID | null;
  eventId: ID | null;
  title: string | null;
  startTime: ISODateTime;
  endTime: ISODateTime;
  date: ISODate;
  source: BlockSource;
  isLocked: boolean;
  isManuallyEdited: boolean;
  status: BlockStatus;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface MealTime {
  id: 'breakfast' | 'lunch' | 'dinner';
  label: string;
  start: ClockTime;
  end: ClockTime;
  enabled: boolean;
}

export interface UserSettings {
  wakeUpTime: ClockTime;
  sleepTime: ClockTime;
  mealTimes: MealTime[];
  planningStartTime: ClockTime;
  planningEndTime: ClockTime;
  preferredFreeTime: number;
  breakPreferences: { enabled: boolean; intervalMinutes: number; durationMinutes: number };
  energyPreferences: { peakStart: ClockTime; peakEnd: ClockTime };
  workloadPreference: { dailyLimitMinutes: number };
}

export interface AppMeta {
  onboarded: boolean;
  sampleDataLoaded: boolean;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface AppData {
  schemaVersion: number;
  tasks: Task[];
  events: Event[];
  blocks: ScheduleBlock[];
  settings: UserSettings;
  meta: AppMeta;
}

export interface EventOccurrence {
  event: Event;
  date: ISODate;
  startMinutes: number;
  endMinutes: number;
}
