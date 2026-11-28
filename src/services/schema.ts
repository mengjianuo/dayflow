import type {
  AppData,
  AppMeta,
  Event,
  MealTime,
  Recurrence,
  ScheduleBlock,
  Task,
  UserSettings,
} from '../types';
import { SCHEMA_VERSION } from '../types';
import { defaultSettings } from './defaults';
import { isClockTime, nowISO } from '../utils/time';

export type ValidationResult = { ok: true; data: AppData } | { ok: false; errors: string[] };

type Rec = Record<string, unknown>;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

const CATEGORIES = ['study', 'work', 'life', 'health', 'other'] as const;
const MODES = ['single', 'prefer-continuous', 'splittable'] as const;
const STATUSES = ['inbox', 'scheduled', 'in-progress', 'completed', 'postponed', 'cancelled'] as const;
const SLOTS = ['morning', 'afternoon', 'evening', 'anytime'] as const;
const EVENT_TYPES = ['class', 'meeting', 'work', 'meal', 'personal', 'other'] as const;
const LEVELS = ['hard', 'soft'] as const;
const FREQS = ['none', 'daily', 'weekly'] as const;
const SOURCES = ['auto', 'manual', 'break', 'prep'] as const;
const BLOCK_STATUS = ['scheduled', 'completed'] as const;

function isRec(v: unknown): v is Rec {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}
function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}
function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}
function inRange(v: number, lo: number, hi: number, fallback: number): number {
  return v >= lo && v <= hi ? Math.round(v) : fallback;
}
function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return (allowed as readonly string[]).includes(v as string) ? (v as T) : fallback;
}

function parseTask(v: Rec, errors: string[]): Task | null {
  if (typeof v.id !== 'string' || !str(v.title).trim()) {
    errors.push('任务缺少 id 或标题');
    return null;
  }
  const deadline = typeof v.deadline === 'string' && DATE_RE.test(v.deadline) ? v.deadline : null;
  const createdAt = typeof v.createdAt === 'string' && DT_RE.test(v.createdAt) ? v.createdAt : nowISO();
  return {
    id: v.id,
    title: str(v.title).trim(),
    category: oneOf(v.category, CATEGORIES, 'work'),
    estimatedDuration: inRange(num(v.estimatedDuration, 30), 5, 1440, 30),
    deadline,
    urgency: inRange(num(v.urgency, 3), 1, 5, 3),
    urgencySource: oneOf(v.urgencySource, ['auto', 'manual'] as const, 'auto'),
    importance: inRange(num(v.importance, 3), 1, 5, 3),
    energyDemand: inRange(num(v.energyDemand, 3), 1, 5, 3),
    completionMode: oneOf(v.completionMode, MODES, 'prefer-continuous'),
    allowPostponement: bool(v.allowPostponement, true),
    allowEarlyScheduling: bool(v.allowEarlyScheduling, true),
    requiresPreparation: bool(v.requiresPreparation, false),
    preferredTimeSlots: Array.isArray(v.preferredTimeSlots)
      ? (v.preferredTimeSlots as unknown[]).filter((s): s is string => typeof s === 'string').map((s) => oneOf(s, SLOTS, 'anytime'))
      : ['anytime'],
    status: oneOf(v.status, STATUSES, 'inbox'),
    notes: str(v.notes),
    isSample: typeof v.isSample === 'boolean' ? v.isSample : undefined,
    createdAt,
    updatedAt: typeof v.updatedAt === 'string' && DT_RE.test(v.updatedAt) ? v.updatedAt : createdAt,
  };
}

