import type { AppData } from '../types';
import { createEmptyData } from './defaults';
import { validateAppData } from './schema';

const STORAGE_KEY = 'dayflow.data.v1';
const BACKUP_PREFIX = 'dayflow.data.corrupt';

export interface LoadResult {
  data: AppData;
  isNew: boolean;
  warning?: string;
}

export interface SaveResult {
  ok: boolean;
  error?: string;
}

export type ImportResult = { ok: true; data: AppData } | { ok: false; errors: string[] };

export function loadData(): LoadResult {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw == null) return { data: createEmptyData(), isNew: true };
    const parsed: unknown = JSON.parse(raw);
    const result = validateAppData(parsed);
    if (result.ok) return { data: result.data, isNew: false };
    backupCorrupt(raw);
    return {
      data: createEmptyData(),
      isNew: true,
      warning: '检测到损坏的本地数据，已自动备份并重置。',
    };
  } catch (e) {
    return {
      data: createEmptyData(),
      isNew: true,
      warning: `读取本地数据失败：${(e as Error).message}`,
    };
  }
}

function backupCorrupt(raw: string): void {
  try {
    localStorage.setItem(`${BACKUP_PREFIX}.${Date.now()}`, raw);
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* best effort */
  }
}

export function saveData(data: AppData): SaveResult {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export function exportData(data: AppData): string {
  return JSON.stringify(data, null, 2);
}

export function importData(text: string): ImportResult {
  try {
    const parsed: unknown = JSON.parse(text);
    return validateAppData(parsed);
  } catch (e) {
    return { ok: false, errors: [`JSON 解析失败：${(e as Error).message}`] };
  }
}

export function clearStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* best effort */
  }
}
