/**
 * Two palettes with their own character:
 *  light = a bright kitchen: white, cool pale green, tomato for actions
 *  dark  = a kitchen at night: deep green, egg-yolk yellow for actions
 * Meaning is the same in both: `primary` = "tap this", `success` = "you have it".
 */
export const Colors = {
  light: {
    text: '#14231C',
    textSecondary: '#53625A',
    background: '#FFFFFF',
    backgroundElement: '#F0F4F2',
    backgroundSelected: '#DDE6E1',
    card: '#FFFFFF',
    border: '#DDE6E1',
    primary: '#C93F17',
    primaryText: '#FFFFFF',
    primarySoft: '#FBE7DF',
    /** Text and icons on `primarySoft`. */
    primaryOnSoft: '#B23411',
    success: '#1E6B47',
    successText: '#FFFFFF',
    successSoft: '#DCEFE4',
    warning: '#7F4B00',
    warningSoft: '#FDEFD2',
    danger: '#B3261E',
    /** The chosen half of a segmented control. */
    raised: '#FFFFFF',
    /** Behind a photo that is still loading, and small ingredient pictures. */
    shelf: '#E6F0EE',
    /** Step-by-step cooking screen. */
    cook: '#17402E',
    cookRaised: '#235540',
    cookText: '#FFFFFF',
    cookTextSoft: '#C4D9CE',
    cookAction: '#FFFFFF',
    cookActionText: '#17402E',
  },
  dark: {
    text: '#EEF5F1',
    textSecondary: '#A6BAB0',
    background: '#0F1F19',
    backgroundElement: '#1A2F27',
    backgroundSelected: '#2A463B',
    card: '#162A22',
    border: '#2A443A',
    primary: '#FFBE4D',
    primaryText: '#2A1A00',
    primarySoft: '#21392F',
    primaryOnSoft: '#FFBE4D',
    success: '#86DBAB',
    successText: '#0B2418',
    successSoft: '#1D4030',
    warning: '#FFB199',
    warningSoft: '#4A2519',
    danger: '#FF9C8F',
    raised: '#345548',
    shelf: '#1C362C',
    cook: '#0B1712',
    cookRaised: '#1C362C',
    cookText: '#EEF5F1',
    cookTextSoft: '#A6BAB0',
    cookAction: '#FFBE4D',
    cookActionText: '#2A1A00',
  },
} as const;

export type ThemeColors = { [K in keyof typeof Colors.light]: string };
export type ThemeColor = keyof ThemeColors;

/**
 * Display typeface (loaded in the root layout). Each weight is its own family on Android,
 * so never combine these with `fontWeight`.
 */
export const Fonts = {
  display: 'BricolageGrotesque_800ExtraBold',
  displayMedium: 'BricolageGrotesque_700Bold',
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = { sm: 10, md: 16, lg: 24, pill: 999 } as const;

export const MaxContentWidth = 800;
