import type { AppData, UserSettings } from '../types';
import { SCHEMA_VERSION } from '../types';
import { nowISO } from '../utils/time';

export const DEFAULT_SETTINGS: UserSettings = {
  wakeUpTime: '07:00',
  sleepTime: '23:30',
  mealTimes: [
    { id: 'breakfast', label: 'BREAKFAST', start: '07:30', end: '08:00', enabled: true },
    { id: 'lunch', label: 'LUNCH', start: '12:00', end: '13:00', enabled: true },
    { id: 'dinner', label: 'DINNER', start: '18:30', end: '19:30', enabled: true },
  ],
  planningStartTime: '08:00',
  planningEndTime: '22:00',
  preferredFreeTime: 90,
  breakPreferences: { enabled: true, intervalMinutes: 90, durationMinutes: 10 },
  energyPreferences: { peakStart: '09:00', peakEnd: '12:00' },
  workloadPreference: { dailyLimitMinutes: 300 },
};

export function defaultSettings(): UserSettings {
  return JSON.parse(JSON.stringify(DEFAULT_SETTINGS)) as UserSettings;
}

export function createEmptyData(settings?: UserSettings): AppData {
  const now = nowISO();
  return {
    schemaVersion: SCHEMA_VERSION,
    tasks: [],
    events: [],
    blocks: [],
    settings: settings ?? defaultSettings(),
    meta: { onboarded: false, sampleDataLoaded: false, createdAt: now, updatedAt: now },
  };
}
