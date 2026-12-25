import { create } from 'zustand';

interface SnackbarState {
  /** A new `key` for every message, so the same text twice in a row still counts as a new one. */
  current: { key: number; message: string; undo?: () => void } | null;
  show: (message: string, undo?: () => void) => void;
  hide: () => void;
}

/** One short message at the bottom of the screen, with "Undo" when the action can be taken back. */
export const useSnackbar = create<SnackbarState>()((set) => ({
  current: null,
  show: (message, undo) => set((s) => ({ current: { key: (s.current?.key ?? 0) + 1, message, undo } })),
  hide: () => set({ current: null }),
}));
