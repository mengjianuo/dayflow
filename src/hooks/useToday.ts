import { useEffect, useState } from 'react';
import type { ISODate } from '../types';
import { todayISO } from '../utils/time';

export function useToday(): ISODate {
  const [today, setToday] = useState<ISODate>(() => todayISO());
  useEffect(() => {
    const timer = window.setInterval(() => setToday(todayISO()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return today;
}
