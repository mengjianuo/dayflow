import { useCallback, useContext, createContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type {
  AppData,
  Event,
  ScheduleBlock,
  Task,
  TaskStatus,
  UserSettings,
} from '../types';
import { generatePlan, type PlanResult } from '../algorithms/scheduler';
import {
  createBlock,
  createEvent,
  createTask,
  type BlockDraft,
  type EventDraft,
  type TaskDraft,
} from '../services/factories';
import { createEmptyData } from '../services/defaults';
import { buildSampleData } from '../services/sampleData';
import {
  clearStorage,
  exportData,
  importData as parseImport,
  loadData,
  saveData,
} from '../services/storage';
import { newId } from '../utils/id';
import { clamp, dateTimeToISO, isoToMinutes, nowISO, todayISO } from '../utils/time';
import { downloadText } from '../utils/download';

export type ToastTone = 'info' | 'success' | 'error';

export interface Toast {
  id: string;
  message: string;
  tone: ToastTone;
}

export interface DataActions {
  addTask: (draft: TaskDraft) => Task;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  setTaskStatus: (id: string, status: TaskStatus) => void;
  addEvent: (draft: EventDraft) => Event;
  updateEvent: (id: string, patch: Partial<Event>) => void;
  deleteEvent: (id: string) => void;
  addBlock: (draft: BlockDraft) => ScheduleBlock;
  moveBlock: (id: string, startMinutes: number) => void;
  resizeBlock: (id: string, endMinutes: number) => void;
  deleteBlock: (id: string) => void;
  toggleBlockLock: (id: string) => void;
  completeBlock: (id: string) => void;
  uncompleteBlock: (id: string) => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
  completeOnboarding: (patch?: Partial<UserSettings>) => void;
  applyPlan: (result: PlanResult) => void;
  importFromJSON: (text: string) => { ok: boolean; errors?: string[] };
  exportJSON: () => void;
  clearAll: () => void;
  loadSample: () => void;
  removeSample: () => void;
}

export interface DataContextValue {
  data: AppData;
  actions: DataActions;
  toasts: Toast[];
  notify: (message: string, tone?: ToastTone) => void;
  dismissToast: (id: string) => void;
  storageWarning: string | null;
  dismissStorageWarning: () => void;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(() => loadData());
  const [data, setData] = useState<AppData>(initial.data);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [storageWarning, setStorageWarning] = useState<string | null>(initial.warning ?? null);
  const saveErrorRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((current) => current.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = newId('toast');
    setToasts((current) => [...current.slice(-2), { id, message, tone }]);
    const timer = window.setTimeout(() => {
      setToasts((current) => current.filter((t) => t.id !== id));
    }, 4200);
    timersRef.current.push(timer);
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const result = saveData(data);
      if (!result.ok) {
        if (!saveErrorRef.current) {
          saveErrorRef.current = true;
          notify(`本地保存失败：${result.error ?? '浏览器存储不可用'}`, 'error');
        }
      } else {
        saveErrorRef.current = false;
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [data, notify]);

  useEffect(() => {
    const handler = (event: StorageEvent) => {
      if (event.key !== 'dayflow.data.v1' || !event.newValue) return;
      const result = parseImport(event.newValue);
      if (result.ok) {
        setData(result.data);
        notify('已同步其他标签页的修改', 'info');
      }
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }, [notify]);

  const mutate = useCallback((updater: (draft: AppData) => AppData) => {
    setData((prev) => {
      const next = updater(prev);
      return { ...next, meta: { ...next.meta, updatedAt: nowISO() } };
    });
  }, []);

  const addTask = useCallback(
    (draft: TaskDraft): Task => {
      const task = createTask(draft);
      mutate((d) => ({ ...d, tasks: [...d.tasks, task] }));
      notify(`任务已创建：${task.title}`, 'success');
      return task;
    },
    [mutate, notify],
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<Task>) => {
      mutate((d) => {
        const previous = d.tasks.find((task) => task.id === id);
        const now = nowISO();
        const tasks = d.tasks.map((task) =>
          task.id === id
            ? {
                ...task,
                ...patch,
                urgencySource:
                  patch.urgency !== undefined && patch.urgencySource === undefined
                    ? 'manual'
                    : (patch.urgencySource ?? task.urgencySource),
                updatedAt: now,
              }
            : task,
        );
        let blocks =
          patch.title !== undefined
            ? d.blocks.map((b) => (b.taskId === id ? { ...b, title: patch.title ?? null } : b))
            : d.blocks;
        if (patch.status && previous && patch.status !== previous.status) {
          if (patch.status === 'completed') {
            blocks = blocks.map((b) =>
              b.taskId === id ? { ...b, status: 'completed' as const, updatedAt: now } : b,
            );
          } else {
            blocks = blocks.map((b) =>
              b.taskId === id && b.status === 'completed'
                ? { ...b, status: 'scheduled' as const, updatedAt: now }
                : b,
            );
            if (
              patch.status === 'cancelled' ||
              patch.status === 'inbox' ||
              patch.status === 'postponed'
            ) {
              blocks = blocks.filter((b) => b.taskId !== id);
            }
          }
        }
        return { ...d, tasks, blocks };
      });
    },
    [mutate],
  );

  const deleteTask = useCallback(
    (id: string) => {
      mutate((d) => ({
        ...d,
        tasks: d.tasks.filter((t) => t.id !== id),
        blocks: d.blocks.filter((b) => b.taskId !== id),
      }));
      notify('任务已删除');
    },
    [mutate, notify],
  );

  const setTaskStatus = useCallback(
    (id: string, status: TaskStatus) => {
      mutate((d) => {
        const now = nowISO();
        const tasks = d.tasks.map((task) =>
          task.id === id ? { ...task, status, updatedAt: now } : task,
        );
        let blocks = d.blocks;
        if (status === 'completed') {
          blocks = blocks.map((b) =>
            b.taskId === id ? { ...b, status: 'completed', updatedAt: now } : b,
          );
        } else {
          blocks = blocks.map((b) =>
            b.taskId === id && b.status === 'completed'
              ? { ...b, status: 'scheduled', updatedAt: now }
              : b,
          );
          if (status === 'cancelled' || status === 'inbox' || status === 'postponed') {
            blocks = blocks.filter((b) => b.taskId !== id);
          }
        }
        return { ...d, tasks, blocks };
      });
      notify('任务状态已更新');
    },
    [mutate, notify],
  );

  const addEvent = useCallback(
    (draft: EventDraft): Event => {
      const event = createEvent(draft);
      mutate((d) => ({ ...d, events: [...d.events, event] }));
      notify(`固定事项已创建：${event.title}`, 'success');
      return event;
    },
    [mutate, notify],
  );

  const updateEvent = useCallback(
    (id: string, patch: Partial<Event>) => {
      mutate((d) => ({
        ...d,
        events: d.events.map((event) =>
          event.id === id ? { ...event, ...patch, updatedAt: nowISO() } : event,
        ),
      }));
      notify('固定事项已更新');
    },
    [mutate, notify],
  );

  const deleteEvent = useCallback(
    (id: string) => {
      mutate((d) => ({
        ...d,
        events: d.events.filter((event) => event.id !== id),
        blocks: d.blocks.filter((b) => b.eventId !== id),
      }));
      notify('固定事项已删除');
    },
    [mutate, notify],
  );

  const addBlock = useCallback(
    (draft: BlockDraft): ScheduleBlock => {
      const block = createBlock(draft);
      mutate((d) => {
        const tasks = draft.taskId
          ? d.tasks.map((task) =>
              task.id === draft.taskId && (task.status === 'inbox' || task.status === 'postponed')
                ? { ...task, status: 'scheduled' as const, updatedAt: nowISO() }
                : task,
            )
          : d.tasks;
        return { ...d, blocks: [...d.blocks, block], tasks };
      });
      notify('时间块已添加', 'success');
      return block;
    },
    [mutate, notify],
  );

  const moveBlock = useCallback(
    (id: string, startMinutes: number) => {
      mutate((d) => {
        const now = nowISO();
        return {
          ...d,
          blocks: d.blocks.map((b) => {
            if (b.id !== id) return b;
            const duration = isoToMinutes(b.endTime) - isoToMinutes(b.startTime);
            const start = clamp(Math.round(startMinutes), 0, 1439 - duration);
            return {
              ...b,
              startTime: dateTimeToISO(b.date, start),
              endTime: dateTimeToISO(b.date, start + duration),
              isManuallyEdited: true,
              updatedAt: now,
            };
          }),
        };
      });
    },
    [mutate],
  );

  const resizeBlock = useCallback(
    (id: string, endMinutes: number) => {
      mutate((d) => {
        const now = nowISO();
        return {
          ...d,
          blocks: d.blocks.map((b) => {
            if (b.id !== id) return b;
            const start = isoToMinutes(b.startTime);
            const end = clamp(Math.round(endMinutes), start + 15, 1439);
            return {
              ...b,
              endTime: dateTimeToISO(b.date, end),
              isManuallyEdited: true,
              updatedAt: now,
            };
          }),
        };
      });
    },
    [mutate],
  );

  const deleteBlock = useCallback(
    (id: string) => {
      mutate((d) => {
        const block = d.blocks.find((b) => b.id === id);
        const blocks = d.blocks.filter((b) => b.id !== id);
        const tasks =
          block?.taskId && !blocks.some((b) => b.taskId === block.taskId)
            ? d.tasks.map((task) =>
                task.id === block.taskId && task.status !== 'completed'
                  ? { ...task, status: 'inbox' as const, updatedAt: nowISO() }
                  : task,
              )
            : d.tasks;
        return { ...d, blocks, tasks };
      });
      notify('时间块已移除');
    },
    [mutate, notify],
  );

  const toggleBlockLock = useCallback(
    (id: string) => {
      mutate((d) => ({
        ...d,
        blocks: d.blocks.map((b) =>
          b.id === id ? { ...b, isLocked: !b.isLocked, updatedAt: nowISO() } : b,
        ),
      }));
      notify('锁定状态已切换');
    },
    [mutate, notify],
  );

  const completeBlock = useCallback(
    (id: string) => {
      mutate((d) => {
        const now = nowISO();
        const target = d.blocks.find((b) => b.id === id);
        if (!target) return d;
        const blocks = d.blocks.map((b) =>
          b.id === id ? { ...b, status: 'completed' as const, updatedAt: now } : b,
        );
        if (!target.taskId) return { ...d, blocks };
        const siblings = blocks.filter((b) => b.taskId === target.taskId);
        const allDone = siblings.length > 0 && siblings.every((b) => b.status === 'completed');
        const tasks = d.tasks.map((task) =>
          task.id === target.taskId
            ? { ...task, status: (allDone ? 'completed' : 'in-progress') as TaskStatus, updatedAt: now }
            : task,
        );
        return { ...d, blocks, tasks };
      });
      notify('已标记完成', 'success');
    },
    [mutate, notify],
  );

  const uncompleteBlock = useCallback(
    (id: string) => {
      mutate((d) => {
        const now = nowISO();
        const target = d.blocks.find((b) => b.id === id);
        if (!target) return d;
        const blocks = d.blocks.map((b) =>
          b.id === id ? { ...b, status: 'scheduled' as const, updatedAt: now } : b,
        );
        const tasks = target.taskId
          ? d.tasks.map((task) =>
              task.id === target.taskId && task.status === 'completed'
                ? { ...task, status: 'in-progress' as const, updatedAt: now }
                : task,
            )
          : d.tasks;
        return { ...d, blocks, tasks };
      });
    },
    [mutate],
  );

  const updateSettings = useCallback(
    (patch: Partial<UserSettings>) => {
      mutate((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
    },
    [mutate],
  );

  const completeOnboarding = useCallback(
    (patch?: Partial<UserSettings>) => {
      mutate((d) => ({
        ...d,
        settings: { ...d.settings, ...(patch ?? {}) },
        meta: { ...d.meta, onboarded: true },
      }));
      notify('DAYFLOW 已就绪', 'success');
    },
    [mutate, notify],
  );

  const applyPlan = useCallback(
    (result: PlanResult) => {
      mutate((d) => {
        const now = nowISO();
        const blocks = [...d.blocks.filter((b) => b.date !== result.date), ...result.blocks];
        const scheduledIds = new Set(
          result.blocks.filter((b) => b.taskId).map((b) => b.taskId as string),
        );
        const unscheduledIds = new Set(result.unscheduled.map((u) => u.taskId));
        const tasks = d.tasks.map((task) => {
          if (task.status === 'completed' || task.status === 'cancelled') return task;
          if (scheduledIds.has(task.id)) {
            if (task.status === 'inbox' || task.status === 'postponed') {
              return { ...task, status: 'scheduled' as TaskStatus, updatedAt: now };
            }
            return task;
          }
          if (unscheduledIds.has(task.id) && task.status === 'scheduled') {
            return { ...task, status: 'postponed' as TaskStatus, updatedAt: now };
          }
          return task;
        });
        return { ...d, blocks, tasks };
      });
    },
    [mutate],
  );

  const importFromJSON = useCallback(
    (text: string) => {
      const result = parseImport(text);
      if (!result.ok) return { ok: false, errors: result.errors };
      setData(result.data);
      notify('数据已导入', 'success');
      return { ok: true };
    },
    [notify],
  );

  const exportJSON = useCallback(() => {
    downloadText(`dayflow-backup-${todayISO()}.json`, exportData(data));
    notify('数据已导出', 'success');
  }, [data, notify]);

  const clearAll = useCallback(() => {
    clearStorage();
    setData(createEmptyData());
    notify('本地数据已清空');
  }, [notify]);

  const loadSample = useCallback(() => {
    if (data.meta.sampleDataLoaded) {
      notify('示例数据已经载入过');
      return;
    }
    const sample = buildSampleData(todayISO());
    mutate((d) => ({
      ...d,
      tasks: [...d.tasks, ...sample.tasks],
      events: [...d.events, ...sample.events],
      meta: { ...d.meta, sampleDataLoaded: true },
    }));
    notify('示例数据已载入，可随时移除', 'success');
  }, [data.meta.sampleDataLoaded, mutate, notify]);

  const removeSample = useCallback(() => {
    mutate((d) => {
      const sampleTaskIds = new Set(d.tasks.filter((t) => t.isSample).map((t) => t.id));
      return {
        ...d,
        tasks: d.tasks.filter((t) => !t.isSample),
        events: d.events.filter((e) => !e.isSample),
        blocks: d.blocks.filter((b) => !(b.taskId && sampleTaskIds.has(b.taskId))),
        meta: { ...d.meta, sampleDataLoaded: false },
      };
    });
    notify('示例数据已移除');
  }, [mutate, notify]);

  const actions: DataActions = {
    addTask,
    updateTask,
    deleteTask,
    setTaskStatus,
    addEvent,
    updateEvent,
    deleteEvent,
    addBlock,
    moveBlock,
    resizeBlock,
    deleteBlock,
    toggleBlockLock,
    completeBlock,
    uncompleteBlock,
    updateSettings,
    completeOnboarding,
    applyPlan,
    importFromJSON,
    exportJSON,
    clearAll,
    loadSample,
    removeSample,
  };

  return (
    <DataContext.Provider
      value={{
        data,
        actions,
        toasts,
        notify,
        dismissToast,
        storageWarning,
        dismissStorageWarning: () => setStorageWarning(null),
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData(): DataContextValue {
  const value = useContext(DataContext);
  if (!value) throw new Error('useData must be used inside DataProvider');
  return value;
}

export function usePlanPreview() {
  const { data } = useData();
  return useCallback(
    (date: string) =>
      generatePlan({
        date,
        tasks: data.tasks,
        events: data.events,
        blocks: data.blocks,
        settings: data.settings,
      }),
    [data],
  );
}
