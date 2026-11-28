import { useColorScheme } from 'react-native';

const light = {
  bg: '#FAFAF7',
  card: '#FFFFFF',
  border: '#E3E1D9',
  text: '#1F1E1B',
  muted: '#6B6A64',
  accent: '#534AB7',
  accentBg: '#EEEDFE',
  success: '#0F6E56',
  successBg: '#E1F5EE',
  warning: '#854F0B',
  warningBg: '#FAEEDA',
  danger: '#A32D2D',
  dangerBg: '#FCEBEB',
};

const dark: typeof light = {
  bg: '#141413',
  card: '#1F1E1B',
  border: '#3A3935',
  text: '#F1EFE8',
  muted: '#A8A69E',
  accent: '#AFA9EC',
  accentBg: '#26215C',
  success: '#5DCAA5',
  successBg: '#04342C',
  warning: '#EF9F27',
  warningBg: '#412402',
  danger: '#F09595',
  dangerBg: '#501313',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = 12;
