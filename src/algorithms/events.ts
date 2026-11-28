import type { Event, EventOccurrence, ISODate } from '../types';
import { diffInDays, timeToMinutes, weekdayIndex } from '../utils/time';

export function occursOn(event: Event, date: ISODate): boolean {
  if (diffInDays(date, event.startDate) < 0) return false;
  if (event.endDate && diffInDays(date, event.endDate) > 0) return false;
  switch (event.recurrence.frequency) {
    case 'none':
      return date === event.startDate;
    case 'daily':
      return true;
    case 'weekly':
      return event.recurrence.weekdays.includes(weekdayIndex(date));
    default:
      return false;
  }
}

export function getEventOccurrences(events: Event[], date: ISODate): EventOccurrence[] {
  return events
    .filter((event) => occursOn(event, date))
    .map((event) => ({
      event,
      date,
      startMinutes: timeToMinutes(event.startTime),
      endMinutes: timeToMinutes(event.endTime),
    }))
    .filter((occurrence) => occurrence.endMinutes > occurrence.startMinutes);
}
