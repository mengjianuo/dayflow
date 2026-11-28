import { describe, expect, it } from 'vitest';
import type { Event, ScheduleBlock, Task, UserSettings } from '../types';
import { defaultSettings } from '../services/defaults';
import { generatePlan, type PlanInput, type PlanResult } from './scheduler';

const DATE = '2026-11-28';

function makeSettings(overrides: Partial<UserSettings> = {}): UserSettings {
  const base = defaultSettings();
  base.wakeUpTime = '06:00';
  base.sleepTime = '23:00';
  base.planningStartTime = '08:00';
  base.planningEndTime = '18:00';
  base.preferredFreeTime = 0;
  base.workloadPreference = { dailyLimitMinutes: 0 };
  base.breakPreferences = { enabled: false, intervalMinutes: 90, durationMinutes: 10 };
  base.mealTimes = base.mealTimes.map((meal) => ({ ...meal, enabled: false }));
  return { ...base, ...overrides };
}

function makeTask(id: string, estimatedDuration: number, overrides: Partial<Task> = {}): Task {
  return {
    id,
    title: id.toUpperCase(),
    category: 'work',
    estimatedDuration,
    deadline: null,
    urgency: 3,
    urgencySource: 'manual',
    importance: 3,
    energyDemand: 3,
    completionMode: 'single',
    allowPostponement: true,
    allowEarlyScheduling: true,
    requiresPreparation: false,
    preferredTimeSlots: ['anytime'],
    status: 'inbox',
    notes: '',
    createdAt: `${DATE}T00:00`,
    updatedAt: `${DATE}T00:00`,
    ...overrides,
  };
}

function makeEvent(
  id: string,
  startTime: string,
  endTime: string,
  overrides: Partial<Event> = {},
): Event {
  return {
    id,
    title: id.toUpperCase(),
    startTime,
    endTime,
    type: 'work',
    constraintLevel: 'hard',
    recurrence: { frequency: 'none', weekdays: [] },
    startDate: DATE,
    endDate: null,
    notes: '',
    createdAt: `${DATE}T00:00`,
    updatedAt: `${DATE}T00:00`,
    ...overrides,
  };
}

function makeBlock(
  id: string,
  taskId: string,
  start: string,
  end: string,
  overrides: Partial<ScheduleBlock> = {},
): ScheduleBlock {
  return {
    id,
    taskId,
    eventId: null,
    title: null,
    startTime: `${DATE}T${start}`,
    endTime: `${DATE}T${end}`,
    date: DATE,
    source: 'auto',
    isLocked: false,
    isManuallyEdited: false,
    status: 'scheduled',
    createdAt: `${DATE}T00:00`,
    updatedAt: `${DATE}T00:00`,
    ...overrides,
  };
}

function run(overrides: Partial<PlanInput> = {}): PlanResult {
  return generatePlan({
    date: DATE,
    tasks: [],
    events: [],
    blocks: [],
    settings: makeSettings(),
    ...overrides,
  });
}

const autoBlocks = (result: PlanResult): ScheduleBlock[] =>
  result.blocks.filter((b) => b.source === 'auto').sort((a, b) => a.startTime.localeCompare(b.startTime));

const clock = (iso: string): string => iso.slice(11, 16);

const minutesOf = (iso: string): number =>
  Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16));

describe('generatePlan — day frame', () => {
  it('handles a day with no tasks at all', () => {
    const result = run();
    expect(result.blocks).toHaveLength(0);
    expect(result.stats.scheduledTaskCount).toBe(0);
    expect(result.stats.unscheduledTaskCount).toBe(0);
    expect(result.stats.capacityMinutes).toBe(600);
    expect(result.stats.freeMinutes).toBe(600);
  });

  it('keeps fixed events as busy time and schedules nothing else', () => {
    const result = run({
      events: [makeEvent('meeting', '09:00', '11:00')],
    });
    expect(result.blocks).toHaveLength(0);
    expect(result.stats.capacityMinutes).toBe(480);
    expect(result.stats.freeMinutes).toBe(480);
  });

  it('expands a weekly recurring fixed event', () => {
    const result = run({
      events: [
        makeEvent('lecture', '09:00', '10:00', {
          recurrence: { frequency: 'weekly', weekdays: [6] },
          startDate: '2026-09-05',
          endDate: '2026-12-20',
        }),
      ],
    });
    expect(result.stats.capacityMinutes).toBe(540);
  });

  it('schedules a single task in the earliest matching free slot', () => {
    const result = run({ tasks: [makeTask('alpha', 60)] });
    const blocks = autoBlocks(result);
    expect(blocks).toHaveLength(1);
    expect(clock(blocks[0].startTime)).toBe('08:00');
    expect(clock(blocks[0].endTime)).toBe('09:00');
    expect(result.stats.freeMinutes).toBe(540);
  });
});

