export const Colors = {
  light: {
    text: '#1F1A17',
    textSecondary: '#6B625C',
    background: '#FFFBF7',
    backgroundElement: '#F5EDE6',
    backgroundSelected: '#EADDD2',
    card: '#FFFFFF',
    border: '#E7DCD3',
    primary: '#E0552F',
    /** Darker orange for filled surfaces under white text and for orange text on light backgrounds (WCAG AA). */
    primaryStrong: '#B3411E',
    primaryText: '#FFFFFF',
    primarySoft: '#FDE3D9',
    success: '#237A4B',
    successSoft: '#DDF2E5',
    warning: '#A15C00',
    warningSoft: '#FCEFD6',
    danger: '#C62828',
  },
  dark: {
    text: '#F6EFEA',
    textSecondary: '#B5AAA2',
    background: '#151210',
    backgroundElement: '#241F1C',
    backgroundSelected: '#332C27',
    card: '#1E1A17',
    border: '#3A322C',
    primary: '#FF7A50',
    primaryStrong: '#FF7A50',
    primaryText: '#1A0F0A',
    primarySoft: '#4A2618',
    success: '#5CC58A',
    successSoft: '#1D3527',
    warning: '#F0A93B',
    warningSoft: '#3D2C12',
    danger: '#EF6B6B',
  },
} as const;

export type ThemeColors = { [K in keyof typeof Colors.light]: string };
export type ThemeColor = keyof ThemeColors;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = { sm: 8, md: 14, lg: 20, pill: 999 } as const;

export const MaxContentWidth = 800;
