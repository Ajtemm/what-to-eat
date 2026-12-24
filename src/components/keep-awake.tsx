import { requireOptionalNativeModule } from 'expo';
import { useEffect } from 'react';
import { Platform } from 'react-native';

type Module = typeof import('expo-keep-awake');

// Importing expo-keep-awake throws when the installed app has no such native module, and updates arrive
// over the air. So look first, and simply let the screen dim if it is missing.
const available = Platform.OS === 'web' || requireOptionalNativeModule('ExpoKeepAwake') !== null;

/** Keeps the screen on while it is mounted. */
export function KeepAwake({ tag }: { tag: string }) {
  useEffect(() => {
    if (!available) return;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const keepAwake: Module = require('expo-keep-awake');
    keepAwake.activateKeepAwakeAsync(tag).catch(() => {});
    return () => {
      keepAwake.deactivateKeepAwake(tag).catch(() => {});
    };
  }, [tag]);
  return null;
}
