import type { ID } from '../types';

let counter = 0;

export function newId(prefix = 'id'): ID {
  counter += 1;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${counter}-${rand}`;
}

/** Deterministic id used by the scheduler so identical inputs produce identical ids. */
export function deterministicId(prefix: string, index: number): ID {
  return `${prefix}-${index}`;
}
