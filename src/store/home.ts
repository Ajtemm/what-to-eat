import { create } from 'zustand';

import { usePantry } from './pantry';

/** Home shows either the fridge (picking ingredients) or the dishes. Not remembered between launches. */
export const useHome = create<{ picking: boolean; setPicking: (v: boolean) => void }>()((set) => ({
  picking: false,
  setPicking: (picking) => set({ picking }),
}));

/** Tick or untick while picking. Home keeps asking for ingredients, even when this is the first one. */
export function toggleIngredient(id: string) {
  useHome.getState().setPicking(true);
  usePantry.getState().toggle(id);
}
