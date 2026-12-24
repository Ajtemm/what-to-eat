import { create } from 'zustand';

/** Cooking timers. They run while the app is open; `endsAt` keeps them exact when a screen re-renders. */
export interface CookTimer {
  id: string;
  recipeId: string;
  step: number;
  seconds: number;
  /** Portions being cooked, to come back to the same amounts. */
  servings: number;
  endsAt: number;
}

interface TimersState {
  timers: CookTimer[];
  start: (recipeId: string, step: number, seconds: number, servings: number) => void;
  stop: (id: string) => void;
  stopRecipe: (recipeId: string) => void;
}

export const timerId = (recipeId: string, step: number, seconds: number) => `${recipeId}:${step}:${seconds}`;

export const useTimers = create<TimersState>()((set) => ({
  timers: [],
  start: (recipeId, step, seconds, servings) =>
    set((s) => {
      const id = timerId(recipeId, step, seconds);
      return {
        timers: [
          ...s.timers.filter((t) => t.id !== id),
          { id, recipeId, step, seconds, servings, endsAt: Date.now() + seconds * 1000 },
        ],
      };
    }),
  stop: (id) => set((s) => ({ timers: s.timers.filter((t) => t.id !== id) })),
  stopRecipe: (recipeId) => set((s) => ({ timers: s.timers.filter((t) => t.recipeId !== recipeId) })),
}));
