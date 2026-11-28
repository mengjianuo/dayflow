import type { ClockTime, ISODate, ISODateTime } from '../types';

export const MINUTES_PER_DAY = 1440;

const MONTHS_EN = [
  'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER',
];
const MONTHS_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const WEEKDAYS_EN = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const WEEKDAYS_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function toISODate(d: Date): ISODate {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function nowISO(): ISODateTime {
  const d = new Date();
  return `${toISODate(d)}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function todayISO(): ISODate {
  return toISODate(new Date());
}

export function parseISODate(date: ISODate): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(date: ISODate, days: number): ISODate {
  const d = parseISODate(date);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function diffInDays(a: ISODate, b: ISODate): number {
  const ms = parseISODate(a).getTime() - parseISODate(b).getTime();
  return Math.round(ms / 86_400_000);
}

export function weekdayIndex(date: ISODate): number {
  return parseISODate(date).getDay(); // 0 = Sunday
}

export function startOfWeek(date: ISODate, weekStartsOn = 1): ISODate {
  const diff = (weekdayIndex(date) - weekStartsOn + 7) % 7;
  return addDays(date, -diff);
}

export function timeToMinutes(t: ClockTime): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t);
  if (!m) return 0;
  return Math.min(1439, Math.max(0, Number(m[1]) * 60 + Number(m[2])));
}

export function minutesToTime(min: number): ClockTime {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
}

export function formatClock(min: number): string {
  return minutesToTime(min);
}

export function isClockTime(v: unknown): v is ClockTime {
  return typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
}

export function dateTimeToISO(date: ISODate, minutes: number): ISODateTime {
  return `${date}T${minutesToTime(minutes)}`;
}

export function isoToMinutes(iso: ISODateTime): number {
  return timeToMinutes(iso.slice(11, 16));
}

export function minutesBetween(startISO: ISODateTime, endISO: ISODateTime): number {
  return isoToMinutes(endISO) - isoToMinutes(startISO);
}

export interface DateParts {
  day: string;
  month: string;
  monthShort: string;
  year: string;
  weekday: string;
  weekdayShort: string;
}

export function dateParts(date: ISODate): DateParts {
  const d = parseISODate(date);
  return {
    day: pad2(d.getDate()),
    month: MONTHS_EN[d.getMonth()],
    monthShort: MONTHS_SHORT[d.getMonth()],
    year: String(d.getFullYear()),
    weekday: WEEKDAYS_EN[d.getDay()],
    weekdayShort: WEEKDAYS_SHORT[d.getDay()],
  };
}

export function formatDateShort(date: ISODate): string {
  const p = dateParts(date);
  return `${p.day} ${p.monthShort} ${p.year}`;
}

export function formatDateCN(date: ISODate): string {
  const d = parseISODate(date);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

export function formatDuration(min: number): string {
  const m = Math.round(min);
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}M`;
  if (rem === 0) return `${h}H`;
  return `${h}H ${pad2(rem)}M`;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
