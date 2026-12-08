import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { usePantry } from './pantry';
import { persistStorage, uid } from './storage';

export interface ShoppingItem {
  id: string;
  /** Catalog ingredient (display name comes from the catalog), or free text. */
  ingredientId?: string;
  text?: string;
  /** Recipe that caused this item to be added (for "za: Sarma"). */
  recipeId?: string;
  checked: boolean;
}

interface ShoppingState {
  items: ShoppingItem[];
  /** Adds catalog ingredients, skipping ones already on the list. Returns how many were added. */
  addIngredients: (ingredientIds: string[], recipeId?: string) => number;
  addText: (text: string) => void;
  toggle: (id: string) => void;
  remove: (id: string) => void;
  clearChecked: () => void;
  /** Bought items with an ingredientId go to the pantry; all checked items are removed. */
  moveCheckedToPantry: () => void;
}

export const useShopping = create<ShoppingState>()(
  persist(
    (set, get) => ({
      items: [],
      addIngredients: (ingredientIds, recipeId) => {
        const existing = new Set(get().items.filter((i) => !i.checked).map((i) => i.ingredientId));
        const fresh = [...new Set(ingredientIds)].filter((id) => !existing.has(id));
        if (fresh.length) {
          set((s) => ({
            items: [...s.items, ...fresh.map((ingredientId) => ({ id: uid(), ingredientId, recipeId, checked: false }))],
          }));
        }
        return fresh.length;
      },
      addText: (text) => {
        const t = text.trim();
        if (t) set((s) => ({ items: [...s.items, { id: uid(), text: t, checked: false }] }));
      },
      toggle: (id) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, checked: !i.checked } : i)) })),
      remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
      clearChecked: () => set((s) => ({ items: s.items.filter((i) => !i.checked) })),
      moveCheckedToPantry: () => {
        const bought = get()
          .items.filter((i) => i.checked && i.ingredientId)
          .map((i) => i.ingredientId!);
        usePantry.getState().add(bought);
        get().clearChecked();
      },
    }),
    { name: 'shopping', storage: persistStorage },
  ),
);
