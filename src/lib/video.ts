import { openBrowserAsync } from 'expo-web-browser';
import { Linking } from 'react-native';

import type { RecipeVideo } from '@/types';

export const videoThumb = (v: RecipeVideo) => `https://i.ytimg.com/vi/${v.youtubeId}/mqdefault.jpg`;

/** Opens over the app, so closing the video brings you back to the recipe. */
async function open(url: string, toolbarColor: string) {
  try {
    await openBrowserAsync(url, { toolbarColor });
  } catch {
    // No in-app browser on this phone: hand it to YouTube or the default browser.
    await Linking.openURL(url).catch(() => {});
  }
}

export const openVideo = (v: RecipeVideo, toolbarColor: string) =>
  open(`https://www.youtube.com/watch?v=${encodeURIComponent(v.youtubeId)}`, toolbarColor);

export const searchVideo = (query: string, toolbarColor: string) =>
  open(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`, toolbarColor);
