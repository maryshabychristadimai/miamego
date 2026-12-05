import { z } from 'zod';
import { parseISO, format } from 'date-fns';
import { currencies, occasions, isFutureDate } from './planner';

export interface PlannerSearch { occasion?: string; date?: string; guests?: string; budget?: string; currency?: string; next?: 'create' | 'dashboard'; }
export function plannerSearch(input: Record<string, unknown>): PlannerSearch {
  const result: PlannerSearch = {};
  for (const key of ['occasion','date','guests','budget','currency'] as const) {
    const value = input[key];
    if (typeof value === 'string') result[key] = value.slice(0, 80);
  }
  if (input['next'] === 'create' || input['next'] === 'dashboard') result.next = input['next'];
  return result;
}
export function dateFromSearch(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = parseISO(value);
  return Number.isFinite(date.getTime()) && isFutureDate(date) ? date : undefined;
}
export const eventSchema = z.object({
  name: z.string().trim().min(1, 'Add an event name.').max(120, 'Keep the name under 120 characters.'),
  occasion: z.enum(occasions),
  event_date: z.string().refine(value => {
    const date = dateFromSearch(value);
    return date !== undefined && format(date, 'yyyy-MM-dd') === value;
  }, 'Choose a future date.'),
  guest_count: z.number().int().min(1).max(1000000),
  total_budget: z.number().finite().positive().max(999999999999.99),
  currency: z.enum(currencies),
  guest_names: z.array(z.string().trim().max(120)).max(1000000).default([]).transform(names => names.filter(Boolean)),
});
