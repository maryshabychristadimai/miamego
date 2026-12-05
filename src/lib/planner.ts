import { startOfDay } from "date-fns";

export const currencies = ["USD", "GBP", "EUR", "AED", "INR"] as const;
export const occasions = ["Team party", "Birthday", "Get-together"] as const;
export const gifts = [
  { name: "Tech gadgets", price: 15, theme: "tech" },
  { name: "Coffee and treats", price: 10, theme: "coffee" },
  { name: "Books and desk", price: 8, theme: "books" },
  { name: "Home and plants", price: 12, theme: "plants" },
  { name: "Wellness", price: 15, theme: "wellness" },
] as const;

export function isFutureDate(date: Date, now = new Date()) {
  return Number.isFinite(date.getTime()) && startOfDay(date).getTime() > startOfDay(now).getTime();
}

export interface PlanInput {
  occasion: string;
  date: Date | undefined;
  guests: string;
  budget: string;
  currency: string;
}

export function validatePlan(plan: PlanInput, now = new Date()) {
  const errors: Record<string, string> = {};
  if (!occasions.some((value) => value === plan.occasion)) errors['occasion'] = "Choose an occasion.";
  if (!plan.date || !isFutureDate(plan.date, now)) errors['date'] = "Choose a future date.";
  if (!plan.guests.trim() || !Number.isInteger(Number(plan.guests)) || Number(plan.guests) < 1) errors['guests'] = "Add at least one guest.";
  if (!plan.budget.trim() || !Number.isFinite(Number(plan.budget)) || Number(plan.budget) <= 0) errors['budget'] = "Add your total budget.";
  if (!currencies.some((value) => value === plan.currency)) errors['currency'] = "Choose a supported currency.";
  return errors;
}