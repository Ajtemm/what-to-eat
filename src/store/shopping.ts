import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { putBack, takeOut, type Removed } from '@/lib/removed';
import { usePantry } from './pantry';
import { persistStorage, uid } from './storage';

export interface ShoppingItem {
  id: string;
  /** Catalog ingredient, when it is one: only those can go to the fridge. */
  ingredientId?: string;
  /** What was typed by hand. Shown as written, also when it is a catalog ingredient. */
  text?: string;
  /** Recipe that caused this item to be added (for "za: Sarma"). */
  recipeId?: string;
  checked: boolean;
}

interface ShoppingState {
  items: ShoppingItem[];
  /** Adds catalog ingredients, skipping ones already on the list. Returns the undo. */
  addIngredients: (ingredientIds: string[], recipeId?: string) => () => void;
  addText: (text: string, ingredientId?: string) => void;
  toggle: (id: string) => void;
  /** These three return the undo. */
  remove: (id: string) => () => void;
  clearChecked: () => () => void;
  /** Bought ingredients go to the pantry and leave the list; things typed by hand stay under "Bought". */
  moveCheckedToPantry: () => () => void;
}

export const useShopping = create<ShoppingState>()(
  persist(
    (set, get) => {
      const restore = (removed: Removed<ShoppingItem>[]) => set((s) => ({ items: putBack(s.items, removed) }));
      const drop = (goes: (i: ShoppingItem) => boolean) => {
        const { rest, removed } = takeOut(get().items, goes);
        set({ items: rest });
        return removed;
      };
      return {
        items: [],
        addIngredients: (ingredientIds, recipeId) => {
          const existing = new Set(get().items.filter((i) => !i.checked).map((i) => i.ingredientId));
          const fresh = [...new Set(ingredientIds)]
            .filter((id) => !existing.has(id))
            .map((ingredientId) => ({ id: uid(), ingredientId, recipeId, checked: false }));
          if (fresh.length) set((s) => ({ items: [...s.items, ...fresh] }));
          const added = new Set(fresh.map((i) => i.id));
          return () => void drop((i) => added.has(i.id));
        },
        addText: (text, ingredientId) => {
          const t = text.trim();
          if (t) set((s) => ({ items: [...s.items, { id: uid(), text: t, ingredientId, checked: false }] }));
        },
        toggle: (id) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, checked: !i.checked } : i)) })),
        remove: (id) => {
          const removed = drop((i) => i.id === id);
          return () => restore(removed);
        },
        clearChecked: () => {
          const removed = drop((i) => i.checked);
          return () => restore(removed);
        },
        moveCheckedToPantry: () => {
          const removed = drop((i) => i.checked && Boolean(i.ingredientId));
          const had = new Set(usePantry.getState().ids);
          const bought = removed.map((r) => r.item.ingredientId!);
          usePantry.getState().add(bought);
          return () => {
            new Set(bought.filter((id) => !had.has(id))).forEach((id) => usePantry.getState().remove(id));
            restore(removed);
          };
        },
      };
    },
    { name: 'shopping', storage: persistStorage },
  ),
);
