import { create } from 'zustand';

interface CookingState {
  /** Where cooking stopped, by recipe. Kept while the app is open, so closing by accident loses nothing. */
  progress: Record<string, { step: number; servings: number }>;
  save: (recipeId: string, step: number, servings: number) => void;
  finish: (recipeId: string) => void;
}

export const useCooking = create<CookingState>()((set) => ({
  progress: {},
  save: (recipeId, step, servings) => set((s) => ({ progress: { ...s.progress, [recipeId]: { step, servings } } })),
  finish: (recipeId) =>
    set((s) => {
      const { [recipeId]: _, ...progress } = s.progress;
      return { progress };
    }),
}));
