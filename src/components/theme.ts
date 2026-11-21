export const colors = {
  background: '#FFFFFF',
  surface: '#F4F2F7',
  text: '#1C1B1F',
  textMuted: '#5F5B66',
  primary: '#5B3FA8',
  onPrimary: '#FFFFFF',
  primaryDisabled: '#B8ADD6',
  track: '#E3DEEE',
  success: '#1F7A4D',
  onSuccess: '#FFFFFF',
  error: '#B3261E',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const fontSizes = {
  sm: 14,
  md: 16,
  lg: 20,
  xl: 28,
} as const;

export const radius = {
  sm: 4,
  md: 8,
  pill: 999,
} as const;

export const theme = { colors, spacing, fontSizes, radius } as const;
