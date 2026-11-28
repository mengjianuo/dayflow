import type { Event, Task } from '../types';
import { addDays, startOfWeek } from '../utils/time';
import { createEvent, createTask } from './factories';

/** Sample data is explicitly marked and removable from Settings. */
export function buildSampleData(today: string): { tasks: Task[]; events: Event[] } {
  const weekStart = startOfWeek(today, 1);

  const tasks: Task[] = [
    createTask({
      title: '完成季度报告初稿',
      category: 'work',
      estimatedDuration: 90,
      deadline: addDays(today, 1),
      urgency: 5,
      importance: 5,
      energyDemand: 4,
      completionMode: 'prefer-continuous',
      preferredTimeSlots: ['morning'],
      notes: '示例任务：先搭结构，再补数据。',
      isSample: true,
    }),
    createTask({
      title: '准备项目演示',
      category: 'work',
      estimatedDuration: 120,
      deadline: addDays(today, 3),
      urgency: 4,
      importance: 5,
      energyDemand: 5,
      completionMode: 'splittable',
      preferredTimeSlots: ['morning', 'afternoon'],
      isSample: true,
    }),
    createTask({
      title: '回复积压邮件',
      category: 'work',
      estimatedDuration: 30,
      urgency: 3,
      importance: 2,
      energyDemand: 2,
      completionMode: 'single',
      preferredTimeSlots: ['afternoon'],
      isSample: true,
    }),
    createTask({
      title: '阅读《时间与工业》第三章',
      category: 'study',
      estimatedDuration: 60,
      deadline: addDays(today, 5),
      urgency: 2,
      importance: 4,
      energyDemand: 3,
      completionMode: 'prefer-continuous',
      preferredTimeSlots: ['evening'],
      isSample: true,
    }),
    createTask({
      title: '晚间散步',
      category: 'health',
      estimatedDuration: 45,
      deadline: today,
      urgency: 2,
      importance: 3,
      energyDemand: 1,
      completionMode: 'single',
      preferredTimeSlots: ['evening'],
      isSample: true,
    }),
    createTask({
      title: '整理下周计划',
      category: 'life',
      estimatedDuration: 30,
      urgency: 2,
      importance: 3,
      energyDemand: 2,
      completionMode: 'splittable',
      preferredTimeSlots: ['anytime'],
      isSample: true,
    }),
  ];

  const events: Event[] = [
    createEvent({
      title: '设计评审',
      type: 'meeting',
      startTime: '10:00',
      endTime: '11:30',
      constraintLevel: 'hard',
      recurrence: { frequency: 'weekly', weekdays: [1, 3] },
      startDate: addDays(weekStart, 0),
      endDate: addDays(weekStart, 90),
      notes: '示例固定事项：每周一、三上午。',
      isSample: true,
    }),
    createEvent({
      title: '团队站会',
      type: 'meeting',
      startTime: '09:30',
      endTime: '09:45',
      constraintLevel: 'hard',
      recurrence: { frequency: 'weekly', weekdays: [1, 2, 3, 4, 5] },
      startDate: addDays(weekStart, 0),
      endDate: addDays(weekStart, 60),
      isSample: true,
    }),
    createEvent({
      title: '健身房',
      type: 'personal',
      startTime: '19:00',
      endTime: '20:00',
      constraintLevel: 'soft',
      recurrence: { frequency: 'weekly', weekdays: [2, 4] },
      startDate: addDays(weekStart, 0),
      endDate: addDays(weekStart, 60),
      isSample: true,
    }),
    createEvent({
      title: '家庭晚餐',
      type: 'personal',
      startTime: '18:30',
      endTime: '19:30',
      constraintLevel: 'hard',
      recurrence: { frequency: 'none', weekdays: [] },
      startDate: today,
      endDate: null,
      isSample: true,
    }),
  ];

  return { tasks, events };
}
