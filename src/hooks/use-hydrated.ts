import { useEffect, useState } from 'react';

import { usePantry } from '@/store/pantry';
import { useSettings } from '@/store/settings';

const stores = [useSettings, usePantry];
const ready = () => stores.every((s) => s.persist.hasHydrated());

/**
 * True once saved settings and pantry are read from storage, so the first frame already has the right
 * theme, language and home screen. Gives up after 2 s: a storage problem must not block the app.
 */
export function useHydrated(): boolean {
  const [done, setDone] = useState(ready);
  useEffect(() => {
    if (done) return;
    const check = () => ready() && setDone(true);
    const unsubscribe = stores.map((s) => s.persist.onFinishHydration(check));
    const timeout = setTimeout(() => setDone(true), 2000);
    check();
    return () => {
      unsubscribe.forEach((u) => u());
      clearTimeout(timeout);
    };
  }, [done]);
  return done;
}
