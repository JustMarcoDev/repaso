import { Platform } from 'react-native';

/** Paleta de Repaso: violeta como color principal y naranja cálido para la racha. */
export const Colors = {
  light: {
    text: '#1B1830',
    textSecondary: '#6B6880',
    background: '#F7F6FB',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#ECE9F8',
    border: '#E3E0EE',
    primary: '#5B4BDB',
    primarySoft: '#EEEAFF',
    onPrimary: '#FFFFFF',
    streak: '#FF7A45',
    danger: '#D93D4A',
    again: '#D93D4A',
    hard: '#E08A1E',
    good: '#2E9B5F',
    easy: '#2F7FD8',
  },
  dark: {
    text: '#F2F0FA',
    textSecondary: '#A6A2BA',
    background: '#121019',
    backgroundElement: '#1D1A28',
    backgroundSelected: '#2A2640',
    border: '#2E2A3E',
    primary: '#8E80FF',
    primarySoft: '#2A2550',
    onPrimary: '#121019',
    streak: '#FF9466',
    danger: '#FF6B76',
    again: '#FF6B76',
    hard: '#F2A947',
    good: '#4CC487',
    easy: '#5EA4F2',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/** Colores que el usuario puede elegir para sus asignaturas. */
export const SubjectColors = [
  '#5B4BDB',
  '#7C4DFF',
  '#9C27B0',
  '#D2459B',
  '#E91E63',
  '#D93D4A',
  '#F4511E',
  '#FF7A45',
  '#E0A21E',
  '#C0A000',
  '#8DB33A',
  '#43A047',
  '#2E9B5F',
  '#00897B',
  '#14A3A3',
  '#00ACC1',
  '#039BE5',
  '#2F7FD8',
  '#3F51B5',
  '#5C6BC0',
  '#7A5C4D',
  '#8D6E63',
  '#607D8B',
  '#455A64',
];

export const Fonts = Platform.select({
  ios: { sans: 'system-ui', rounded: 'ui-rounded', mono: 'ui-monospace' },
  default: { sans: 'normal', rounded: 'normal', mono: 'monospace' },
});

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

export const MaxContentWidth = 720;