describe('generatePlan — competition and failure explanations', () => {
  it('orders competing tasks by weighted priority', () => {
    const result = run({
      tasks: [
        makeTask('low', 60, { urgency: 2, importance: 2 }),
        makeTask('high', 120, { urgency: 5, importance: 5 }),
      ],
    });
    const blocks = autoBlocks(result);
    expect(blocks).toHaveLength(2);
    expect(blocks[0].taskId).toBe('high');
    expect(clock(blocks[0].startTime)).toBe('08:00');
    expect(blocks[1].taskId).toBe('low');
    expect(result.stats.scheduledTaskCount).toBe(2);
  });

  it('reports a task that cannot fit into the available window', () => {
    const result = run({
      settings: makeSettings({ planningEndTime: '09:00' }),
      tasks: [makeTask('too-long', 120)],
    });
    expect(autoBlocks(result)).toHaveLength(0);
    expect(result.unscheduled).toHaveLength(1);
    expect(result.unscheduled[0].reason).toBe('no-contiguous-slot');
    expect(result.unscheduled[0].remainingMinutes).toBe(120);
  });

  it('marks a task scheduled past its deadline', () => {
    const result = run({
      tasks: [makeTask('late', 60, { deadline: '2026-11-27' })],
    });
    expect(autoBlocks(result)).toHaveLength(1);
    expect(result.warnings.some((w) => w.code === 'late' && w.taskId === 'late')).toBe(true);
  });

  it('protects the user daily task limit', () => {
    const result = run({
      settings: makeSettings({ workloadPreference: { dailyLimitMinutes: 30 } }),
      tasks: [makeTask('big', 60)],
    });
    expect(autoBlocks(result)).toHaveLength(0);
    expect(result.unscheduled[0].reason).toBe('daily-limit');
  });

  it('does not create a sub-30-minute fragment to fit the daily limit', () => {
    const result = run({
      settings: makeSettings({ workloadPreference: { dailyLimitMinutes: 15 } }),
      tasks: [makeTask('long', 60, { completionMode: 'prefer-continuous' })],
    });
    expect(autoBlocks(result)).toHaveLength(0);
    expect(result.unscheduled).toHaveLength(1);
    expect(result.unscheduled[0].reason).toBe('daily-limit');
    expect(result.unscheduled[0].remainingMinutes).toBe(60);
  });

  it('does not schedule a non-postponable task after its deadline', () => {
    const result = run({
      tasks: [
        makeTask('hard-due', 60, {
          deadline: '2026-11-27',
          allowPostponement: false,
        }),
      ],
    });
    expect(autoBlocks(result)).toHaveLength(0);
    expect(result.unscheduled[0].reason).toBe('deadline-missed');
    expect(result.unscheduled[0].remainingMinutes).toBe(60);
  });

  it('protects the requested daily free time', () => {
    const result = run({
      settings: makeSettings({ preferredFreeTime: 600 }),
      tasks: [makeTask('anything', 60)],
    });
    expect(autoBlocks(result)).toHaveLength(0);
    expect(result.unscheduled[0].reason).toBe('free-time-protected');
  });

  it('defers a task that may not be scheduled early', () => {
    const result = run({
      tasks: [
        makeTask('future', 60, {
          deadline: '2026-11-30',
          allowEarlyScheduling: false,
        }),
      ],
    });
    expect(autoBlocks(result)).toHaveLength(0);
    expect(result.unscheduled).toHaveLength(0);
    expect(result.deferred[0].reason).toBe('early-not-allowed');
  });

  it('handles insufficient total time', () => {
    const result = run({
      settings: makeSettings({ planningEndTime: '12:00' }),
      tasks: [
        makeTask('first', 180, { urgency: 5, importance: 5 }),
        makeTask('second', 120, { urgency: 1, importance: 1 }),
      ],
    });
    expect(result.stats.scheduledTaskCount).toBe(1);
    expect(result.stats.unscheduledTaskCount).toBe(1);
    expect(result.unscheduled[0].taskId).toBe('second');
  });
});