function parseEvent(v: Rec, errors: string[]): Event | null {
  if (typeof v.id !== 'string' || !str(v.title).trim()) {
    errors.push('固定事项缺少 id 或标题');
    return null;
  }
  if (!isClockTime(v.startTime) || !isClockTime(v.endTime) || typeof v.startDate !== 'string' || !DATE_RE.test(v.startDate)) {
    errors.push(`固定事项「${str(v.title)}」时间或日期格式无效`);
    return null;
  }
  const rec = isRec(v.recurrence) ? v.recurrence : { frequency: 'none', weekdays: [] };
  const weekdays = Array.isArray(rec.weekdays)
    ? (rec.weekdays as unknown[]).filter((n): n is number => typeof n === 'number' && n >= 0 && n <= 6).map((n) => Math.round(n as number))
    : [];
  const recurrence: Recurrence = {
    frequency: oneOf(rec.frequency, FREQS, 'none'),
    weekdays: [...new Set(weekdays)].sort((a, b) => a - b),
  };
  const createdAt = typeof v.createdAt === 'string' && DT_RE.test(v.createdAt) ? v.createdAt : nowISO();
  return {
    id: v.id,
    title: str(v.title).trim(),
    startTime: v.startTime,
    endTime: v.endTime,
    type: oneOf(v.type, EVENT_TYPES, 'work'),
    constraintLevel: oneOf(v.constraintLevel, LEVELS, 'hard'),
    recurrence,
    startDate: v.startDate,
    endDate: typeof v.endDate === 'string' && DATE_RE.test(v.endDate) ? v.endDate : null,
    notes: str(v.notes),
    isSample: typeof v.isSample === 'boolean' ? v.isSample : undefined,
    createdAt,
    updatedAt: typeof v.updatedAt === 'string' && DT_RE.test(v.updatedAt) ? v.updatedAt : createdAt,
  };
}

function parseBlock(v: Rec, errors: string[]): ScheduleBlock | null {
  if (typeof v.id !== 'string') {
    errors.push('时间块缺少 id');
    return null;
  }
  if (
    typeof v.startTime !== 'string' || !DT_RE.test(v.startTime) ||
    typeof v.endTime !== 'string' || !DT_RE.test(v.endTime) ||
    typeof v.date !== 'string' || !DATE_RE.test(v.date)
  ) {
    errors.push(`时间块 ${v.id} 时间或日期格式无效`);
    return null;
  }
  const createdAt = typeof v.createdAt === 'string' && DT_RE.test(v.createdAt) ? v.createdAt : nowISO();
  return {
    id: v.id,
    taskId: typeof v.taskId === 'string' ? v.taskId : null,
    eventId: typeof v.eventId === 'string' ? v.eventId : null,
    title: typeof v.title === 'string' ? v.title : null,
    startTime: v.startTime,
    endTime: v.endTime,
    date: v.date,
    source: oneOf(v.source, SOURCES, 'manual'),
    isLocked: bool(v.isLocked, false),
    isManuallyEdited: bool(v.isManuallyEdited, false),
    status: oneOf(v.status, BLOCK_STATUS, 'scheduled'),
    createdAt,
    updatedAt: typeof v.updatedAt === 'string' && DT_RE.test(v.updatedAt) ? v.updatedAt : createdAt,
  };
}

