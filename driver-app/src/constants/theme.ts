// DriverBee Partner Mobile Design System Tokens
// Extracted 1:1 from tailwind.config.js and src/index.css

export const COLORS = {
  bee: {
    50: '#FFFDF5',
    100: '#FEF9E7',
    200: '#FDF0C5',
    300: '#FCE39E',
    400: '#F9CF67',
    500: '#F5B01E', // vibrant honey
    600: '#E89218', // primary brand amber CTA
    700: '#C7700D',
    800: '#9E540E',
    900: '#7E430F',
  },
  navy: {
    950: '#070B14',
    900: '#0B1020',
    850: '#11172A',
    800: '#1E293B',
    700: '#334155',
    600: '#475569',
    500: '#64748B',
    400: '#94A3B8',
    300: '#CBD5E1',
    200: '#E2E8F0',
    100: '#F1F5F9',
    50: '#F8FAFC',
  },
  brandBlue: {
    50: '#F0F7FF',
    100: '#E0EFFF',
    500: '#1677FF',
    600: '#147BFF',
    700: '#0A5CD6',
  },
  status: {
    success: '#10B981',
    warning: '#F59E0B',
    error: '#EF4444',
    info: '#3B82F6',
    purple: '#9333EA',
  },
  white: '#FFFFFF',
  black: '#000000',
  surface: '#F8FAFD',
};

export const SHADOWS = {
  card: {
    shadowColor: '#0B1020',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  cardHover: {
    shadowColor: '#0B1020',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 4,
  },
  cta: {
    shadowColor: '#E89218',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  modal: {
    shadowColor: '#070B14',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  }
};

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '26': 26,
  '28': 28,
  '32': 32,
  full: 9999,
};