describe('generatePlan — completion modes', () => {
  const fragmentedEvents = Array.from({ length: 10 }, (_, i) =>
    makeEvent(`gap-${i}`, `${String(8 + Math.floor((i * 2 + 1) / 2)).padStart(2, '0')}:${
      (i * 2 + 1) % 2 === 0 ? '00' : '30'
    }`, `${String(8 + Math.floor((i * 2 + 2) / 2)).padStart(2, '0')}:${
      (i * 2 + 2) % 2 === 0 ? '00' : '30'
    }`),
  );

  it('does not split a SINGLE task when no continuous slot exists', () => {
    const result = run({
      events: fragmentedEvents,
      tasks: [makeTask('single', 90)],
    });
    expect(result.unscheduled).toHaveLength(1);
    expect(result.unscheduled[0].reason).toBe('no-contiguous-slot');
  });

  it('splits a SPLITTABLE task across gaps', () => {
    const result = run({
      events: fragmentedEvents,
      tasks: [makeTask('split', 60, { completionMode: 'splittable' })],
    });
    const blocks = autoBlocks(result);
    expect(blocks).toHaveLength(2);
    expect(
      blocks.reduce((sum, b) => sum + (minutesOf(b.endTime) - minutesOf(b.startTime)), 0),
    ).toBe(60);
    expect(result.unscheduled).toHaveLength(0);
  });

  it('caps split tasks at three chunks and explains the remainder', () => {
    const result = run({
      events: fragmentedEvents,
      tasks: [makeTask('split', 120, { completionMode: 'splittable' })],
    });
    expect(autoBlocks(result)).toHaveLength(3);
    expect(result.unscheduled[0].reason).toBe('split-limit');
    expect(result.unscheduled[0].remainingMinutes).toBe(30);
  });

  it('adds a preparation block before the task when required', () => {
    const result = run({
      tasks: [makeTask('prep', 60, { requiresPreparation: true })],
    });
    const prep = result.blocks.find((b) => b.source === 'prep');
    const work = result.blocks.find((b) => b.source === 'auto');
    expect(prep).toBeDefined();
    expect(work).toBeDefined();
    expect(clock(prep!.startTime)).toBe('08:00');
    expect(clock(prep!.endTime)).toBe('08:15');
    expect(clock(work!.startTime)).toBe('08:15');
  });

  it('inserts a break between back-to-back tasks after the interval', () => {
    const settings = makeSettings({
      breakPreferences: { enabled: true, intervalMinutes: 90, durationMinutes: 10 },
    });
    const result = run({
      settings,
      tasks: [makeTask('one', 60), makeTask('two', 60)],
    });
    const breaks = result.blocks.filter((b) => b.source === 'break');
    expect(breaks).toHaveLength(1);
    expect(clock(breaks[0].startTime)).toBe('09:00');
    expect(clock(breaks[0].endTime)).toBe('09:10');
    const second = autoBlocks(result)[1];
    expect(clock(second.startTime)).toBe('09:10');
  });
});

describe('generatePlan — preserved time', () => {
  it('never overwrites a locked block', () => {
    const result = run({
      tasks: [makeTask('a', 60), makeTask('b', 60)],
      blocks: [makeBlock('locked-a', 'a', '08:00', '09:00', { isLocked: true })],
    });
    expect(result.blocks.some((b) => b.id === 'locked-a')).toBe(true);
    const auto = autoBlocks(result).filter((b) => b.taskId === 'b');
    expect(auto).toHaveLength(1);
    expect(clock(auto[0].startTime)).toBe('09:00');
  });

  it('keeps a manually adjusted block and moves auto work around it', () => {
    const result = run({
      tasks: [makeTask('a', 60), makeTask('b', 60)],
      events: [makeEvent('new-event', '08:30', '09:00')],
      blocks: [
        makeBlock('manual-b', 'b', '10:00', '11:00', {
          source: 'manual',
          isManuallyEdited: true,
        }),
        makeBlock('old-auto-a', 'a', '08:00', '09:00'),
      ],
    });
    expect(result.blocks.some((b) => b.id === 'manual-b')).toBe(true);
    const autoA = autoBlocks(result).find((b) => b.taskId === 'a');
    expect(autoA).toBeDefined();
    expect(clock(autoA!.startTime)).toBe('09:00');
    expect(result.changes.moved).toContain('a');
    expect(result.changes.removed).not.toContain('a');
  });

  it('reports overlapping fixed events instead of silently merging them', () => {
    const result = run({
      events: [makeEvent('one', '09:00', '11:00'), makeEvent('two', '10:00', '12:00')],
    });
    expect(result.conflicts.length).toBe(1);
    expect(result.conflicts[0].severity).toBe('conflict');
  });
});

describe('generatePlan — determinism', () => {
  it('returns identical output for identical input', () => {
    const input: PlanInput = {
      date: DATE,
      tasks: [
        makeTask('a', 45, { preferredTimeSlots: ['morning'] }),
        makeTask('b', 90, { completionMode: 'splittable', urgency: 4 }),
      ],
      events: [makeEvent('meeting', '12:00', '13:00')],
      blocks: [],
      settings: makeSettings(),
    };
    const first = generatePlan(input);
    const second = generatePlan(input);
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  });
});
