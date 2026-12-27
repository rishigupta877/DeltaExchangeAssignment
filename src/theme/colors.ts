export type ColorScheme = 'light' | 'dark';

export type Colors = {
  background: string;
  surface: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  onAccent: string;
  up: string;
  down: string;
  upDepth: string;
  downDepth: string;
  star: string;
  warning: string;
};

export const palettes: Record<ColorScheme, Colors> = {
  light: {
    background: '#ffffff',
    surface: '#f3f4f6',
    border: '#e2e5ea',
    text: '#14171c',
    textMuted: '#5d6673',
    accent: '#2456d6',
    onAccent: '#ffffff',
    up: '#0a7d4f',
    down: '#c62f3b',
    upDepth: '#d5f0e3',
    downDepth: '#fbdde0',
    star: '#b77900',
    warning: '#a35c00',
  },
  dark: {
    background: '#0f1217',
    surface: '#1a1f27',
    border: '#2a313c',
    text: '#eceff4',
    textMuted: '#98a2b1',
    accent: '#7ea2ff',
    onAccent: '#0f1217',
    up: '#3ecf8e',
    down: '#ff6f7b',
    upDepth: '#143a2b',
    downDepth: '#47212a',
    star: '#f5b83d',
    warning: '#f0a94a',
  },
};