function parseSettings(v: unknown): UserSettings {
  const d = defaultSettings();
  if (!isRec(v)) return d;
  const s = v;
  return {
    wakeUpTime: isClockTime(s.wakeUpTime) ? s.wakeUpTime : d.wakeUpTime,
    sleepTime: isClockTime(s.sleepTime) ? s.sleepTime : d.sleepTime,
    mealTimes: Array.isArray(s.mealTimes)
      ? (s.mealTimes as Rec[]).map((m, i): MealTime => {
          const def = d.mealTimes[i] ?? d.mealTimes[0];
          return {
            id: oneOf(m.id, ['breakfast', 'lunch', 'dinner'] as const, def.id),
            label: str(m.label, def.label),
            start: isClockTime(m.start) ? m.start : def.start,
            end: isClockTime(m.end) ? m.end : def.end,
            enabled: bool(m.enabled, def.enabled),
          };
        })
      : d.mealTimes,
    planningStartTime: isClockTime(s.planningStartTime) ? s.planningStartTime : d.planningStartTime,
    planningEndTime: isClockTime(s.planningEndTime) ? s.planningEndTime : d.planningEndTime,
    preferredFreeTime: inRange(num(s.preferredFreeTime, d.preferredFreeTime), 0, 720, d.preferredFreeTime),
    breakPreferences: isRec(s.breakPreferences)
      ? {
          enabled: bool((s.breakPreferences as Rec).enabled, d.breakPreferences.enabled),
          intervalMinutes: inRange(num((s.breakPreferences as Rec).intervalMinutes, d.breakPreferences.intervalMinutes), 30, 240, d.breakPreferences.intervalMinutes),
          durationMinutes: inRange(num((s.breakPreferences as Rec).durationMinutes, d.breakPreferences.durationMinutes), 5, 60, d.breakPreferences.durationMinutes),
        }
      : d.breakPreferences,
    energyPreferences: isRec(s.energyPreferences)
      ? {
          peakStart: isClockTime((s.energyPreferences as Rec).peakStart) ? (s.energyPreferences as Rec).peakStart as string : d.energyPreferences.peakStart,
          peakEnd: isClockTime((s.energyPreferences as Rec).peakEnd) ? (s.energyPreferences as Rec).peakEnd as string : d.energyPreferences.peakEnd,
        }
      : d.energyPreferences,
    workloadPreference: isRec(s.workloadPreference)
      ? {
          dailyLimitMinutes: inRange(num((s.workloadPreference as Rec).dailyLimitMinutes, d.workloadPreference.dailyLimitMinutes), 0, 1440, d.workloadPreference.dailyLimitMinutes),
        }
      : d.workloadPreference,
  };
}

function parseMeta(v: unknown): AppMeta {
  const now = nowISO();
  if (!isRec(v)) return { onboarded: false, sampleDataLoaded: false, createdAt: now, updatedAt: now };
  return {
    onboarded: bool(v.onboarded, false),
    sampleDataLoaded: bool(v.sampleDataLoaded, false),
    createdAt: typeof v.createdAt === 'string' && DT_RE.test(v.createdAt) ? v.createdAt : now,
    updatedAt: typeof v.updatedAt === 'string' && DT_RE.test(v.updatedAt) ? v.updatedAt : now,
  };
}

export function validateAppData(raw: unknown): ValidationResult {
  if (!isRec(raw)) return { ok: false, errors: ['数据不是有效的对象'] };
  const sv = raw.schemaVersion;
  if (typeof sv !== 'number' || sv > SCHEMA_VERSION) {
    return { ok: false, errors: [`不支持的 schemaVersion：${String(sv)}（当前支持 ${SCHEMA_VERSION}）`] };
  }
  const errors: string[] = [];
  const tasks: Task[] = [];
  const events: Event[] = [];
  const blocks: ScheduleBlock[] = [];
  if (Array.isArray(raw.tasks)) {
    for (const item of raw.tasks as unknown[]) {
      if (isRec(item)) {
        const t = parseTask(item, errors);
        if (t) tasks.push(t);
      } else {
        errors.push('存在无效任务');
      }
    }
  } else {
    errors.push('缺少 tasks 数组');
  }
  if (Array.isArray(raw.events)) {
    for (const item of raw.events as unknown[]) {
      if (isRec(item)) {
        const e = parseEvent(item, errors);
        if (e) events.push(e);
      } else {
        errors.push('存在无效固定事项');
      }
    }
  } else {
    errors.push('缺少 events 数组');
  }
  if (Array.isArray(raw.blocks)) {
    for (const item of raw.blocks as unknown[]) {
      if (isRec(item)) {
        const b = parseBlock(item, errors);
        if (b) blocks.push(b);
      } else {
        errors.push('存在无效时间块');
      }
    }
  } else {
    errors.push('缺少 blocks 数组');
  }
  if (errors.length > 0) return { ok: false, errors: errors.slice(0, 12) };
  return {
    ok: true,
    data: {
      schemaVersion: SCHEMA_VERSION,
      tasks,
      events,
      blocks,
      settings: parseSettings(raw.settings),
      meta: parseMeta(raw.meta),
    },
  };
}
