/** Days since 1970 in the phone's own time zone: changes at local midnight. */
export function dayNumber(d = new Date()): number {
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / 86_400_000);
}

export type Meal = 'breakfast' | 'lunch' | 'dinner';

/** The meal someone opening the app now is most likely thinking about. */
export function mealAt(d = new Date()): Meal {
  const h = d.getHours();
  return h >= 5 && h < 10 ? 'breakfast' : h >= 10 && h < 16 ? 'lunch' : 'dinner';
}
